import { clipEnd } from '../core/project.js';

/** Factor 0..1 de los fundidos de entrada/salida en el instante `time`. */
export function fadeFactor(clip, time) {
  const fromStart = time - clip.start;
  const toEnd = clipEnd(clip) - time;
  const fadeIn = clip.fadeIn > 0 ? Math.min(1, Math.max(0, fromStart / clip.fadeIn)) : 1;
  const fadeOut = clip.fadeOut > 0 ? Math.min(1, Math.max(0, toEnd / clip.fadeOut)) : 1;
  return Math.min(fadeIn, fadeOut);
}

/**
 * Cadena para `ctx.filter` a partir de los ajustes de color del clip.
 * El desenfoque se expresa en píxeles de salida y se escala con `pixelScale`.
 */
export function filterString(clip, pixelScale = 1) {
  const parts = [];
  if ((clip.brightness ?? 1) !== 1) parts.push(`brightness(${clip.brightness})`);
  if ((clip.contrast ?? 1) !== 1) parts.push(`contrast(${clip.contrast})`);
  if ((clip.saturation ?? 1) !== 1) parts.push(`saturate(${clip.saturation})`);
  if (clip.grayscale > 0) parts.push(`grayscale(${clip.grayscale})`);
  if (clip.sepia > 0) parts.push(`sepia(${clip.sepia})`);
  if (clip.blur > 0) parts.push(`blur(${clip.blur * pixelScale}px)`);
  return parts.length ? parts.join(' ') : 'none';
}

/** Volumen efectivo del sonido propio del clip (0 si el audio de un video se separó a otra pista). */
export const clipVolume = (clip) => (clip.audioDetached ? 0 : (clip.volume ?? 1));
