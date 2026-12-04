import { h } from './dom.js';
import { formatTime } from '../core/time.js';
import { getClip } from '../core/timeline.js';
import { rangeField, numberField, colorField, textAreaField, checkboxField, backgroundField } from './fields.js';

const percent = (v) => `${Math.round(v * 100)}%`;
const POSITION = { min: -0.5, max: 0.5, step: 0.01, format: percent };

const VISUAL = [
  ['range', { label: 'Opacidad', key: 'opacity', min: 0, max: 1, step: 0.01, format: percent }],
  ['range', { label: 'Escala', key: 'scale', min: 0.1, max: 3, step: 0.01, format: percent }],
  ['range', { label: 'Posición X', key: 'x', ...POSITION }],
  ['range', { label: 'Posición Y', key: 'y', ...POSITION }],
];
const VOLUME = ['range', { label: 'Volumen', key: 'volume', min: 0, max: 1, step: 0.01, format: percent }];

/** Qué campos muestra el inspector según el tipo de clip. */
const SCHEMA = {
  video: [VOLUME, ...VISUAL],
  image: VISUAL,
  audio: [VOLUME],
  text: [
    ['textarea', { label: 'Texto', key: 'text' }],
    ['number', { label: 'Tamaño', key: 'fontSize', min: 8, max: 400 }],
    ['color', { label: 'Color', key: 'color' }],
    ['background', {}],
    ['checkbox', { label: 'Negrita', key: 'bold' }],
    ...VISUAL,
  ],
};

const FACTORIES = {
  range: rangeField,
  number: numberField,
  color: colorField,
  textarea: textAreaField,
  checkbox: checkboxField,
  background: (_, onInput) => backgroundField(onInput),
};

const TYPE_TITLE = { video: 'Clip de video', image: 'Imagen', audio: 'Clip de audio', text: 'Texto' };

/** Panel de propiedades del clip seleccionado. */
export function mountInspector(container, { state, commands }) {
  const body = h('div', { class: 'inspector__body' });
  container.append(h('h2', { class: 'panel__title' }, 'Propiedades'), body);
  let current = { id: null, fields: [], info: null };

  function build(clip) {
    commands.endEdit();
    const onInput = (patch, live) => commands.updateClip(clip.id, patch, { live });
    const fields = SCHEMA[clip.type].map(([kind, config]) => FACTORIES[kind](config, onInput));
    const info = h('p', { class: 'inspector__info' });
    body.replaceChildren(h('h3', { class: 'inspector__type' }, TYPE_TITLE[clip.type]), info, ...fields.map((f) => f.el));
    current = { id: clip.id, fields, info };
  }

  function render() {
    const clip = getClip(state.project.get(), state.ui.get().selectedClipId);
    if (!clip) {
      current = { id: null, fields: [], info: null };
      body.replaceChildren(h('p', { class: 'panel__empty' }, 'Selecciona un clip en el timeline para editar sus propiedades.'));
      return;
    }
    if (clip.id !== current.id) build(clip);
    current.info.textContent = `Inicio ${formatTime(clip.start)} · Duración ${formatTime(clip.duration)}`;
    current.fields.forEach((f) => f.sync(clip));
  }

  state.project.subscribe(render);
  state.ui.subscribe(render);
  render();
}
