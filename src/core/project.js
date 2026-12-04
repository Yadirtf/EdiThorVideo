import { uid } from './ids.js';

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

const BASE_VISUAL = { opacity: 1, scale: 1, x: 0, y: 0 };

/** Crea un clip a partir de un asset (video, imagen o audio). */
export function createMediaClip(asset, trackId, start = 0) {
  const duration = asset.type === 'image' ? DEFAULT_IMAGE_DURATION : asset.duration;
  const clip = {
    id: uid('clip'),
    type: asset.type,
    assetId: asset.id,
    trackId,
    start,
    duration,
    offset: 0,
  };
  if (asset.type !== 'image') clip.volume = 1;
  if (asset.type !== 'audio') Object.assign(clip, BASE_VISUAL);
  return clip;
}

/** Crea un clip de texto superpuesto. x/y son desplazamientos relativos (-0.5..0.5). */
export function createTextClip(trackId, start = 0, text = 'Tu texto aquí') {
  return {
    id: uid('clip'),
    type: 'text',
    trackId,
    start,
    duration: DEFAULT_TEXT_DURATION,
    offset: 0,
    text,
    fontSize: 64,
    color: '#ffffff',
    background: '#00000080',
    bold: true,
    ...BASE_VISUAL,
    y: 0.35,
  };
}

/** Duración máxima de la fuente de un clip (Infinity para imágenes y textos). */
export function sourceLimit(clip, asset) {
  if (clip.type === 'video' || clip.type === 'audio') return asset?.duration ?? Infinity;
  return Infinity;
}

export const clipEnd = (clip) => clip.start + clip.duration;
