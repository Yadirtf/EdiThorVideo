import { describe, it, expect, vi } from 'vitest';
import { toSnapshot, fromSnapshot, isSnapshot, unsavedAssetIds } from '../src/persistence/snapshot.js';
import { createAutosave } from '../src/persistence/autosave.js';
import { createStore } from '../src/core/store.js';
import { sampleProject } from './fixtures.js';

const withFiles = (project) => {
  const assets = {};
  for (const a of Object.values(project.assets)) {
    assets[a.id] = { ...a, url: `blob:${a.id}`, file: new File([a.name], a.name, { type: 'video/mp4' }) };
  }
  return { ...project, assets };
};

describe('instantánea del proyecto', () => {
  it('quita archivos y URLs y es serializable', () => {
    const project = withFiles(sampleProject().project);
    const snap = toSnapshot(project);
    expect(isSnapshot(snap)).toBe(true);
    for (const asset of Object.values(snap.project.assets)) {
      expect(asset.file).toBeUndefined();
      expect(asset.url).toBeUndefined();
      expect(asset.mime).toBe('video/mp4');
    }
    expect(JSON.parse(JSON.stringify(snap))).toEqual(snap);
  });

  it('reconstruye el proyecto con los archivos guardados', () => {
    const project = withFiles(sampleProject().project);
    const snap = JSON.parse(JSON.stringify(toSnapshot(project)));
    const { project: restored, missing } = fromSnapshot(snap, (id) => project.assets[id].file, () => 'blob:nuevo');
    expect(missing).toEqual([]);
    expect(restored.clips).toEqual(project.clips);
    expect(restored.tracks).toEqual(project.tracks);
    const [first] = Object.values(restored.assets);
    expect(first.file).toBe(project.assets[first.id].file);
    expect(first.url).toBe('blob:nuevo');
  });

  it('descarta assets sin archivo y sus clips', () => {
    const { project, video } = sampleProject();
    const files = withFiles(project);
    const snap = toSnapshot(files);
    const getFile = (id) => (id === video.id ? null : files.assets[id].file);
    const { project: restored, missing } = fromSnapshot(snap, getFile, () => 'blob:x');
    expect(missing).toEqual(['a.mp4']);
    expect(restored.assets[video.id]).toBeUndefined();
    expect(restored.clips.some((c) => c.assetId === video.id)).toBe(false);
    expect(restored.clips).toHaveLength(project.clips.length - 1);
  });

  it('rechaza datos que no son un proyecto', () => {
    expect(isSnapshot({ foo: 1 })).toBe(false);
    expect(isSnapshot({ format: 'edithor-project', version: 99, project: {} })).toBe(false);
    expect(() => fromSnapshot({}, () => null, () => '')).toThrow();
  });

  it('detecta los medios pendientes de guardar', () => {
    const project = withFiles(sampleProject().project);
    const [first, ...rest] = Object.keys(project.assets);
    expect(unsavedAssetIds(project, new Set([first]))).toEqual(rest);
  });
});

function memoryRepo() {
  const media = new Map();
  let snapshot = null;
  return {
    media,
    snapshot: () => snapshot,
    saveSnapshot: vi.fn(async (s) => (snapshot = s)),
    saveMedia: vi.fn(async (id, blob) => media.set(id, blob)),
    mediaIds: async () => [...media.keys()],
    deleteMedia: async (id) => media.delete(id),
  };
}

describe('autoguardado', () => {
  it('agrupa cambios seguidos en un solo guardado tras la espera', async () => {
    vi.useFakeTimers();
    const store = createStore(withFiles(sampleProject().project));
    const repo = memoryRepo();
    const statuses = [];
    const autosave = createAutosave({ store, repo, delay: 500, onStatus: (s) => statuses.push(s.status) });
    autosave.start();
    store.set((p) => ({ ...p, settings: { ...p.settings, fps: 24 } }));
    store.set((p) => ({ ...p, settings: { ...p.settings, fps: 25 } }));
    expect(autosave.hasUnsavedChanges()).toBe(true);
    await vi.advanceTimersByTimeAsync(500);
    expect(repo.saveSnapshot).toHaveBeenCalledTimes(1);
    expect(repo.snapshot().project.settings.fps).toBe(25);
    expect(repo.media.size).toBe(3);
    expect(statuses.at(-1)).toBe('saved');
    expect(autosave.hasUnsavedChanges()).toBe(false);
    vi.useRealTimers();
  });

  it('guarda cada archivo una sola vez y elimina los que ya no se usan', async () => {
    const initial = withFiles(sampleProject().project);
    const store = createStore(initial);
    const repo = memoryRepo();
    repo.media.set('huerfano', new Blob(['x']));
    const autosave = createAutosave({ store, repo });
    autosave.start();
    store.set((p) => ({ ...p, clips: [] }));
    await autosave.flush();
    store.set((p) => ({ ...p, clips: initial.clips }));
    await autosave.flush();
    expect(repo.saveMedia).toHaveBeenCalledTimes(3);
    expect(repo.media.has('huerfano')).toBe(false);
  });

  it('informa del error y sigue pendiente para reintentar', async () => {
    const store = createStore(withFiles(sampleProject().project));
    const repo = memoryRepo();
    repo.saveMedia.mockRejectedValueOnce(new Error('QuotaExceededError'));
    const onStatus = vi.fn();
    const autosave = createAutosave({ store, repo, onStatus });
    autosave.start();
    store.set((p) => ({ ...p }));
    await autosave.flush();
    expect(onStatus).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'error' }));
    expect(autosave.hasUnsavedChanges()).toBe(true);
    await autosave.flush();
    expect(onStatus).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'saved' }));
  });
});

import { toSnapshot as snapshotOf, fromSnapshot as projectFrom } from '../src/persistence/snapshot.js';
import { detachAudio as detach } from '../src/core/timeline.js';
import { sampleProject as sample } from './fixtures.js';

describe('compatibilidad del formato guardado con audio separado y volumen extra', () => {
  it('conserva audioDetached y volúmenes > 100% al guardar y abrir', () => {
    const { project, videoClip } = sample();
    const { project: next, audioClipId } = detach(project, videoClip.id);
    const loud = { ...next, clips: next.clips.map((c) => (c.id === audioClipId ? { ...c, volume: 3.5 } : c)) };
    const snapshot = JSON.parse(JSON.stringify(snapshotOf(loud)));
    const restored = projectFrom(snapshot, () => new Blob(['x']), () => 'blob:x').project;
    expect(restored.clips.find((c) => c.id === videoClip.id).audioDetached).toBe(true);
    expect(restored.clips.find((c) => c.id === audioClipId).volume).toBe(3.5);
  });
});
