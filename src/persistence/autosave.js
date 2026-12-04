import { toSnapshot, unsavedAssetIds } from './snapshot.js';

/**
 * Guarda el proyecto automáticamente poco después de cada cambio.
 * Los archivos de medios se guardan una sola vez (son inmutables); la instantánea del
 * proyecto (pequeña) se reescribe en cada guardado. Los medios se guardan antes que la
 * instantánea para que ésta nunca apunte a un archivo que aún no existe.
 *
 * Estados: 'idle' | 'pending' | 'saving' | 'saved' | 'error'.
 */
export function createAutosave({ store, repo, onStatus = () => {}, delay = 800, timers = globalThis }) {
  const savedMedia = new Set();
  let timer = null;
  let running = null;
  let dirty = false;
  let status = 'idle';

  const setStatus = (next, detail = {}) => {
    status = next;
    onStatus({ status, ...detail });
  };

  async function pruneMedia(project) {
    for (const id of await repo.mediaIds()) {
      if (!project.assets[id]) {
        await repo.deleteMedia(id);
        savedMedia.delete(id);
      }
    }
  }

  async function writeOnce() {
    const project = store.get();
    dirty = false;
    setStatus('saving');
    for (const id of unsavedAssetIds(project, savedMedia)) {
      await repo.saveMedia(id, project.assets[id].file);
      savedMedia.add(id);
    }
    await repo.saveSnapshot({ ...toSnapshot(project), savedAt: new Date().toISOString() });
    await pruneMedia(project);
  }

  /** Guarda ya (y repite si hubo cambios mientras guardaba). */
  function flush() {
    timers.clearTimeout(timer);
    timer = null;
    if (running) return running;
    if (!dirty) return Promise.resolve();
    running = (async () => {
      try {
        while (dirty) await writeOnce();
        setStatus('saved', { at: new Date() });
      } catch (error) {
        dirty = true;
        setStatus('error', { error });
      } finally {
        running = null;
      }
    })();
    return running;
  }

  function schedule() {
    dirty = true;
    if (status !== 'saving') setStatus('pending');
    timers.clearTimeout(timer);
    timer = timers.setTimeout(flush, delay);
  }

  /** Empieza a vigilar el store. `knownMediaIds`: archivos que ya están guardados. */
  function start(knownMediaIds = []) {
    knownMediaIds.forEach((id) => savedMedia.add(id));
    return store.subscribe(schedule);
  }

  return {
    start,
    flush,
    /** Olvida qué medios están guardados (p. ej. al abrir otro proyecto) para volver a escribirlos. */
    forgetMedia: () => savedMedia.clear(),
    hasUnsavedChanges: () => dirty || running !== null,
    getStatus: () => status,
  };
}
