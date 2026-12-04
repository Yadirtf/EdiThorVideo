import { Input, BlobSource, MP4, QTFF, MATROSKA, WEBM, VideoSampleSink } from 'mediabunny';

/* Sólo los contenedores de video habituales: reduce el tamaño del bundle. */
const VIDEO_FORMATS = [MP4, QTFF, WEBM, MATROSKA];
import { clipFramePlan } from './framePlan.js';

/**
 * Flujo de fotogramas decodificados (WebCodecs) para un clip de video durante la exportación.
 * Cada llamada a `next()` devuelve el fotograma del siguiente índice activo del clip.
 */
export async function createClipFrames(clip, asset, fps, totalFrames) {
  const input = new Input({ formats: VIDEO_FORMATS, source: new BlobSource(asset.file) });
  const track = await input.getPrimaryVideoTrack();
  if (!track || !(await track.canDecode())) {
    input.dispose();
    return null;
  }
  const firstTimestamp = await track.getFirstTimestamp();
  const plan = clipFramePlan(clip, fps, totalFrames);
  const sink = new VideoSampleSink(track);
  const iterator = sink.samplesAtTimestamps(plan.timestamps.map((t) => t + firstTimestamp));
  let current = null;

  return {
    first: plan.first,
    last: plan.last,
    current: () => current,
    async advance() {
      const { value, done } = await iterator.next();
      if (done) return;
      if (value) {
        current?.close();
        current = value;
      }
    },
    async close() {
      current?.close();
      current = null;
      await iterator.return();
      input.dispose();
    },
  };
}

/** Carga una imagen como ImageBitmap para dibujarla rápido durante la exportación. */
export const loadImageBitmap = (asset) => createImageBitmap(asset.file);
