/**
 * Calcula el rectángulo de dibujo de una fuente dentro del lienzo:
 * encaje "contain" + escala + desplazamiento relativo (x, y en fracción del lienzo).
 */
export function fitRect(srcW, srcH, dstW, dstH, { scale = 1, x = 0, y = 0 } = {}) {
  if (!srcW || !srcH) return { x: 0, y: 0, width: 0, height: 0 };
  const ratio = Math.min(dstW / srcW, dstH / srcH) * scale;
  const width = srcW * ratio;
  const height = srcH * ratio;
  return {
    x: (dstW - width) / 2 + x * dstW,
    y: (dstH - height) / 2 + y * dstH,
    width,
    height,
  };
}

/** Parte un texto en líneas por saltos de línea explícitos. */
export const splitLines = (text) => String(text ?? '').split('\n');

/** Posición vertical de cada línea, centrando el bloque en `centerY`. */
export function lineOffsets(lineCount, lineHeight, centerY) {
  const top = centerY - (lineCount * lineHeight) / 2 + lineHeight / 2;
  return Array.from({ length: lineCount }, (_, i) => top + i * lineHeight);
}
