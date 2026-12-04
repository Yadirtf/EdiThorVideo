import { createStore } from '../core/store.js';
import { createEmitter } from '../core/emitter.js';
import { createProject } from '../core/project.js';

export const DEFAULT_ZOOM = 60;

/**
 * Estado de la aplicación:
 * - project: datos editables con deshacer/rehacer.
 * - ui: selección, zoom y estado de reproducción (sin historial).
 * - events: eventos de alta frecuencia (tiempo del cabezal) fuera de los stores para no re-renderizar.
 */
export function createAppState() {
  return {
    project: createStore(createProject(), { historyLimit: 100 }),
    ui: createStore({ selectedClipId: null, pxPerSecond: DEFAULT_ZOOM, playing: false, exporting: false }),
    events: createEmitter(),
  };
}
