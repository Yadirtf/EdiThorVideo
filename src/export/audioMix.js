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
    }));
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
    gain.gain.value = entry.gain;
    source.connect(gain).connect(ctx.destination);
    source.start(entry.when, entry.offset, entry.duration);
    scheduled += 1;
  }
  return scheduled ? ctx.startRendering() : null;
}
