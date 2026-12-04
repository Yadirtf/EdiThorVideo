import { h } from '../dom.js';
import { rulerStep } from '../../core/time.js';

function label(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  const sec = Number.isInteger(s) ? String(s).padStart(2, '0') : s.toFixed(2).padStart(5, '0');
  return `${m}:${sec}`;
}

/** Dibuja las marcas de tiempo de la regla para la duración visible. */
export function renderRuler(rulerEl, seconds, pxPerSecond) {
  const step = rulerStep(pxPerSecond);
  const ticks = [];
  for (let t = 0; t <= seconds; t += step) {
    const time = Math.round(t * 1000) / 1000;
    ticks.push(h('span', { class: 'tl-tick', style: { left: `${time * pxPerSecond}px` } }, label(time)));
  }
  rulerEl.replaceChildren(...ticks);
}
