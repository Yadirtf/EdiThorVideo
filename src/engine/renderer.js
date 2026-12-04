import { activeClipsAt, getTrack } from '../core/timeline.js';
import { fitRect } from './layout.js';
import { drawText } from './textRenderer.js';

/** Tamaño intrínseco de cualquier fuente dibujable (video, imagen, VideoSample, ImageBitmap). */
function sourceSize(source) {
  return {
    width: source.videoWidth || source.displayWidth || source.naturalWidth || source.width || 0,
    height: source.videoHeight || source.displayHeight || source.naturalHeight || source.height || 0,
  };
}

function drawSource(ctx, source, rect) {
  if (typeof source.draw === 'function') source.draw(ctx, rect.x, rect.y, rect.width, rect.height);
  else ctx.drawImage(source, rect.x, rect.y, rect.width, rect.height);
}

/**
 * Compone el fotograma del instante `time` en `ctx`.
 * `getSource(clip)` devuelve la fuente visual lista para dibujar o null.
 * Se usa tanto en la vista previa como en la exportación.
 */
export function renderFrame(ctx, project, time, getSource) {
  const { width, height } = project.settings;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, width, height);

  for (const clip of activeClipsAt(project, time)) {
    if (clip.type === 'audio' || getTrack(project, clip.trackId)?.hidden) continue;
    if (clip.type === 'text') {
      drawText(ctx, clip, width, height);
      continue;
    }
    const source = getSource(clip);
    if (!source) continue;
    const size = sourceSize(source);
    const rect = fitRect(size.width, size.height, width, height, clip);
    if (!rect.width) continue;
    ctx.globalAlpha = clip.opacity ?? 1;
    drawSource(ctx, source, rect);
    ctx.globalAlpha = 1;
  }
}

/** Tiempo dentro del archivo fuente que corresponde al instante `time` del timeline. */
export const sourceTimeAt = (clip, time) => clip.offset + (time - clip.start);
