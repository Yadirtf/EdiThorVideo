/**
 * Conversión entre el proyecto en memoria y una instantánea serializable.
 * Los assets en memoria llevan `file` (Blob) y `url` (blob:), que no se pueden guardar como JSON:
 * la instantánea guarda sólo sus metadatos y los archivos se guardan aparte, indexados por id de asset.
 */
export const SNAPSHOT_FORMAT = 'edithor-project';
export const SNAPSHOT_VERSION = 1;

/** Proyecto → objeto plano (sin archivos ni URLs). */
export function toSnapshot(project) {
  const assets = {};
  for (const { file, url, ...meta } of Object.values(project.assets)) {
    assets[meta.id] = { ...meta, mime: file?.type || meta.mime || '' };
  }
  return {
    format: SNAPSHOT_FORMAT,
    version: SNAPSHOT_VERSION,
    project: { settings: project.settings, tracks: project.tracks, clips: project.clips, assets },
  };
}

export function isSnapshot(value) {
  const p = value?.project;
  return (
    value?.format === SNAPSHOT_FORMAT &&
    Number.isInteger(value.version) &&
    value.version <= SNAPSHOT_VERSION &&
    p && typeof p.settings === 'object' && Array.isArray(p.tracks) && Array.isArray(p.clips) && typeof p.assets === 'object'
  );
}

/**
 * Instantánea → proyecto. `getFile(assetId)` devuelve el Blob guardado (o null);
 * `makeUrl(blob)` crea la URL de reproducción. Los assets sin archivo y sus clips se descartan
 * para no dejar el proyecto en un estado que no se pueda reproducir ni exportar.
 */
export function fromSnapshot(snapshot, getFile, makeUrl) {
  if (!isSnapshot(snapshot)) throw new Error('El archivo no es un proyecto de EdiThor válido');
  const { settings, tracks, clips, assets: saved } = snapshot.project;
  const assets = {};
  const missing = [];
  for (const meta of Object.values(saved)) {
    const file = getFile(meta.id);
    if (!file) {
      missing.push(meta.name);
      continue;
    }
    assets[meta.id] = { ...meta, file, url: makeUrl(file) };
  }
  const keptClips = clips.filter((c) => !c.assetId || assets[c.assetId]);
  return { project: { settings, tracks, clips: keptClips, assets }, missing };
}

/** Ids de assets cuyo archivo aún no está guardado. */
export const unsavedAssetIds = (project, savedIds) =>
  Object.keys(project.assets).filter((id) => !savedIds.has(id) && project.assets[id].file);
