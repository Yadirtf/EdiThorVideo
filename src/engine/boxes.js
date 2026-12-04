import { fitRect, splitLines } from './layout.js';

/**
 * "Cajas" de los clips visuales en píxeles del lienzo: { cx, cy, width, height, rotation }.
 * Las usa el renderizador para dibujar y la vista previa para seleccionar y arrastrar,
 * así ambos coinciden siempre.
 */

export function mediaBox(clip, srcW, srcH, canvasW, canvasH) {
  const rect = fitRect(srcW, srcH, canvasW, canvasH, clip);
  return {
    cx: rect.x + rect.width / 2,
    cy: rect.y + rect.height / 2,
    width: rect.width,
    height: rect.height,
    rotation: clip.rotation ?? 0,
  };
}

export const textFont = (clip) =>
  `${clip.italic ? 'italic ' : ''}${clip.bold ? '700' : '400'} ${clip.fontSize * (clip.scale ?? 1)}px ${clip.fontFamily ?? 'system-ui'}`;

/** Mide el bloque de texto (incluye el relleno del fondo). Requiere un contexto 2D para medir. */
export function textBox(ctx, clip, canvasW, canvasH) {
  const size = clip.fontSize * (clip.scale ?? 1);
  const lineHeight = size * 1.25;
  const lines = splitLines(clip.text);
  ctx.save();
  ctx.font = textFont(clip);
  const textWidth = Math.max(...lines.map((line) => ctx.measureText(line).width));
  ctx.restore();
  const stroke = (clip.strokeWidth ?? 0) * (clip.scale ?? 1);
  const padX = size * 0.4 + stroke;
  return {
    cx: canvasW / 2 + (clip.x ?? 0) * canvasW,
    cy: canvasH / 2 + (clip.y ?? 0) * canvasH,
    width: textWidth + padX * 2,
    height: lines.length * lineHeight + size * 0.3 + stroke * 2,
    rotation: clip.rotation ?? 0,
    lines,
    lineHeight,
    padX,
    size,
  };
}
