import { h } from './dom.js';
import { iconButton, icons } from './icons.js';
import { createProjectMenu } from './projectMenu.js';
import { createSaveStatus } from './saveStatus.js';

function labeledButton(icon, label, title, onClick) {
  const button = h('button', { type: 'button', class: 'btn btn--ghost btn--labeled', title, onClick });
  button.innerHTML = `${icons[icon]}<span>${label}</span>`;
  return button;
}

const RESOLUTIONS = [
  { label: '1080p 16:9', width: 1920, height: 1080 },
  { label: '720p 16:9', width: 1280, height: 720 },
  { label: 'Vertical 9:16', width: 1080, height: 1920 },
  { label: 'Cuadrado 1:1', width: 1080, height: 1080 },
];
const FPS = [24, 25, 30, 60];

function select(options, current, onChange, label) {
  return h(
    'select',
    { class: 'select', title: label, 'aria-label': label, onChange: (e) => onChange(e.target.value) },
    options.map((o) => h('option', { value: o.value, selected: o.value === current }, o.label)),
  );
}

/** Barra superior: proyecto, historial, edición, estado de guardado, ajustes y exportación. */
export function mountToolbar(container, { state, commands, session, drive, onExport }) {
  const undo = iconButton('undo', 'Deshacer (Ctrl+Z)', commands.undo);
  const redo = iconButton('redo', 'Rehacer (Ctrl+Shift+Z)', commands.redo);
  const del = iconButton('trash', 'Eliminar clip (Supr)', commands.deleteSelected);
  const settingsSlot = h('div', { class: 'toolbar__group' });
  const exportBtn = h('button', { class: 'btn btn--primary', type: 'button', onClick: onExport }, 'Exportar');

  container.append(
    h('div', { class: 'brand' }, h('span', { class: 'brand__mark' }, '▶'), 'EdiThor', h('b', {}, 'Video')),
    createProjectMenu({ state, session, drive }),
    h('div', { class: 'toolbar__group' }, undo, redo),
    h(
      'div',
      { class: 'toolbar__group' },
      iconButton('split', 'Dividir en el cabezal (S)', commands.splitAtPlayhead),
      del,
      labeledButton('text', 'Texto', 'Añadir texto en el cabezal (T)', () => commands.addText()),
    ),
    h('div', { class: 'toolbar__spacer' }),
    createSaveStatus({ state }),
    settingsSlot,
    exportBtn,
  );

  function renderSettings({ width, height, fps }) {
    const resOptions = RESOLUTIONS.map((r) => ({ value: `${r.width}x${r.height}`, label: r.label }));
    const fpsOptions = FPS.map((f) => ({ value: String(f), label: `${f} fps` }));
    settingsSlot.replaceChildren(
      select(resOptions, `${width}x${height}`, (v) => {
        const [w, hgt] = v.split('x').map(Number);
        commands.updateSettings({ width: w, height: hgt });
      }, 'Resolución'),
      select(fpsOptions, String(fps), (v) => commands.updateSettings({ fps: Number(v) }), 'Fotogramas por segundo'),
    );
  }

  let lastSettings = null;
  const update = () => {
    const { project, ui } = state;
    undo.disabled = !project.canUndo();
    redo.disabled = !project.canRedo();
    del.disabled = !ui.get().selectedClipId;
    exportBtn.disabled = ui.get().exporting || project.get().clips.length === 0;
    const settings = project.get().settings;
    if (settings !== lastSettings) renderSettings(settings);
    lastSettings = settings;
  };
  state.project.subscribe(update);
  state.ui.subscribe(update);
  update();
}
