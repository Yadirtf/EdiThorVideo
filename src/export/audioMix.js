import { getTrack, projectDuration } from '../core/timeline.js';
import { fadeFactor, clipVolume } from '../engine/effects.js';
import { createLimiter } from '../engine/audioLimiter.js';

/** Lista de fragmentos de audio a mezclar (clips de audio y el sonido de los clips de video). */
export function buildAudioSchedule(project) {
  return project.clips
    .filter((clip) => clip.type === 'audio' || clip.type === 'video')
    .filter((clip) => !getTrack(project, clip.trackId)?.muted && clipVolume(clip) > 0)
    .map((clip) => ({
      clipId: clip.id,
      assetId: clip.assetId,
      when: clip.start,
      offset: clip.offset,
      duration: clip.duration,
      gain: clipVolume(clip),
      speed: clip.speed ?? 1,
      fadeIn: clip.fadeIn ?? 0,
      fadeOut: clip.fadeOut ?? 0,
    }));
}

/**
 * Puntos {time, value} de la envolvente de volumen. Entre puntos la variación es lineal, así que
 * reproduce exactamente el mismo factor de fundido que la vista previa (mín. entre entrada y salida).
 */
export function gainEnvelope({ when, duration, gain, fadeIn, fadeOut }) {
  const end = when + duration;
  const factor = (t) => fadeFactor({ start: when, duration, fadeIn, fadeOut }, t);
  const times = [when, end];
  if (fadeIn > 0) times.push(when + fadeIn);
  if (fadeOut > 0) times.push(end - fadeOut);
  if (fadeIn > 0 && fadeOut > 0 && fadeIn + fadeOut > duration) times.push((when * fadeOut + end * fadeIn) / (fadeIn + fadeOut));
  return [...new Set(times.map((t) => Math.min(end, Math.max(when, t))))]
    .sort((x, y) => x - y)
    .map((time) => ({ time, value: gain * factor(time) }));
}

function applyGainEnvelope(param, entry) {
  const [first, ...rest] = gainEnvelope(entry);
  param.setValueAtTime(first.value, first.time);
  rest.forEach((point) => param.linearRampToValueAtTime(point.value, point.time));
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
  const limiter = createLimiter(ctx, ctx.destination);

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
    source.connect(gain).connect(limiter);
    // La duración de start() se mide en segundos de la fuente.
    source.start(entry.when, entry.offset, entry.duration * entry.speed);
    scheduled += 1;
  }
  return scheduled ? ctx.startRendering() : null;
}
