import { openDatabase } from './idb.js';

/**
 * Almacén local del proyecto en IndexedDB (dentro del navegador, en este equipo):
 * - `project`: la instantánea del proyecto actual (clave 'current').
 * - `media`: los archivos importados, por id de asset.
 */
const DB_NAME = 'edithor';
const CURRENT = 'current';

export function createLocalRepo() {
  let dbPromise = null;
  const db = () => (dbPromise ??= openDatabase(DB_NAME, 1, ['project', 'media']));

  return {
    loadSnapshot: async () => (await db()).get('project', CURRENT),
    saveSnapshot: async (snapshot) => (await db()).put('project', CURRENT, snapshot),
    loadMedia: async (id) => (await db()).get('media', id),
    saveMedia: async (id, blob) => (await db()).put('media', id, blob),
    /** Datos pequeños asociados al proyecto (p. ej. su vínculo con Drive). */
    loadMeta: async (key) => (await db()).get('project', `meta:${key}`),
    saveMeta: async (key, value) => (await db()).put('project', `meta:${key}`, value),
    mediaIds: async () => (await db()).keys('media'),
    deleteMedia: async (id) => (await db()).delete('media', id),
    async clear() {
      const d = await db();
      await Promise.all([d.clear('project'), d.clear('media')]);
    },
  };
}

/** Pide al navegador que no borre estos datos cuando falte espacio. */
export async function requestPersistentStorage() {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
