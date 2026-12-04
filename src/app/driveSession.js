import { googleConfig } from '../cloud/googleConfig.js';
import { createGoogleAuth } from '../cloud/googleAuth.js';
import { pickDriveFiles } from '../cloud/googlePicker.js';
import * as driveApi from '../cloud/driveApi.js';
import { MEDIA_MIMES, PROJECT_MIME, projectJson, uploadMissingMedia, saveProjectJson, loadProjectFromDrive, driveProjectName } from '../cloud/driveSync.js';

const FOLDER_NAME = 'EdiThor Video';
const SYNC_DELAY = 3000;

/**
 * Integración con Google Drive:
 * - Importar medios desde Drive (selector de Google).
 * - Guardar el proyecto en Drive y, desde entonces, sincronizar cada cambio (sólo el JSON; medios nuevos una vez).
 * - Abrir un proyecto guardado en Drive (en este u otro equipo).
 * Estados ('drive-status'): 'off' | 'pending' | 'syncing' | 'synced' | 'reconnect' | 'error'.
 */
export function createDriveSession({ project, events, commands, session, config = googleConfig, api = driveApi }) {
  const auth = createGoogleAuth({ clientId: config.clientId });
  const notify = (message, kind = 'info') => events.emit('toast', { message, kind });
  let link = null; // { fileId, folderId, name }
  let lastJson = null;
  let timer = null;
  let syncing = null;
  let dirty = false;

  const emit = (status, detail = {}) => events.emit('drive-status', { status, linked: Boolean(link), ...detail });
  const progressText = ({ name, index, count, progress }) => `${name} (${index + 1}/${count}) ${Math.round(progress * 100)}%`;

  async function setLink(next) {
    link = next;
    lastJson = null;
    await session.repo.saveMeta('drive', next).catch(() => {});
    emit(next ? 'synced' : 'off');
  }

  const setDriveIds = (ids) =>
    Object.keys(ids).length &&
    project.setEverywhere((p) => {
      const assets = { ...p.assets };
      for (const [assetId, driveId] of Object.entries(ids)) if (assets[assetId]) assets[assetId] = { ...assets[assetId], driveId };
      return { ...p, assets };
    });

  async function syncNow(token) {
    dirty = false;
    emit('syncing');
    const ids = await uploadMissingMedia(project.get(), {
      api, token, folderId: link.folderId,
      onProgress: (p) => emit('syncing', { detail: `Subiendo ${progressText(p)}` }),
    });
    setDriveIds(ids);
    const json = projectJson(project.get());
    if (json !== lastJson) {
      const fileId = await saveProjectJson(json, { api, token, folderId: link.folderId, fileId: link.fileId, name: link.name });
      if (fileId !== link.fileId) await setLink({ ...link, fileId });
      lastJson = json;
    }
  }

  /** Sincroniza si hay vínculo y token vigente; si el token caducó, pide reconectar. */
  async function sync({ token = auth.currentToken() } = {}) {
    clearTimeout(timer);
    if (!link) return;
    if (!token) return emit('reconnect');
    if (syncing) return syncing;
    syncing = (async () => {
      try {
        do await syncNow(token);
        while (dirty);
        emit('synced', { at: new Date() });
      } catch (error) {
        emit(error.status === 401 ? 'reconnect' : 'error', { error });
      } finally {
        syncing = null;
      }
    })();
    return syncing;
  }

  function onProjectChange() {
    if (!link) return;
    dirty = true;
    emit('pending');
    clearTimeout(timer);
    timer = setTimeout(() => sync(), SYNC_DELAY);
  }

  async function withToken(task) {
    try {
      return await task(await auth.getToken());
    } catch (error) {
      notify(`Google Drive: ${error.message}`, 'error');
      emit(link ? 'error' : 'off', { error });
      return null;
    }
  }

  /** Elige videos/audios/imágenes en Drive y los importa al proyecto. */
  const importMedia = () =>
    withToken(async (token) => {
      const docs = await pickDriveFiles({ token, ...config, mimeTypes: MEDIA_MIMES, multiselect: true, title: 'Importar desde Google Drive' });
      const files = [];
      for (const [index, doc] of docs.entries()) {
        const blob = await api.downloadFile(token, doc.id, {
          size: doc.sizeBytes,
          onProgress: (progress) => emit('syncing', { detail: `Descargando ${progressText({ name: doc.name, index, count: docs.length, progress })}` }),
        });
        files.push({ doc, file: new File([blob], doc.name, { type: doc.mimeType || blob.type }) });
      }
      if (!files.length) return emit(link ? 'synced' : 'off');
      const assets = await commands.importMedia(files.map((f) => f.file));
      const ids = {};
      for (const asset of assets) ids[asset.id] = files.find((f) => f.file === asset.file)?.doc.id;
      setDriveIds(Object.fromEntries(Object.entries(ids).filter(([, v]) => v)));
      notify(`${assets.length} archivo(s) importado(s) desde Drive`, 'success');
      emit(link ? 'pending' : 'off');
      if (link) sync({ token });
    });

  /** Guarda el proyecto en Drive (la primera vez crea el archivo) y activa la sincronización. */
  const saveToDrive = () =>
    withToken(async (token) => {
      if (!link) {
        const folderId = await api.ensureFolder(token, FOLDER_NAME);
        await setLink({ folderId, fileId: null, name: driveProjectName() });
      }
      dirty = true;
      await sync({ token });
      if (link?.fileId) notify(`Proyecto guardado en Drive (carpeta "${FOLDER_NAME}")`, 'success');
    });

  /** Abre un proyecto guardado en Drive y lo vincula para seguir sincronizando. */
  const openFromDrive = () =>
    withToken(async (token) => {
      const [doc] = await pickDriveFiles({ token, ...config, mimeTypes: [PROJECT_MIME], title: 'Abrir proyecto de EdiThor' });
      if (!doc) return;
      emit('syncing', { detail: 'Abriendo proyecto…' });
      const { snapshot, files } = await loadProjectFromDrive(doc.id, {
        api, token,
        onProgress: (p) => emit('syncing', { detail: `Descargando ${progressText(p)}` }),
      });
      const meta = await api.getMetadata(token, doc.id);
      const folderId = await api.ensureFolder(token, FOLDER_NAME);
      await setLink({ folderId, fileId: doc.id, name: meta.name });
      session.openSnapshot(snapshot, files, 'drive');
      clearTimeout(timer);
      dirty = false;
      lastJson = projectJson(project.get());
      emit('synced', { at: new Date() });
    });

  const reconnect = () => withToken((token) => sync({ token }));

  async function start() {
    link = (await session.repo.loadMeta('drive').catch(() => null)) ?? null;
    emit(link ? 'reconnect' : 'off');
    project.subscribe(onProjectChange);
    events.on('project-replaced', ({ source }) => {
      if (source === 'new' || source === 'file') setLink(null);
    });
  }

  const hasPendingSync = () => Boolean(link) && (dirty || syncing !== null);

  return { start, importMedia, saveToDrive, openFromDrive, reconnect, unlink: () => setLink(null), hasPendingSync };
}
