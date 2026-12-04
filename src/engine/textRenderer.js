import { splitLines, lineOffsets } from './layout.js';

const FONT_FAMILY = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** Dibuja un clip de texto. fontSize está expresado en píxeles de la resolución de salida. */
export function drawText(ctx, clip, width, height) {
  const size = clip.fontSize * (clip.scale ?? 1);
  const lineHeight = size * 1.25;
  const lines = splitLines(clip.text);
  const cx = width / 2 + (clip.x ?? 0) * width;
  const cy = height / 2 + (clip.y ?? 0) * height;
  const ys = lineOffsets(lines.length, lineHeight, cy);

  ctx.save();
  ctx.globalAlpha = clip.opacity ?? 1;
  ctx.font = `${clip.bold ? '700' : '400'} ${size}px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (clip.background && !clip.background.endsWith('00')) {
    const padX = size * 0.4;
    const boxW = Math.max(...lines.map((l) => ctx.measureText(l).width)) + padX * 2;
    const boxH = lines.length * lineHeight + size * 0.3;
    ctx.fillStyle = clip.background;
    ctx.fillRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH);
  }

  ctx.fillStyle = clip.color;
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = size * 0.08;
  lines.forEach((line, i) => ctx.fillText(line, cx, ys[i]));
  ctx.restore();
}
