import { getTrack, projectDuration } from '../core/timeline.js';

/** Lista de fragmentos de audio a mezclar (clips de audio y el sonido de los clips de video). */
export function buildAudioSchedule(project) {
  return project.clips
    .filter((clip) => clip.type === 'audio' || clip.type === 'video')
    .filter((clip) => !getTrack(project, clip.trackId)?.muted && (clip.volume ?? 1) > 0)
    .map((clip) => ({
      clipId: clip.id,
      assetId: clip.assetId,
      when: clip.start,
      offset: clip.offset,
      duration: clip.duration,
      gain: clip.volume ?? 1,
      speed: clip.speed ?? 1,
      fadeIn: clip.fadeIn ?? 0,
      fadeOut: clip.fadeOut ?? 0,
    }));
}

/** Volumen con fundidos de entrada/salida (rampas lineales). */
function applyGainEnvelope(param, { when, duration, gain, fadeIn, fadeOut }) {
  const end = when + duration;
  const fadeInEnd = when + Math.min(fadeIn, duration);
  param.setValueAtTime(fadeIn > 0 ? 0 : gain, when);
  if (fadeIn > 0) param.linearRampToValueAtTime(gain, fadeInEnd);
  if (fadeOut > 0) {
    param.setValueAtTime(gain, Math.max(fadeInEnd, end - fadeOut));
    param.linearRampToValueAtTime(0, end);
  }
}

/**
 * Renderiza la mezcla completa con OfflineAudioContext (más rápido que tiempo real).
 * Devuelve null si el proyecto no tiene audio.
 */
export async function renderAudioMix(project, { sampleRate = 48000, channels = 2 } = {}) {
  const schedule = buildAudioSchedule(project);
  if (!schedule.length) return null;
  const length = Math.ceil(projectDuration(project) * sampleRate);
  const ctx = new OfflineAudioContext(channels, length, sampleRate);
  const buffers = new Map();

  const decode = (asset) => {
    if (!buffers.has(asset.id)) {
      buffers.set(
        asset.id,
        asset.file.arrayBuffer().then((data) => ctx.decodeAudioData(data)).catch(() => null),
      );
    }
    return buffers.get(asset.id);
  };

  let scheduled = 0;
  for (const entry of schedule) {
    const buffer = await decode(project.assets[entry.assetId]);
    if (!buffer) continue;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = entry.speed;
    applyGainEnvelope(gain.gain, entry);
    source.connect(gain).connect(ctx.destination);
    // La duración de start() se mide en segundos de la fuente.
    source.start(entry.when, entry.offset, entry.duration * entry.speed);
    scheduled += 1;
  }
  return scheduled ? ctx.startRendering() : null;
}
