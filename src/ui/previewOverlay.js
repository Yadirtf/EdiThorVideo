import { h, rafThrottle } from './dom.js';
import { getClip, getTrack } from '../core/timeline.js';
import { clipEnd } from '../core/project.js';
import { boxForClip, hitTest } from '../engine/hitTest.js';
import { movePosition, scaleFromHandle, rotationFromHandle } from './transformMath.js';

const CORNERS = ['nw', 'ne', 'sw', 'se'];

/**
 * Capa sobre la vista previa para manipular directamente los elementos:
 * clic para seleccionar, arrastrar para mover, esquinas para escalar, asa superior para rotar.
 */
export function mountPreviewOverlay(stage, canvas, { state, commands, playback }) {
  const measureCtx = document.createElement('canvas').getContext('2d');
  const box = h(
    'div',
    { class: 'sel-box', hidden: true },
    ...CORNERS.map((c) => h('div', { class: `sel-handle sel-handle--${c}`, dataset: { handle: 'scale' } })),
    h('div', { class: 'sel-rotate', dataset: { handle: 'rotate' }, title: 'Rotar (Shift: pasos de 15°)' }),
  );
  const guideV = h('div', { class: 'guide guide--v', hidden: true });
  const guideH = h('div', { class: 'guide guide--h', hidden: true });
  const overlay = h('div', { class: 'preview__overlay' }, guideV, guideH, box);
  stage.append(overlay);

  const project = () => state.project.get();
  /** Factor px de pantalla → px del lienzo y posición del lienzo en la página. */
  const metrics = () => {
    const rect = canvas.getBoundingClientRect();
    return { rect, ratio: project().settings.width / rect.width };
  };
  const toCanvas = (e) => {
    const { rect, ratio } = metrics();
    return { x: (e.clientX - rect.left) * ratio, y: (e.clientY - rect.top) * ratio };
  };

  function selectedVisibleClip() {
    const p = project();
    const clip = getClip(p, state.ui.get().selectedClipId);
    const t = playback.getTime();
    if (!clip || getTrack(p, clip.trackId)?.hidden || t < clip.start || t >= clipEnd(clip)) return null;
    return clip;
  }

  function render() {
    const { rect } = metrics();
    const stageRect = stage.getBoundingClientRect();
    Object.assign(overlay.style, {
      left: `${rect.left - stageRect.left}px`,
      top: `${rect.top - stageRect.top}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
    });
    const clip = selectedVisibleClip();
    const b = clip && boxForClip(measureCtx, project(), clip);
    box.hidden = !b;
    if (!b) return;
    const s = rect.width / project().settings.width;
    Object.assign(box.style, {
      left: `${(b.cx - b.width / 2) * s}px`,
      top: `${(b.cy - b.height / 2) * s}px`,
      width: `${b.width * s}px`,
      height: `${b.height * s}px`,
      transform: `rotate(${b.rotation}deg)`,
    });
  }

  function showGuides(guides = {}) {
    guideV.hidden = !guides.vertical;
    guideH.hidden = !guides.horizontal;
  }

  function drag(event, clip, mode) {
    const start = toCanvas(event);
    const initial = { x: clip.x ?? 0, y: clip.y ?? 0, scale: clip.scale ?? 1, rotation: clip.rotation ?? 0 };
    const b = boxForClip(measureCtx, project(), clip);
    const center = { x: b.cx, y: b.cy };
    const { width, height } = project().settings;
    let moved = false;

    const onMove = (e) => {
      const point = toCanvas(e);
      moved = true;
      if (mode === 'move') {
        const { x, y, guides } = movePosition(initial, { x: point.x - start.x, y: point.y - start.y }, { width, height });
        showGuides(guides);
        commands.updateClip(clip.id, { x, y }, { live: true });
      } else if (mode === 'scale') {
        commands.updateClip(clip.id, { scale: scaleFromHandle(initial.scale, center, start, point) }, { live: true });
      } else {
        commands.updateClip(clip.id, { rotation: rotationFromHandle(initial.rotation, center, start, point, e.shiftKey) }, { live: true });
      }
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      showGuides();
      if (moved) commands.endEdit();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }

  overlay.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    overlay.setPointerCapture(event.pointerId);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const handle = event.target.dataset.handle;
    const selected = selectedVisibleClip();
    if (handle && selected) return drag(event, selected, handle);
    const hit = hitTest(measureCtx, project(), playback.getTime(), toCanvas(event));
    commands.select(hit?.id ?? null);
    if (hit) drag(event, hit, 'move');
  });

  overlay.addEventListener('dblclick', (event) => {
    const hit = hitTest(measureCtx, project(), playback.getTime(), toCanvas(event));
    if (hit?.type === 'text') document.querySelector('.panel--inspector textarea')?.focus();
  });

  const schedule = rafThrottle(render);
  state.project.subscribe(schedule);
  state.ui.subscribe(schedule);
  state.events.on('time', schedule);
  new ResizeObserver(schedule).observe(stage);
  schedule();
}
