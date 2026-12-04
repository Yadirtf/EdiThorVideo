import { Output, BufferTarget, CanvasSource, AudioBufferSource, QUALITY_HIGH } from 'mediabunny';
import { projectDuration, getTrack } from '../core/timeline.js';
import { renderFrame } from '../engine/renderer.js';
import { frameCount, clipFramePlan } from './framePlan.js';
import { renderAudioMix } from './audioMix.js';
import { createClipFrames, loadImageBitmap } from './clipFrames.js';
import { pickOutputFormat } from './formats.js';

export const isExportSupported = () => typeof VideoEncoder !== 'undefined' && typeof OffscreenCanvas !== 'undefined';

function abortError() {
  return new DOMException('Exportación cancelada', 'AbortError');
}

/** Carga como ImageBitmap todas las imágenes usadas en el proyecto. */
async function loadImages(project) {
  const bitmaps = new Map();
  for (const clip of project.clips.filter((c) => c.type === 'image')) {
    if (!bitmaps.has(clip.assetId)) bitmaps.set(clip.assetId, await loadImageBitmap(project.assets[clip.assetId]));
  }
  return bitmaps;
}

/**
 * Exporta el proyecto a un archivo de video usando WebCodecs (vía Mediabunny).
 * El render es fotograma a fotograma, más rápido que tiempo real y con precisión de fotograma.
 */
export async function exportProject(project, { onProgress = () => {}, signal } = {}) {
  if (!isExportSupported()) throw new Error('Tu navegador no soporta WebCodecs. Usa Chrome, Edge o Safari recientes.');
  const { width, height, fps } = project.settings;
  const duration = projectDuration(project);
  if (duration <= 0) throw new Error('El proyecto está vacío.');

  const choice = await pickOutputFormat(width, height);
  if (!choice) throw new Error('No hay códecs de video disponibles en este navegador.');

  const total = frameCount(duration, fps);
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d', { alpha: false });
  const target = new BufferTarget();
  const output = new Output({ format: choice.format, target });
  const videoSource = new CanvasSource(canvas, { codec: choice.videoCodec, bitrate: QUALITY_HIGH });
  output.addVideoTrack(videoSource, { frameRate: fps });

  const audioBuffer = choice.audioCodec ? await renderAudioMix(project) : null;
  const audioSource = audioBuffer ? new AudioBufferSource({ codec: choice.audioCodec, bitrate: QUALITY_HIGH }) : null;
  if (audioSource) output.addAudioTrack(audioSource);

  const images = await loadImages(project);
  const videoClips = project.clips
    .filter((c) => c.type === 'video' && !getTrack(project, c.trackId)?.hidden)
    .map((clip) => ({ clip, first: clipFramePlan(clip, fps, total).first }));
  const streams = new Map();

  await output.start();
  const audioDone = audioSource ? audioSource.add(audioBuffer) : Promise.resolve();

  try {
    for (let i = 0; i < total; i += 1) {
      if (signal?.aborted) throw abortError();
      for (const { clip, first } of videoClips) {
        if (first === i) streams.set(clip.id, await createClipFrames(clip, project.assets[clip.assetId], fps, total));
      }
      for (const stream of streams.values()) await stream?.advance();

      renderFrame(ctx, project, i / fps, (clip) =>
        clip.type === 'image' ? images.get(clip.assetId) : streams.get(clip.id)?.current(),
      );
      await videoSource.add(i / fps, 1 / fps);

      for (const [id, stream] of streams) {
        if (!stream || stream.last <= i) {
          await stream?.close();
          streams.delete(id);
        }
      }
      onProgress((i + 1) / total);
    }
    await audioDone;
    await output.finalize();
  } catch (error) {
    await output.cancel().catch(() => {});
    throw error;
  } finally {
    for (const stream of streams.values()) await stream?.close();
    images.forEach((bitmap) => bitmap.close());
  }

  return { blob: new Blob([target.buffer], { type: choice.format.mimeType }), extension: choice.format.fileExtension };
}
