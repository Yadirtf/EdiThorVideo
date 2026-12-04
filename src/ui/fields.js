import { h } from './dom.js';

/**
 * Controles del inspector. Cada campo devuelve { el, sync(clip) } para poder
 * actualizar valores sin recrear el DOM (y sin perder el foco al escribir).
 * `onInput(value, live)`: live=true mientras se arrastra/escribe, false al confirmar.
 */
function bindInput(input, read, onInput) {
  input.addEventListener('input', () => onInput(read(), true));
  input.addEventListener('change', () => onInput(read(), false));
}

const row = (label, ...control) => h('label', { class: 'field' }, h('span', { class: 'field__label' }, label), ...control);

export function rangeField({ label, key, min, max, step, format = (v) => v.toFixed(2) }, onInput) {
  const input = h('input', { type: 'range', min, max, step });
  const out = h('output', { class: 'field__value' });
  bindInput(input, () => Number(input.value), (v, live) => {
    out.textContent = format(v);
    onInput({ [key]: v }, live);
  });
  return {
    el: row(label, input, out),
    sync(clip) {
      if (document.activeElement !== input) input.value = clip[key];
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
      if (document.activeElement !== input) input.value = clip[key];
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
  return { el: row(label, input), sync: (clip) => document.activeElement !== input && (input.value = clip[key]) };
}

export function checkboxField({ label, key }, onInput) {
  const input = h('input', { type: 'checkbox' });
  input.addEventListener('change', () => onInput({ [key]: input.checked }, false));
  return { el: row(label, input), sync: (clip) => (input.checked = Boolean(clip[key])) };
}

/** Fondo del texto: color + interruptor de visibilidad (canal alfa 00 = sin fondo). */
export function backgroundField(onInput) {
  const toggle = h('input', { type: 'checkbox', title: 'Mostrar fondo' });
  const color = h('input', { type: 'color', class: 'input input--color' });
  const emit = (live) => onInput({ background: `${color.value}${toggle.checked ? '99' : '00'}` }, live);
  toggle.addEventListener('change', () => emit(false));
  bindInput(color, () => null, (_, live) => emit(live));
  return {
    el: row('Fondo', toggle, color),
    sync(clip) {
      toggle.checked = !clip.background.endsWith('00');
      color.value = clip.background.slice(0, 7);
    },
  };
}
