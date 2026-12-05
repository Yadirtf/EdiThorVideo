import * as tl from '../core/timeline.js';
import { createMediaClip, createTextClip, clipEnd } from '../core/project.js';
import { clamp } from '../core/time.js';
import { importFiles } from '../media/importer.js';
import { TEXT_PRESETS } from '../core/textPresets.js';

/**
 * Capa de comandos: único punto por el que la UI modifica el proyecto.
 * Traduce intenciones del usuario a operaciones puras del timeline.
 */
export function createCommands({ project, ui, events, playback }) {
  const now = () => playback.getTime();
  const selected = () => tl.getClip(project.get(), ui.get().selectedClipId);
  const notify = (message, kind = 'info') => events.emit('toast', { message, kind });
  const select = (clipId) => ui.set((s) => ({ ...s, selectedClipId: clipId }));

  async function importMedia(files) {
    const { assets, errors } = await importFiles(files);
    for (const asset of assets) project.setEverywhere((p) => tl.addAsset(p, asset));
    errors.forEach((e) => notify(e, 'error'));
    return assets;
  }

  function addAssetToTimeline(assetId, { trackId, start } = {}) {
    const p = project.get();
    const asset = p.assets[assetId];
    if (!asset) return;
    const track = tl.getTrack(p, trackId);
    const target = tl.canPlace(track, asset.type) ? track : tl.defaultTrackFor(p, asset.type);
    if (!target) return notify('No hay una pista compatible', 'error');
    const clip = createMediaClip(asset, target.id, start ?? now());
    project.set((current) => tl.addClip(current, clip));
    select(clip.id);
  }

  /** Añade un texto en el cabezal, opcionalmente a partir de una plantilla. */
  function addText(presetId) {
    const preset = TEXT_PRESETS.find((p) => p.id === presetId);
    const draft = createTextClip(null, now(), preset?.props);
    // El texto aparece justo en el cabezal: si las pistas de texto están ocupadas ahí, se crea una nueva.
    project.set((p) => {
      const placed = tl.ensureFreeTrack(p, 'text', 'text', draft.start, draft.duration);
      return tl.addClip(placed.project, { ...draft, trackId: placed.track.id });
    });
    select(draft.id);
  }

  /** Divide el clip seleccionado en el cabezal; si no hay selección, todos los que estén bajo él. */
  function splitAtPlayhead() {
    const t = now();
    const current = selected();
    const targets = current ? [current] : tl.activeClipsAt(project.get(), t);
    const hits = targets.filter((c) => t > c.start && t < clipEnd(c));
    if (!hits.length) return notify('Coloca el cabezal sobre un clip para dividirlo');
    project.set((p) => hits.reduce((acc, c) => tl.splitClip(acc, c.id, t).project, p));
  }

  function deleteSelected() {
    const current = selected();
    if (!current) return;
    project.set((p) => tl.removeClip(p, current.id));
    select(null);
  }

  /** Comandos de gesto (arrastrar/recortar): un único punto de deshacer por gesto. */
  const gesture = {
    begin: () => project.beginGesture(),
    end: () => project.endGesture(),
    move: (clipId, start, trackId) => project.set((p) => tl.moveClip(p, clipId, start, trackId)),
    trim: (clipId, edge, time) => project.set((p) => tl.trimClip(p, clipId, edge, time)),
  };

  /** Edición de propiedades: `live` agrupa los cambios continuos (sliders, escritura) en un gesto. */
  function updateClip(clipId, patch, { live = false } = {}) {
    if (live) project.beginGesture();
    project.set((p) => tl.updateClip(p, clipId, patch));
    if (!live) project.endGesture();
  }

  /** Cambia la velocidad del clip ajustando su duración en el timeline. */
  const setSpeed = (clipId, speed) => project.set((p) => tl.setClipSpeed(p, clipId, speed));

  /** Restablece un grupo de propiedades (incluida la velocidad) en un único paso de deshacer. */
  function resetProps(clipId, defaults) {
    const { speed, ...patch } = defaults;
    project.beginGesture();
    project.set((p) => tl.updateClip(p, clipId, patch));
    if (speed != null) project.set((p) => tl.setClipSpeed(p, clipId, speed));
    project.endGesture();
  }

  /** Separa el audio de un clip de video en su propia pista y selecciona el nuevo clip de audio. */
  function detachAudio(clipId) {
    let audioClipId = null;
    project.set((p) => {
      const result = tl.detachAudio(p, clipId);
      audioClipId = result.audioClipId;
      return result.project;
    });
    if (audioClipId) {
      select(audioClipId);
      notify('Audio separado en su propia pista', 'success');
    }
  }

  /** Cierra una edición continua pendiente (p. ej. al cambiar de clip en el inspector). */
  const endEdit = () => project.endGesture();

  function updateSettings(patch) {
    project.set((p) => ({ ...p, settings: { ...p.settings, ...patch } }));
  }

  const toggleTrack = (trackId, key) =>
    project.set((p) => tl.updateTrack(p, trackId, { [key]: !tl.getTrack(p, trackId)[key] }));

  const addTrack = (kind) => project.set((p) => tl.addTrack(p, kind));

  const setZoom = (pxPerSecond) => ui.set((s) => ({ ...s, pxPerSecond: clamp(pxPerSecond, 5, 400) }));

  return {
    importMedia,
    addAssetToTimeline,
    addText,
    splitAtPlayhead,
    deleteSelected,
    select,
    gesture,
    updateClip,
    endEdit,
    setSpeed,
    resetProps,
    detachAudio,
    updateSettings,
    toggleTrack,
    addTrack,
    setZoom,
    notify,
    undo: () => project.undo(),
    redo: () => project.redo(),
    seek: (t) => playback.seek(t),
    togglePlay: () => playback.toggle(),
    nudge: (delta) => playback.seek(now() + delta),
  };
}
