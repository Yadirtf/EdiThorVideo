import { uid } from './ids.js';
import { clamp } from './time.js';
import { defaultsFor } from './clipProps.js';
import { TRACK_ACCEPTS, MIN_CLIP_DURATION, clipEnd, sourceLimit, createTrack, clipSpeed } from './project.js';

/* Operaciones puras sobre el proyecto: reciben un proyecto y devuelven uno nuevo. */

const EPS = 1e-6;

export const getClip = (project, clipId) => project.clips.find((c) => c.id === clipId);
export const getTrack = (project, trackId) => project.tracks.find((t) => t.id === trackId);
export const clipsOnTrack = (project, trackId, ignoreId) =>
  project.clips.filter((c) => c.trackId === trackId && c.id !== ignoreId);

export const canPlace = (track, clipType) => Boolean(track && TRACK_ACCEPTS[track.kind]?.includes(clipType));

export function projectDuration(project) {
  return project.clips.reduce((max, clip) => Math.max(max, clipEnd(clip)), 0);
}

const overlaps = (start, end, clip) => start < clipEnd(clip) - EPS && end > clip.start + EPS;

/** Busca la posición libre más cercana a `desired` donde quepa un clip de `duration`. */
export function findFreeStart(clips, duration, desired) {
  const fits = (start) => start >= -EPS && !clips.some((c) => overlaps(start, start + duration, c));
  const candidates = [Math.max(0, desired), ...clips.flatMap((c) => [clipEnd(c), c.start - duration])];
  const valid = candidates.filter(fits).map((s) => Math.max(0, s));
  if (!valid.length) return clips.reduce((max, c) => Math.max(max, clipEnd(c)), 0);
  return valid.reduce((best, s) => (Math.abs(s - desired) < Math.abs(best - desired) ? s : best));
}

const replaceClip = (project, clip) => ({
  ...project,
  clips: project.clips.map((c) => (c.id === clip.id ? clip : c)),
});

export function addAsset(project, asset) {
  return { ...project, assets: { ...project.assets, [asset.id]: asset } };
}

/** Añade un clip evitando solapamientos en su pista. */
export function addClip(project, clip) {
  const track = getTrack(project, clip.trackId);
  if (!canPlace(track, clip.type)) return project;
  const start = findFreeStart(clipsOnTrack(project, track.id), clip.duration, clip.start);
  return { ...project, clips: [...project.clips, { ...clip, start }] };
}

export function removeClip(project, clipId) {
  return { ...project, clips: project.clips.filter((c) => c.id !== clipId) };
}

export function updateClip(project, clipId, patch) {
  const clip = getClip(project, clipId);
  return clip ? replaceClip(project, { ...clip, ...patch }) : project;
}

/** Mueve un clip a otro instante (y opcionalmente a otra pista compatible). */
export function moveClip(project, clipId, desiredStart, trackId) {
  const clip = getClip(project, clipId);
  if (!clip) return project;
  const target = getTrack(project, trackId ?? clip.trackId);
  const finalTrack = canPlace(target, clip.type) ? target.id : clip.trackId;
  const start = findFreeStart(clipsOnTrack(project, finalTrack, clipId), clip.duration, desiredStart);
  return replaceClip(project, { ...clip, start, trackId: finalTrack });
}

/** Recorta el borde izquierdo ('start') o derecho ('end') de un clip hasta `time`. */
export function trimClip(project, clipId, edge, time) {
  const clip = getClip(project, clipId);
  if (!clip) return project;
  const neighbors = clipsOnTrack(project, clip.trackId, clipId);
  const limit = sourceLimit(clip, project.assets[clip.assetId]);
  const speed = clipSpeed(clip);
  const end = clipEnd(clip);

  if (edge === 'start') {
    const prevEnd = neighbors.filter((c) => clipEnd(c) <= clip.start + EPS).reduce((m, c) => Math.max(m, clipEnd(c)), 0);
    const hasSource = Number.isFinite(limit);
    const minStart = hasSource ? Math.max(prevEnd, clip.start - clip.offset / speed) : prevEnd;
    const start = clamp(time, minStart, end - MIN_CLIP_DURATION);
    const delta = start - clip.start;
    const offset = hasSource ? clip.offset + delta * speed : clip.offset;
    return replaceClip(project, { ...clip, start, offset, duration: clip.duration - delta });
  }

  const nextStart = neighbors.filter((c) => c.start >= end - EPS).reduce((m, c) => Math.min(m, c.start), Infinity);
  const maxEnd = Math.min(nextStart, clip.start + (limit - clip.offset) / speed);
  const newEnd = clamp(time, clip.start + MIN_CLIP_DURATION, maxEnd);
  return replaceClip(project, { ...clip, duration: newEnd - clip.start });
}

