import { lineOffsets } from './layout.js';
import { textBox, textFont } from './boxes.js';

const ALIGN_X = { left: (box) => -box.width / 2 + box.padX, center: () => 0, right: (box) => box.width / 2 - box.padX };

/** Dibuja un clip de texto. `alpha` incluye opacidad y fundidos. */
export function drawText(ctx, clip, width, height, alpha = 1) {
  const box = textBox(ctx, clip, width, height);
  const align = clip.align ?? 'center';
  const ys = lineOffsets(box.lines.length, box.lineHeight, 0);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(box.cx, box.cy);
  ctx.rotate((box.rotation * Math.PI) / 180);
  ctx.scale(clip.flipX ? -1 : 1, clip.flipY ? -1 : 1);

  if (clip.background && !clip.background.endsWith('00')) {
    ctx.fillStyle = clip.background;
    ctx.beginPath();
    ctx.roundRect(-box.width / 2, -box.height / 2, box.width, box.height, box.size * 0.15);
    ctx.fill();
  }

  ctx.font = textFont(clip);
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const x = ALIGN_X[align](box);

  if (clip.strokeWidth > 0) {
    ctx.strokeStyle = clip.strokeColor;
    ctx.lineWidth = clip.strokeWidth * (clip.scale ?? 1) * 2;
    box.lines.forEach((line, i) => ctx.strokeText(line, x, ys[i]));
  }
  if (clip.shadow ?? true) {
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = box.size * 0.08;
  }
  ctx.fillStyle = clip.color;
  box.lines.forEach((line, i) => ctx.fillText(line, x, ys[i]));
  ctx.restore();
}
