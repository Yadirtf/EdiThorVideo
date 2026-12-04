import { h } from './dom.js';
import { icons } from './icons.js';
import { formatTime } from '../core/time.js';
import { TEXT_PRESETS } from '../core/textPresets.js';

export const ASSET_DRAG_TYPE = 'application/x-edithor-asset';
const TYPE_LABEL = { video: 'Video', audio: 'Audio', image: 'Imagen' };

function assetCard(asset, commands) {
  const preview = asset.thumbnail
    ? h('img', { src: asset.thumbnail, alt: '', draggable: false })
    : h('span', { class: 'asset__icon' }, '♪');
  return h(
    'li',
    {
      class: `asset asset--${asset.type}`,
      draggable: true,
      title: `${asset.name}\nDoble clic: añadir en el cabezal`,
      onDragstart: (e) => {
        e.dataTransfer.setData(ASSET_DRAG_TYPE, asset.id);
        e.dataTransfer.effectAllowed = 'copy';
      },
      onDblclick: () => commands.addAssetToTimeline(asset.id),
    },
    h('div', { class: 'asset__thumb' }, preview),
    h(
      'div',
      { class: 'asset__meta' },
      h('span', { class: 'asset__name' }, asset.name),
      h('span', { class: 'asset__info' }, `${TYPE_LABEL[asset.type]}${asset.duration ? ` · ${formatTime(asset.duration)}` : ''}`),
    ),
  );
}

/** Panel de medios: importación (botón o arrastrar archivos) y biblioteca. */
export function mountMediaPanel(container, { state, commands }) {
  const input = h('input', {
    type: 'file',
    multiple: true,
    accept: 'video/*,audio/*,image/*',
    hidden: true,
    onChange: async (e) => {
      await commands.importMedia([...e.target.files]);
      e.target.value = '';
    },
  });
  const importBtn = h('button', { class: 'btn btn--block', type: 'button', onClick: () => input.click() });
  importBtn.innerHTML = `${icons.upload}<span>Importar medios</span>`;
  const list = h('ul', { class: 'asset-list' });
  const empty = h('p', { class: 'panel__empty' }, 'Arrastra aquí videos, audios o imágenes.');

  const textPresets = h(
    'div',
    { class: 'preset-grid' },
    TEXT_PRESETS.map((preset) =>
      h('button', { type: 'button', class: `preset preset--${preset.id}`, title: `Añadir "${preset.label}" en el cabezal`, onClick: () => commands.addText(preset.id) }, preset.label),
    ),
  );

  container.append(
    h('h2', { class: 'panel__title' }, 'Medios'),
    importBtn,
    input,
    empty,
    list,
    h('h2', { class: 'panel__title panel__title--spaced' }, 'Texto'),
    h('p', { class: 'panel__hint' }, 'Se añade en la posición del cabezal (atajo: T).'),
    textPresets,
  );

  container.addEventListener('dragover', (e) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    container.classList.add('is-dropping');
  });
  container.addEventListener('dragleave', () => container.classList.remove('is-dropping'));
  container.addEventListener('drop', (e) => {
    container.classList.remove('is-dropping');
    if (!e.dataTransfer.files.length) return;
    e.preventDefault();
    commands.importMedia([...e.dataTransfer.files]);
  });

  let lastAssets = null;
  state.project.subscribe(({ assets }) => {
    if (assets === lastAssets) return;
    lastAssets = assets;
    const items = Object.values(assets);
    empty.hidden = items.length > 0;
    list.replaceChildren(...items.map((a) => assetCard(a, commands)));
  });
}