/** Divide un clip en dos en el instante `time`. Devuelve el proyecto y el id del clip nuevo. */
export function splitClip(project, clipId, time) {
  const clip = getClip(project, clipId);
  if (!clip) return { project, newClipId: null };
  const cut = time - clip.start;
  if (cut < MIN_CLIP_DURATION - EPS || clip.duration - cut < MIN_CLIP_DURATION - EPS) {
    return { project, newClipId: null };
  }
  // El fundido de salida queda en la pieza derecha y el de entrada en la izquierda (sin bache en el corte).
  const left = { ...clip, duration: cut, fadeOut: 0 };
  const right = { ...clip, id: uid('clip'), start: time, offset: clip.offset + cut * clipSpeed(clip), duration: clip.duration - cut, fadeIn: 0 };
  const clips = project.clips.flatMap((c) => (c.id === clipId ? [left, right] : [c]));
  return { project: { ...project, clips }, newClipId: right.id };
}

/**
 * Cambia la velocidad conservando el fragmento de fuente: la duración en el timeline se escala
 * (p. ej. 2x => la mitad de duración). Si al alargarse chocaría con el clip siguiente, se recorta.
 */
export function setClipSpeed(project, clipId, speed) {
  const clip = getClip(project, clipId);
  if (!clip || !(speed > 0)) return project;
  const duration = (clip.duration * clipSpeed(clip)) / speed;
  const withSpeed = replaceClip(project, { ...clip, speed, duration: Math.min(clip.duration, duration) });
  return trimClip(withSpeed, clipId, 'end', clip.start + duration);
}

/** Clips activos en `time`. Los visuales se ordenan de la capa inferior a la superior. */
export function activeClipsAt(project, time) {
  const order = new Map(project.tracks.map((t, i) => [t.id, i]));
  return project.clips
    .filter((c) => time >= c.start - EPS && time < clipEnd(c) - EPS)
    .sort((a, b) => order.get(b.trackId) - order.get(a.trackId));
}

export function addTrack(project, kind) {
  const count = project.tracks.filter((t) => t.kind === kind).length + 1;
  const prefix = { video: 'V', text: 'T', audio: 'A' }[kind];
  const track = createTrack(kind, `${prefix}${count}`);
  const tracks = kind === 'audio' ? [...project.tracks, track] : [track, ...project.tracks];
  return { ...project, tracks };
}

export function updateTrack(project, trackId, patch) {
  return { ...project, tracks: project.tracks.map((t) => (t.id === trackId ? { ...t, ...patch } : t)) };
}

/** Primera pista compatible con el tipo de clip (la más baja para video, para que no tape). */
export function defaultTrackFor(project, clipType) {
  const compatible = project.tracks.filter((t) => canPlace(t, clipType));
  return clipType === 'video' || clipType === 'image' ? compatible[compatible.length - 1] : compatible[0];
}

/** Primera pista compatible (de arriba abajo) libre en [start, start + duration), o null. */
export function findFreeTrack(project, clipType, start, duration) {
  return (
    project.tracks
      .filter((t) => canPlace(t, clipType))
      .find((t) => !clipsOnTrack(project, t.id).some((c) => overlaps(start, start + duration, c))) ?? null
  );
}

/** Tiempos de borde de todos los clips (para el imán/snap). */
export function edgeTimes(project, ignoreId) {
  return project.clips.filter((c) => c.id !== ignoreId).flatMap((c) => [c.start, clipEnd(c)]);
}

/** Pista compatible libre en ese intervalo; si no hay, crea una nueva del tipo indicado. */
export function ensureFreeTrack(project, trackKind, clipType, start, duration) {
  const free = findFreeTrack(project, clipType, start, duration);
  if (free) return { project, track: free };
  const next = addTrack(project, trackKind);
  const created = next.tracks.find((t) => !project.tracks.includes(t));
  return { project: next, track: created };
}

/**
 * Separa el sonido de un clip de video en un clip de audio independiente (mismo archivo,
 * mismos tiempos, volumen, velocidad y fundidos) en una pista de audio libre.
 * El video queda sin sonido propio (`audioDetached`).
 */
export function detachAudio(project, clipId) {
  const clip = getClip(project, clipId);
  if (!clip || clip.type !== 'video' || clip.audioDetached) return { project, audioClipId: null };
  const placed = ensureFreeTrack(project, 'audio', 'audio', clip.start, clip.duration);
  const audioClip = {
    ...defaultsFor('audio'),
    id: uid('clip'),
    type: 'audio',
    assetId: clip.assetId,
    trackId: placed.track.id,
    start: clip.start,
    duration: clip.duration,
    offset: clip.offset,
    volume: clip.volume ?? 1,
    speed: clip.speed ?? 1,
    fadeIn: clip.fadeIn ?? 0,
    fadeOut: clip.fadeOut ?? 0,
  };
  const withVideo = replaceClip(placed.project, { ...clip, audioDetached: true });
  return { project: { ...withVideo, clips: [...withVideo.clips, audioClip] }, audioClipId: audioClip.id };
}
