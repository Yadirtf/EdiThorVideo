import { h } from '../dom.js';

/**
 * Controles del inspector. Cada fábrica recibe (config, onInput) y devuelve { el, sync(clip) }:
 * `sync` actualiza valores sin recrear el DOM (y sin perder el foco al escribir).
 * `onInput(patch, live)`: live=true mientras se arrastra/escribe, false al confirmar.
 */
function bindInput(input, read, onInput) {
  input.addEventListener('input', () => onInput(read(), true));
  input.addEventListener('change', () => onInput(read(), false));
}

const row = (label, ...control) => h('label', { class: 'field' }, h('span', { class: 'field__label' }, label), ...control);
const keepFocus = (input, apply) => document.activeElement !== input && apply();

/** Deslizador con valor. Doble clic restaura `reset`. */
export function rangeField({ label, key, min, max, step, reset, format = (v) => v.toFixed(2) }, onInput) {
  const input = h('input', { type: 'range', min, max, step, title: reset != null ? 'Doble clic para restablecer' : null });
  const out = h('output', { class: 'field__value' });
  bindInput(input, () => Number(input.value), (v, live) => {
    out.textContent = format(v);
    onInput({ [key]: v }, live);
  });
  if (reset != null) input.addEventListener('dblclick', () => onInput({ [key]: reset }, false));
  return {
    el: row(label, input, out),
    sync(clip) {
      // Un deslizador no tiene cursor de texto: siempre se sincroniza (p. ej. tras deshacer).
      input.value = clip[key];
      out.textContent = format(clip[key]);
    },
  };
}

export function numberField({ label, key, min, max, step = 1 }, onInput) {
  const input = h('input', { type: 'number', class: 'input', min, max, step });
  let last = min;
  input.addEventListener('input', () => {
    const v = Number(input.value);
    if (input.value !== '' && v >= min && v <= max) onInput({ [key]: v }, true);
  });
  // Al confirmar siempre se cierra la edición (valor fuera de rango => se limita o se restaura).
  input.addEventListener('change', () => {
    const v = input.value === '' ? last : Math.min(max, Math.max(min, Number(input.value)));
    input.value = v;
    onInput({ [key]: v }, false);
  });
  return {
    el: row(label, input),
    sync(clip) {
      last = clip[key];
      keepFocus(input, () => (input.value = clip[key]));
    },
  };
}

export function colorField({ label, key }, onInput) {
  const input = h('input', { type: 'color', class: 'input input--color' });
  bindInput(input, () => input.value, (v, live) => onInput({ [key]: v }, live));
  return { el: row(label, input), sync: (clip) => (input.value = clip[key].slice(0, 7)) };
}

export function textAreaField({ label, key }, onInput) {
  const input = h('textarea', { class: 'input input--area', rows: 3 });
  bindInput(input, () => input.value, (v, live) => onInput({ [key]: v }, live));
  return { el: row(label, input), sync: (clip) => keepFocus(input, () => (input.value = clip[key])) };
}

export function selectField({ label, key, options }, onInput) {
  const input = h(
    'select',
    { class: 'select' },
    options.map((o) => h('option', { value: String(o.value) }, o.label)),
  );
  input.addEventListener('change', () => {
    const option = options.find((o) => String(o.value) === input.value);
    onInput({ [key]: option.value }, false);
  });
  return { el: row(label, input), sync: (clip) => (input.value = String(clip[key])) };
}

/** Botones de opción excluyente (p. ej. alineación o modo de encaje). */
export function segmentedField({ label, key, options }, onInput) {
  const buttons = options.map((o) =>
    h('button', { type: 'button', class: 'segment', title: o.title ?? o.label, onClick: () => onInput({ [key]: o.value }, false) }, o.label),
  );
  return {
    el: row(label, h('div', { class: 'segmented' }, buttons)),
    sync: (clip) => buttons.forEach((b, i) => b.classList.toggle('is-active', clip[key] === options[i].value)),
  };
}

/** Interruptores booleanos en una fila (negrita, cursiva, voltear…). */
export function togglesField({ label, toggles }, onInput) {
  const buttons = toggles.map((t) =>
    h('button', { type: 'button', class: 'segment', title: t.title, dataset: { key: t.key } }, t.label),
  );
  let current = {};
  buttons.forEach((b, i) => b.addEventListener('click', () => onInput({ [toggles[i].key]: !current[toggles[i].key] }, false)));
  return {
    el: row(label, h('div', { class: 'segmented' }, buttons)),
    sync(clip) {
      current = clip;
      buttons.forEach((b, i) => b.classList.toggle('is-active', Boolean(clip[toggles[i].key])));
    },
  };
}

/** Acciones rápidas que aplican un parche fijo (p. ej. "Centrar"). */
export function actionsField({ label, actions }, onInput) {
  return {
    el: row(label, h('div', { class: 'segmented' }, actions.map((a) => h('button', { type: 'button', class: 'segment', onClick: () => onInput(a.patch, false) }, a.label)))),
    sync: () => {},
  };
}

/** Fondo del texto: interruptor de visibilidad + color (canal alfa 00 = sin fondo). */
export function backgroundField({ label = 'Fondo' }, onInput) {
  const toggle = h('input', { type: 'checkbox', title: 'Mostrar fondo' });
  const color = h('input', { type: 'color', class: 'input input--color' });
  const emit = (live) => onInput({ background: `${color.value}${toggle.checked ? 'cc' : '00'}` }, live);
  toggle.addEventListener('change', () => emit(false));
  bindInput(color, () => null, (_, live) => emit(live));
  return {
    el: row(label, h('div', { class: 'field__inline' }, toggle, color)),
    sync(clip) {
      toggle.checked = !clip.background.endsWith('00');
      color.value = clip.background.slice(0, 7);
    },
  };
}

/** Botón que ejecuta un comando sobre el clip (p. ej. separar audio). */
export function buttonField({ label, text }, onInput) {
  return {
    el: row(label, h('button', { type: 'button', class: 'btn btn--block', onClick: () => onInput(null, false) }, text)),
    sync: () => {},
  };
}

/** Texto informativo. */
export function noteField({ label, text }) {
  return { el: row(label, h('span', { class: 'field__note' }, text)), sync: () => {} };
}

export const FIELD_FACTORIES = {
  range: rangeField,
  number: numberField,
  color: colorField,
  textarea: textAreaField,
  select: selectField,
  segmented: segmentedField,
  toggles: togglesField,
  actions: actionsField,
  background: backgroundField,
  button: buttonField,
  note: noteField,
};
