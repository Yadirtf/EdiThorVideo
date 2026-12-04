/*
 * Cálculos puros de la manipulación directa en la vista previa.
 * Todas las coordenadas están en píxeles del lienzo de salida.
 */

import { SCALE_LIMITS } from '../core/clipProps.js';

const CENTER_SNAP = 0.012;
const ANGLE_SNAP = 15;

/** Nueva posición relativa (x, y) tras arrastrar `delta` px, con imán al centro del lienzo. */
export function movePosition(start, delta, canvas) {
  const snap = (v) => (Math.abs(v) < CENTER_SNAP ? 0 : v);
  const x = snap(start.x + delta.x / canvas.width);
  const y = snap(start.y + delta.y / canvas.height);
  return { x, y, guides: { vertical: x === 0, horizontal: y === 0 } };
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Escala proporcional según cuánto se aleja el puntero del centro de la caja. */
export function scaleFromHandle(startScale, center, from, to) {
  const base = distance(center, from);
  if (base < 1) return startScale;
  return Math.min(SCALE_LIMITS.max, Math.max(SCALE_LIMITS.min, (startScale * distance(center, to)) / base));
}

/** Rotación en grados según el giro del puntero alrededor del centro (con imán cada 15° si `snap`). */
export function rotationFromHandle(startRotation, center, from, to, snap = false) {
  const angle = (p) => (Math.atan2(p.y - center.y, p.x - center.x) * 180) / Math.PI;
  let rotation = startRotation + angle(to) - angle(from);
  rotation = ((((rotation + 180) % 360) + 360) % 360) - 180;
  if (snap) return Math.round(rotation / ANGLE_SNAP) * ANGLE_SNAP;
  return Math.abs(rotation) < 2 ? 0 : Math.round(rotation * 10) / 10;
}
