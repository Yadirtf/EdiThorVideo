import { toSnapshot, isSnapshot } from './snapshot.js';
import { createZip } from './zip/zipWriter.js';
import { readZip } from './zip/zipReader.js';

/**
 * Archivo de proyecto portable: un ZIP con `project.json` y los medios en `media/<assetId>/<nombre>`.
 * Sirve para llevar la edición a otro equipo o guardar una copia de seguridad.
 */
const MANIFEST = 'project.json';
const mediaPath = (asset) => `media/${asset.id}/${asset.name.replace(/[\\/]/g, '_')}`;

export async function packProject(project) {
  const snapshot = { ...toSnapshot(project), savedAt: new Date().toISOString() };
  const assets = Object.values(project.assets).filter((a) => a.file);
  const manifest = new Blob([JSON.stringify(snapshot)], { type: 'application/json' });
  return createZip([
    { name: MANIFEST, blob: manifest },
    ...assets.map((asset) => ({ name: mediaPath(asset), blob: asset.file })),
  ]);
}

/** Devuelve `{ snapshot, files }` con `files` = Map assetId → File. */
export async function unpackProject(blob) {
  const entries = await readZip(blob);
  const manifest = entries.get(MANIFEST);
  if (!manifest) throw new Error('El archivo no contiene un proyecto de EdiThor');
  let snapshot;
  try {
    snapshot = JSON.parse(await manifest.text());
  } catch {
    throw new Error('El proyecto está dañado');
  }
  if (!isSnapshot(snapshot)) throw new Error('El archivo no es un proyecto de EdiThor válido');
  const files = new Map();
  for (const asset of Object.values(snapshot.project.assets)) {
    const data = entries.get(mediaPath(asset));
    if (data) files.set(asset.id, new File([data], asset.name, { type: asset.mime || '' }));
  }
  return { snapshot, files };
}

export function projectFileName(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(date.getHours())}${pad(date.getMinutes())}`;
  return `edithor-proyecto-${stamp}.zip`;
}
