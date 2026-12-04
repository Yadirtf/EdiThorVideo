import { h } from './dom.js';

/** Notificaciones breves en pantalla. */
export function mountToasts(container, { state }) {
  state.events.on('toast', ({ message, kind = 'info' }) => {
    const toast = h('div', { class: `toast toast--${kind}`, role: 'status' }, message);
    container.append(toast);
    setTimeout(() => toast.classList.add('is-leaving'), 3500);
    setTimeout(() => toast.remove(), 4000);
  });
}
