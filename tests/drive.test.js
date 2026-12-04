import { describe, it, expect, vi } from 'vitest';
import { uploadMissingMedia, saveProjectJson, loadProjectFromDrive, projectJson, driveProjectName } from '../src/cloud/driveSync.js';
import { isDriveConfigured } from '../src/cloud/googleConfig.js';
import { toSnapshot } from '../src/persistence/snapshot.js';
import { sampleProject } from './fixtures.js';

function projectWithFiles() {
  const { project, video } = sampleProject();
  const assets = {};
  for (const a of Object.values(project.assets)) assets[a.id] = { ...a, file: new File([a.name], a.name, { type: 'video/mp4' }) };
  assets[video.id].driveId = 'drive-video';
  return { project: { ...project, assets }, video };
}

function fakeApi(files = {}) {
  let next = 0;
  return {
    files,
    uploadFile: vi.fn(async (token, { blob, fileId }) => {
      const id = fileId ?? `new-${(next += 1)}`;
      files[id] = blob;
      return { id };
    }),
    downloadFile: vi.fn(async (token, id) => {
      if (!files[id]) throw Object.assign(new Error('not found'), { status: 404 });
      return files[id];
    }),
  };
}

describe('sincronización con Drive', () => {
  it('sube sólo los medios que no están en Drive', async () => {
    const { project, video } = projectWithFiles();
    const api = fakeApi();
    const ids = await uploadMissingMedia(project, { api, token: 't', folderId: 'f' });
    expect(Object.keys(ids)).toHaveLength(2);
    expect(ids[video.id]).toBeUndefined();
    expect(api.uploadFile).toHaveBeenCalledWith('t', expect.objectContaining({ parentId: 'f', mimeType: 'video/mp4' }));
  });

  it('actualiza el JSON existente y lo recrea si se borró en Drive', async () => {
    const api = fakeApi({ existente: new Blob(['{}']) });
    expect(await saveProjectJson('{"a":1}', { api, token: 't', folderId: 'f', fileId: 'existente', name: 'p.json' })).toBe('existente');
    api.uploadFile.mockRejectedValueOnce(Object.assign(new Error('gone'), { status: 404 }));
    expect(await saveProjectJson('{"a":2}', { api, token: 't', folderId: 'f', fileId: 'borrado', name: 'p.json' })).toBe('new-1');
  });

  it('el JSON no incluye archivos ni URLs y conserva los ids de Drive', () => {
    const { project, video } = projectWithFiles();
    const parsed = JSON.parse(projectJson(project));
    expect(parsed.project.assets[video.id].driveId).toBe('drive-video');
    expect(parsed.project.assets[video.id].file).toBeUndefined();
  });

  it('abre un proyecto desde Drive descargando sus medios', async () => {
    const { project, video } = projectWithFiles();
    const snapshot = toSnapshot(project);
    const api = fakeApi({ proyecto: new Blob([JSON.stringify(snapshot)]), 'drive-video': new Blob(['vid']) });
    const { snapshot: loaded, files } = await loadProjectFromDrive('proyecto', { api, token: 't' });
    expect(loaded.project.clips).toEqual(project.clips);
    expect(files.size).toBe(1);
    expect(await files.get(video.id).text()).toBe('vid');
  });

  it('rechaza un archivo que no es un proyecto', async () => {
    const api = fakeApi({ otro: new Blob(['no json']) });
    await expect(loadProjectFromDrive('otro', { api, token: 't' })).rejects.toThrow('no es un proyecto');
  });

  it('sólo se activa con las tres credenciales', () => {
    expect(isDriveConfigured({ clientId: 'a', apiKey: 'b', appId: '' })).toBe(false);
    expect(isDriveConfigured({ clientId: 'a', apiKey: 'b', appId: 'c' })).toBe(true);
  });

  it('nombra el proyecto en Drive con la fecha', () => {
    expect(driveProjectName(new Date(2026, 11, 4, 9, 5))).toBe('Proyecto EdiThor 2026-12-04 09.05.edithor.json');
  });
});
