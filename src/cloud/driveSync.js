import { toSnapshot, isSnapshot } from '../persistence/snapshot.js';

/**
 * Lógica de sincronización con Drive, independiente del navegador (la API se inyecta).
 * En Drive el proyecto es un JSON pequeño que referencia cada medio por su id de Drive:
 * cada video se sube una sola vez y después sólo se actualiza el JSON (pocos KB).
 */
export const PROJECT_MIME = 'application/json';
export const MEDIA_MIMES = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska', 'video/ogg', 'audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/mp4', 'audio/aac', 'audio/flac', 'image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif', 'image/bmp'];

export const projectJson = (project) => JSON.stringify(toSnapshot(project));

/** Sube los medios que aún no están en Drive. Devuelve `{ assetId: driveId }` de los nuevos. */
export async function uploadMissingMedia(project, { api, token, folderId, onProgress }) {
  const pending = Object.values(project.assets).filter((a) => !a.driveId && a.file);
  const uploaded = {};
  for (const [index, asset] of pending.entries()) {
    const { id } = await api.uploadFile(token, {
      blob: asset.file,
      name: asset.name,
      mimeType: asset.file.type,
      parentId: folderId,
      onProgress: (p) => onProgress?.({ name: asset.name, index, count: pending.length, progress: p }),
    });
    uploaded[asset.id] = id;
  }
  return uploaded;
}

/** Crea o actualiza el JSON del proyecto. Devuelve el id del archivo en Drive. */
export async function saveProjectJson(json, { api, token, folderId, fileId, name }) {
  const blob = new Blob([json], { type: PROJECT_MIME });
  if (fileId) {
    try {
      return (await api.uploadFile(token, { blob, mimeType: PROJECT_MIME, fileId })).id;
    } catch (error) {
      if (error.status !== 404) throw error; // Se borró en Drive: se crea de nuevo.
    }
  }
  return (await api.uploadFile(token, { blob, name, mimeType: PROJECT_MIME, parentId: folderId })).id;
}

/** Descarga el JSON del proyecto y sus medios. Devuelve `{ snapshot, files }` (Map assetId → File). */
export async function loadProjectFromDrive(fileId, { api, token, onProgress }) {
  let snapshot;
  try {
    snapshot = JSON.parse(await (await api.downloadFile(token, fileId)).text());
  } catch (error) {
    if (error.status) throw error;
    throw new Error('El archivo elegido no es un proyecto de EdiThor');
  }
  if (!isSnapshot(snapshot)) throw new Error('El archivo elegido no es un proyecto de EdiThor');
  const assets = Object.values(snapshot.project.assets).filter((a) => a.driveId);
  const files = new Map();
  for (const [index, asset] of assets.entries()) {
    try {
      const blob = await api.downloadFile(token, asset.driveId, {
        onProgress: (p) => onProgress?.({ name: asset.name, index, count: assets.length, progress: p }),
      });
      files.set(asset.id, new File([blob], asset.name, { type: asset.mime || blob.type }));
    } catch {
      /* El medio ya no está en Drive: fromSnapshot lo informará como faltante. */
    }
  }
  return { snapshot, files };
}

/** Nombre del archivo de proyecto en Drive. */
export function driveProjectName(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `Proyecto EdiThor ${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}.${pad(date.getMinutes())}.edithor.json`;
}
