import { clipEnd, sourceTimeAt } from '../core/project.js';

const EPS = 1e-6;

/** Número total de fotogramas a exportar. */
export const frameCount = (duration, fps) => Math.max(1, Math.ceil(duration * fps - EPS));

/**
 * Índices de fotograma en los que el clip está activo y, para cada uno,
 * el instante correspondiente dentro del archivo fuente.
 */
export function clipFramePlan(clip, fps, totalFrames) {
  const first = Math.max(0, Math.ceil(clip.start * fps - EPS));
  const last = Math.min(totalFrames - 1, Math.ceil(clipEnd(clip) * fps - EPS) - 1);
  const timestamps = [];
  for (let i = first; i <= last; i += 1) timestamps.push(sourceTimeAt(clip, i / fps));
  return { first, last, timestamps };
}
