/** Volumen máximo permitido por clip (400%). */
export const MAX_VOLUME = 4;

/** Rango de entrada que cubre el limitador: más allá de ±HEADROOM la señal se recorta. */
const HEADROOM = 8;
const KNEE = 0.8;
const CURVE_SIZE = 8192;

/**
 * Saturación suave: lineal hasta `knee` y luego se acerca a 1 sin superarlo.
 * Así subir el volumen no produce el chasquido del recorte digital.
 */
export function softClip(x, knee = KNEE) {
  const magnitude = Math.abs(x);
  if (magnitude <= knee) return x;
  return Math.sign(x) * (knee + (1 - knee) * Math.tanh((magnitude - knee) / (1 - knee)));
}

/** Curva para WaveShaperNode: su entrada (−1..1) representa la señal real dividida entre HEADROOM. */
export function limiterCurve(size = CURVE_SIZE) {
  const curve = new Float32Array(size);
  for (let i = 0; i < size; i += 1) {
    const x = ((i / (size - 1)) * 2 - 1) * HEADROOM;
    curve[i] = softClip(x);
  }
  return curve;
}

/**
 * Limitador maestro (sin latencia ni ganancia de compensación): atenúa la entrada para que quepa
 * en el dominio del WaveShaper y aplica la curva de saturación suave. Devuelve el nodo de entrada.
 * Se usa igual en la vista previa y en la exportación.
 */
export function createLimiter(ctx, destination) {
  const input = ctx.createGain();
  input.gain.value = 1 / HEADROOM;
  const shaper = ctx.createWaveShaper();
  shaper.curve = limiterCurve();
  shaper.oversample = '4x';
  input.connect(shaper).connect(destination);
  return input;
}
