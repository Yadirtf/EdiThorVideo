/**
 * Rectángulo de dibujo de una fuente dentro del lienzo según el modo de encaje
 * ('contain' | 'cover' | 'fill'), la escala y el desplazamiento relativo (x, y en fracción del lienzo).
 */
export function fitRect(srcW, srcH, dstW, dstH, { scale = 1, x = 0, y = 0, fit = 'contain' } = {}) {
  if (!srcW || !srcH) return { x: 0, y: 0, width: 0, height: 0 };
  let width;
  let height;
  if (fit === 'fill') {
    width = dstW * scale;
    height = dstH * scale;
  } else {
    const pick = fit === 'cover' ? Math.max : Math.min;
    const ratio = pick(dstW / srcW, dstH / srcH) * scale;
    width = srcW * ratio;
    height = srcH * ratio;
  }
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

/** Convierte un punto del lienzo a coordenadas locales de una caja rotada (origen en su centro). */
export function toLocal(point, box) {
  const angle = (-(box.rotation ?? 0) * Math.PI) / 180;
  const dx = point.x - box.cx;
  const dy = point.y - box.cy;
  return { x: dx * Math.cos(angle) - dy * Math.sin(angle), y: dx * Math.sin(angle) + dy * Math.cos(angle) };
}

/** ¿Está el punto dentro de la caja (que puede estar rotada)? */
export function containsPoint(box, point) {
  const local = toLocal(point, box);
  return Math.abs(local.x) <= box.width / 2 && Math.abs(local.y) <= box.height / 2;
}
