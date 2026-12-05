import { h } from '../dom.js';
import { formatTime } from '../../core/time.js';
import { getClip } from '../../core/timeline.js';
import { SECTIONS } from './schema.js';
import { FIELD_FACTORIES } from './fields.js';

const TYPE_TITLE = { video: 'Clip de video', image: 'Imagen', audio: 'Clip de audio', text: 'Texto' };
const collapsed = new Set(['color']);
const buildKey = (clip) => `${clip.id}:${Boolean(clip.audioDetached)}`;

/** Crea el manejador de cambios de un campo: la mayoría editan propiedades; algunos usan un comando propio. */
function inputHandler(clipId, config, commands) {
  if (config.command === 'speed') return (patch) => commands.setSpeed(clipId, patch.speed);
  if (config.command === 'detachAudio') return () => commands.detachAudio(clipId);
  return (patch, live) => commands.updateClip(clipId, patch, { live });
}

function buildSection(section, clip, commands) {
  const visible = section.fields.filter(([, config]) => config.visible?.(clip) ?? true);
  const fields = visible.map(([kind, config]) => FIELD_FACTORIES[kind](config, inputHandler(clip.id, config, commands)));
  const reset = section.resettable === false
    ? null
    : h('button', {
        type: 'button',
        class: 'section__reset',
        title: 'Restablecer sección',
        onClick: (e) => {
          e.preventDefault();
          commands.resetProps(clip.id, section.defaults);
        },
      }, 'Restablecer');
  const details = h(
    'details',
    { class: 'section', open: !collapsed.has(section.id) },
    h('summary', { class: 'section__title' }, section.title, reset),
    section.hint ? h('p', { class: 'section__hint' }, section.hint) : null,
    ...fields.map((f) => f.el),
  );
  details.addEventListener('toggle', () => (details.open ? collapsed.delete(section.id) : collapsed.add(section.id)));
  return { el: details, fields };
}

/** Panel de propiedades del clip seleccionado, generado a partir de SECTIONS. */
export function mountInspector(container, { state, commands }) {
  const body = h('div', { class: 'inspector__body' });
  container.append(h('h2', { class: 'panel__title' }, 'Propiedades'), body);
  let current = { id: null, fields: [], info: null };

  function build(clip) {
    commands.endEdit();
    const sections = SECTIONS.filter((s) => s.types.includes(clip.type)).map((s) => buildSection(s, clip, commands));
    const info = h('p', { class: 'inspector__info' });
    body.replaceChildren(h('h3', { class: 'inspector__type' }, TYPE_TITLE[clip.type]), info, ...sections.map((s) => s.el));
    current = { id: clip.id, key: buildKey(clip), fields: sections.flatMap((s) => s.fields), info };
  }

  function render() {
    const clip = getClip(state.project.get(), state.ui.get().selectedClipId);
    if (!clip) {
      current = { id: null, fields: [], info: null };
      body.replaceChildren(h('p', { class: 'panel__empty' }, 'Selecciona un clip en el timeline o haz clic sobre él en la vista previa para editar sus propiedades.'));
      return;
    }
    // Se reconstruye al cambiar de clip o cuando cambia qué campos son visibles.
    if (buildKey(clip) !== current.key) build(clip);
    const speed = clip.speed && clip.speed !== 1 ? ` · ${clip.speed}x` : '';
    current.info.textContent = `Inicio ${formatTime(clip.start)} · Duración ${formatTime(clip.duration)}${speed}`;
    current.fields.forEach((f) => f.sync(clip));
  }

  state.project.subscribe(render);
  state.ui.subscribe(render);
  render();
}
