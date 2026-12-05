import { h } from '../dom.js';

/** Crea o actualiza el elemento DOM de un clip (reutilizable entre renders). */
export function renderClipElement(existing, clip, asset, { pxPerSecond, selected }) {
  const el = existing ?? createClipElement(clip, asset);
  el.style.transform = `translateX(${clip.start * pxPerSecond}px)`;
  el.style.width = `${Math.max(2, clip.duration * pxPerSecond)}px`;
  el.classList.toggle('is-selected', selected);
  const name = clip.type === 'text' ? clip.text.split('\n')[0] || 'Texto' : asset?.name ?? '';
  const speed = clip.speed && clip.speed !== 1 ? ` · ${clip.speed}x` : '';
  const muted = clip.audioDetached ? ' · sin audio' : '';
  el.querySelector('.clip__label').textContent = `${name}${speed}${muted}`;
  return el;
}

function createClipElement(clip, asset) {
  const style = asset?.thumbnail && clip.type !== 'audio' ? { backgroundImage: `url(${asset.thumbnail})` } : {};
  return h(
    'div',
    { class: `clip clip--${clip.type}`, dataset: { clipId: clip.id }, style },
    h('div', { class: 'clip__handle clip__handle--start', dataset: { edge: 'start' } }),
    h('span', { class: 'clip__label' }),
    h('div', { class: 'clip__handle clip__handle--end', dataset: { edge: 'end' } }),
  );
}
