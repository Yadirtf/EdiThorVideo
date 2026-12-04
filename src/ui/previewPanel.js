import { h } from './dom.js';
import { iconButton, icons } from './icons.js';
import { formatTime } from '../core/time.js';
import { projectDuration } from '../core/timeline.js';

/** Vista previa (canvas del motor de reproducción) y controles de transporte. */
export function mountPreviewPanel(container, { state, commands, canvas }) {
  canvas.classList.add('preview__canvas');
  const playBtn = iconButton('play', 'Reproducir / pausar (Espacio)', () => commands.togglePlay(), 'icon-btn--lg');
  const clock = h('span', { class: 'clock' }, '00:00.00');
  const total = h('span', { class: 'clock clock--muted' }, '/ 00:00.00');

  container.append(
    h('div', { class: 'preview__stage' }, canvas),
    h(
      'div',
      { class: 'transport' },
      iconButton('start', 'Ir al inicio (Inicio)', () => commands.seek(0)),
      playBtn,
      iconButton('end', 'Ir al final (Fin)', () => commands.seek(projectDuration(state.project.get()))),
      h('div', { class: 'transport__time' }, clock, total),
    ),
  );

  state.events.on('time', (t) => {
    clock.textContent = formatTime(t);
  });
  state.project.subscribe((p) => {
    total.textContent = `/ ${formatTime(projectDuration(p))}`;
  });
  state.ui.subscribe(({ playing }) => {
    playBtn.innerHTML = playing ? icons.pause : icons.play;
  });
}
