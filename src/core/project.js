import { uid } from './ids.js';
import { defaultsFor } from './clipProps.js';

/** Tipos de pista y qué tipos de clip acepta cada una. */
export const TRACK_ACCEPTS = {
  video: ['video', 'image'],
  text: ['text'],
  audio: ['audio'],
};

export const DEFAULT_IMAGE_DURATION = 5;
export const DEFAULT_TEXT_DURATION = 4;
export const MIN_CLIP_DURATION = 0.1;

export function createTrack(kind, name) {
  return { id: uid('track'), kind, name, muted: false, hidden: false };
}

/** Proyecto vacío. El orden de `tracks` es de arriba (capa superior) a abajo. */
export function createProject({ width = 1280, height = 720, fps = 30 } = {}) {
  return {
    settings: { width, height, fps },
    assets: {},
    tracks: [
      createTrack('text', 'T1'),
      createTrack('video', 'V2'),
      createTrack('video', 'V1'),
      createTrack('audio', 'A1'),
    ],
    clips: [],
  };
}

/** Crea un asset (metadatos del archivo importado). */
export function createAsset({ name, type, duration = 0, width = 0, height = 0, url, file, thumbnail = '' }) {
  return { id: uid('asset'), name, type, duration, width, height, url, file, thumbnail };
}

/** Crea un clip a partir de un asset (video, imagen o audio). */
export function createMediaClip(asset, trackId, start = 0) {
  const duration = asset.type === 'image' ? DEFAULT_IMAGE_DURATION : asset.duration;
  return {
    ...defaultsFor(asset.type),
    id: uid('clip'),
    type: asset.type,
    assetId: asset.id,
    trackId,
    start,
    duration,
    offset: 0,
  };
}

/** Crea un clip de texto superpuesto. `props` permite aplicar una plantilla. */
export function createTextClip(trackId, start = 0, props = {}) {
  return {
    ...defaultsFor('text'),
    y: 0.35,
    ...props,
    id: uid('clip'),
    type: 'text',
    trackId,
    start,
    duration: DEFAULT_TEXT_DURATION,
    offset: 0,
  };
}

/** Duración máxima de la fuente de un clip (Infinity para imágenes y textos). */
export function sourceLimit(clip, asset) {
  if (clip.type === 'video' || clip.type === 'audio') return asset?.duration ?? Infinity;
  return Infinity;
}

export const clipEnd = (clip) => clip.start + clip.duration;

/** Velocidad efectiva del clip (1 si no aplica). */
export const clipSpeed = (clip) => clip.speed ?? 1;

/** Instante dentro del archivo fuente que corresponde al instante `time` del timeline. */
export const sourceTimeAt = (clip, time) => clip.offset + (time - clip.start) * clipSpeed(clip);

/** Segundos de fuente que consume el clip. */
export const sourceSpan = (clip) => clip.duration * clipSpeed(clip);
