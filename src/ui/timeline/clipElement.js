import { h } from '../dom.js';

/** Crea o actualiza el elemento DOM de un clip (reutilizable entre renders). */
export function renderClipElement(existing, clip, asset, { pxPerSecond, selected }) {
  const el = existing ?? createClipElement(clip, asset);
  el.style.transform = `translateX(${clip.start * pxPerSecond}px)`;
  el.style.width = `${Math.max(2, clip.duration * pxPerSecond)}px`;
  el.classList.toggle('is-selected', selected);
  el.querySelector('.clip__label').textContent = clip.type === 'text' ? clip.text.split('\n')[0] || 'Texto' : asset?.name ?? '';
  return el;
}

function createClipElement(clip, asset) {
  const style = asset?.thumbnail ? { backgroundImage: `url(${asset.thumbnail})` } : {};
  return h(
    'div',
    { class: `clip clip--${clip.type}`, dataset: { clipId: clip.id }, style },
    h('div', { class: 'clip__handle clip__handle--start', dataset: { edge: 'start' } }),
    h('span', { class: 'clip__label' }),
    h('div', { class: 'clip__handle clip__handle--end', dataset: { edge: 'end' } }),
  );
}
