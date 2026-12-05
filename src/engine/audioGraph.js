import { createLimiter } from './audioLimiter.js';

/**
 * Enruta los elementos <video>/<audio> de la vista previa por Web Audio:
 * elemento → ganancia (permite > 100%) → limitador → altavoces.
 * Si Web Audio no está disponible, recurre a `element.volume` (máx. 100%).
 */
export function createAudioGraph() {
  let ctx = null;
  let limiter = null;
  const gains = new WeakMap();

  function context() {
    if (ctx || typeof AudioContext === 'undefined') return ctx;
    ctx = new AudioContext();
    limiter = createLimiter(ctx, ctx.destination);
    return ctx;
  }

  function gainFor(el) {
    if (gains.has(el)) return gains.get(el);
    const audio = context();
    if (!audio) return null;
    const gain = audio.createGain();
    audio.createMediaElementSource(el).connect(gain).connect(limiter);
    gains.set(el, gain);
    return gain;
  }

  /** Aplica el volumen (0..4) a un elemento. */
  function setVolume(el, volume) {
    const gain = gainFor(el);
    if (!gain) {
      el.volume = Math.min(1, Math.max(0, volume));
      return;
    }
    el.volume = 1;
    gain.gain.setTargetAtTime(volume, ctx.currentTime, 0.015);
  }

  /** Desconecta un elemento que se va a descartar. */
  function release(el) {
    gains.get(el)?.disconnect();
    gains.delete(el);
  }

  /** Reanuda el audio: debe llamarse desde un gesto del usuario (p. ej. al pulsar reproducir). */
  const resume = () => context()?.resume().catch(() => {});

  return { setVolume, release, resume };
}
