import { activeClipsAt, getTrack } from '../core/timeline.js';
import { mediaBox, textBox } from './boxes.js';
import { containsPoint } from './layout.js';
import { fadeFactor } from './effects.js';

/**
 * Caja de un clip visual en píxeles del lienzo, o null si no es visual o no tiene tamaño.
 * `measureCtx` es un contexto 2D cualquiera, usado sólo para medir textos.
 */
export function boxForClip(measureCtx, project, clip) {
  const { width, height } = project.settings;
  if (clip.type === 'text') return textBox(measureCtx, clip, width, height);
  if (clip.type !== 'video' && clip.type !== 'image') return null;
  const asset = project.assets[clip.assetId];
  if (!asset?.width || !asset?.height) return null;
  return mediaBox(clip, asset.width, asset.height, width, height);
}

/** Clip visual visible más alto bajo `point` (px del lienzo) en el instante `time`. */
export function hitTest(measureCtx, project, time, point) {
  const visible = activeClipsAt(project, time).filter(
    (c) =>
      c.type !== 'audio' && !getTrack(project, c.trackId)?.hidden && (c.opacity ?? 1) * fadeFactor(c, time) > 0.05,
  );
  for (let i = visible.length - 1; i >= 0; i -= 1) {
    const box = boxForClip(measureCtx, project, visible[i]);
    if (box && containsPoint(box, point)) return visible[i];
  }
  return null;
}
