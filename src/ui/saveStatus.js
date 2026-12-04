import { h } from './dom.js';

const LABELS = {
  idle: 'Guardado en este navegador',
  pending: 'Cambios sin guardar…',
  saving: 'Guardando…',
  saved: 'Guardado',
  error: 'Error al guardar',
};

const timeOf = (date) => date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** Indicador del autoguardado local. */
export function createSaveStatus({ state }) {
  const text = h('span', {}, LABELS.idle);
  const el = h('div', { class: 'save-status is-idle', role: 'status', 'aria-live': 'polite' }, h('span', { class: 'save-status__dot' }), text);
  state.events.on('save-status', ({ status, at, error }) => {
    el.className = `save-status is-${status}`;
    text.textContent = status === 'saved' && at ? `${LABELS.saved} ${timeOf(at)}` : LABELS[status];
    el.title =
      status === 'error'
        ? `${error?.message ?? ''}\nGuarda una copia del proyecto para no perder cambios.`
        : 'El proyecto y sus medios se guardan automáticamente en este navegador.';
  });
  return el;
}
