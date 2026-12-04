import { createProject } from '../core/project.js';
import { fromSnapshot } from '../persistence/snapshot.js';
import { createAutosave } from '../persistence/autosave.js';
import { createLocalRepo, requestPersistentStorage } from '../persistence/localRepo.js';
import { packProject, unpackProject, projectFileName } from '../persistence/projectFile.js';
import { downloadBlob } from '../export/download.js';

/**
 * Ciclo de vida del proyecto: restaurar al abrir, autoguardado local,
 * nuevo proyecto y archivo portable (guardar copia / abrir).
 */
export function createProjectSession({ project, ui, events, playback, repo = createLocalRepo() }) {
  const notify = (message, kind = 'info') => events.emit('toast', { message, kind });
  const autosave = createAutosave({ store: project, repo, onStatus: (s) => events.emit('save-status', s) });

  /** Sustituye el proyecto en pantalla y libera las URLs del anterior. `source`: 'restore' | 'new' | 'file' | 'drive'. */
  function replaceProject(next, source) {
    const previous = Object.values(project.get().assets);
    ui.set((s) => ({ ...s, selectedClipId: null }));
    project.reset(next);
    playback.seek(0);
    events.emit('project-replaced', { source });
    setTimeout(() => previous.forEach((a) => a.url && URL.revokeObjectURL(a.url)), 1000);
  }

  const warnMissing = (missing) =>
    missing.length && notify(`No se encontraron ${missing.length} archivo(s): ${missing.join(', ')}`, 'error');

  /** Recupera el último proyecto guardado en este navegador y empieza a autoguardar. */
  async function restore() {
    let knownIds = [];
    try {
      const snapshot = await repo.loadSnapshot();
      knownIds = await repo.mediaIds();
      if (snapshot) {
        const files = new Map();
        for (const id of Object.keys(snapshot.project?.assets ?? {})) files.set(id, await repo.loadMedia(id));
        const { project: restored, missing } = fromSnapshot(snapshot, (id) => files.get(id), (f) => URL.createObjectURL(f));
        replaceProject(restored, 'restore');
        warnMissing(missing);
        if (restored.clips.length || Object.keys(restored.assets).length) notify('Proyecto recuperado', 'success');
      }
    } catch (error) {
      notify(`No se pudo recuperar el proyecto guardado: ${error.message}`, 'error');
    }
    autosave.start(knownIds);
    requestPersistentStorage();
  }

  function newProject() {
    replaceProject(createProject(project.get().settings), 'new');
  }

  async function saveCopy() {
    notify('Preparando el archivo del proyecto…');
    try {
      downloadBlob(await packProject(project.get()), projectFileName());
    } catch (error) {
      notify(`No se pudo guardar la copia: ${error.message}`, 'error');
    }
  }

  /** Abre una instantánea con sus archivos (Map assetId → File). */
  function openSnapshot(snapshot, files, source) {
    const { project: opened, missing } = fromSnapshot(snapshot, (id) => files.get(id), (f) => URL.createObjectURL(f));
    autosave.forgetMedia();
    replaceProject(opened, source);
    warnMissing(missing);
    notify('Proyecto abierto', 'success');
  }

  async function openFile(file) {
    try {
      const { snapshot, files } = await unpackProject(file);
      openSnapshot(snapshot, files, 'file');
    } catch (error) {
      notify(`No se pudo abrir el proyecto: ${error.message}`, 'error');
    }
  }

  return {
    restore,
    newProject,
    saveCopy,
    openFile,
    openSnapshot,
    repo,
    flush: autosave.flush,
    hasUnsavedChanges: autosave.hasUnsavedChanges,
  };
}
