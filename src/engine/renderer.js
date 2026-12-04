import { activeClipsAt, getTrack } from '../core/timeline.js';
import { mediaBox } from './boxes.js';
import { fadeFactor, filterString } from './effects.js';
import { drawText } from './textRenderer.js';

export { sourceTimeAt } from '../core/project.js';

/** Tamaño intrínseco de cualquier fuente dibujable (video, imagen, VideoSample, ImageBitmap). */
function sourceSize(source) {
  return {
    width: source.videoWidth || source.displayWidth || source.naturalWidth || source.width || 0,
    height: source.videoHeight || source.displayHeight || source.naturalHeight || source.height || 0,
  };
}

function drawSource(ctx, source, x, y, width, height) {
  if (typeof source.draw === 'function') source.draw(ctx, x, y, width, height);
  else ctx.drawImage(source, x, y, width, height);
}

/** Dibuja un clip de imagen/video con transformación, máscara de esquinas, filtros y fundidos. */
function drawMedia(ctx, clip, source, project, alpha) {
  const { width, height } = project.settings;
  const size = sourceSize(source);
  const box = mediaBox(clip, size.width, size.height, width, height);
  if (!box.width) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.filter = filterString(clip, height / 1080);
  ctx.translate(box.cx, box.cy);
  ctx.rotate((box.rotation * Math.PI) / 180);
  ctx.scale(clip.flipX ? -1 : 1, clip.flipY ? -1 : 1);
  if (clip.radius > 0) {
    ctx.beginPath();
    ctx.roundRect(-box.width / 2, -box.height / 2, box.width, box.height, (Math.min(box.width, box.height) * clip.radius) / 2);
    ctx.clip();
  }
  drawSource(ctx, source, -box.width / 2, -box.height / 2, box.width, box.height);
  ctx.restore();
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
    const alpha = (clip.opacity ?? 1) * fadeFactor(clip, time);
    if (alpha <= 0) continue;
    if (clip.type === 'text') {
      drawText(ctx, clip, width, height, alpha);
      continue;
    }
    const source = getSource(clip);
    if (source) drawMedia(ctx, clip, source, project, alpha);
  }
}
