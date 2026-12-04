export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** Formatea segundos como mm:ss.cc */
export function formatTime(seconds) {
  const safe = Math.max(0, seconds || 0);
  const minutes = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const centis = Math.floor((safe * 100) % 100);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(minutes)}:${pad(secs)}.${pad(centis)}`;
}

/** Redondea un tiempo al fotograma más cercano. */
export const quantize = (time, fps) => Math.round(time * fps) / fps;

/**
 * Devuelve el candidato más cercano a `time` si está a menos de `threshold`;
 * en caso contrario devuelve `time` sin cambios.
 */
export function snapTime(time, candidates, threshold) {
  let best = time;
  let bestDistance = threshold;
  for (const candidate of candidates) {
    const distance = Math.abs(candidate - time);
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}

/** Elige un intervalo "bonito" para las marcas de la regla según el zoom. */
export function rulerStep(pxPerSecond, minPx = 70) {
  const steps = [0.1, 0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
  return steps.find((s) => s * pxPerSecond >= minPx) ?? steps[steps.length - 1];
}
