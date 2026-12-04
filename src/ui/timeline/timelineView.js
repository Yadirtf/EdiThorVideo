import { h, rafThrottle } from '../dom.js';
import { iconButton } from '../icons.js';
import { projectDuration } from '../../core/timeline.js';
import { HEAD_WIDTH, TAIL_SECONDS } from './geometry.js';
import { renderRuler } from './ruler.js';
import { renderClipElement } from './clipElement.js';
import { trackHeader } from './trackHeader.js';
import { attachTimelineInteractions } from './interactions.js';

/** Timeline: pistas, clips, regla, cabezal y controles de zoom. */
export function mountTimeline(container, { state, commands, playback }) {
  const ruler = h('div', { class: 'tl-ruler' });
  const rows = h('div', { class: 'tl-rows' });
  const playhead = h('div', { class: 'tl-playhead' });
  const content = h('div', { class: 'tl-content' }, h('div', { class: 'tl-row tl-row--ruler' }, h('div', { class: 'tl-corner' }), ruler), rows, playhead);
  const scroll = h('div', { class: 'tl-scroll' }, content);
  const zoomLabel = h('span', { class: 'tl-zoom' });

  container.append(
    h(
      'div',
      { class: 'tl-toolbar' },
      h('span', { class: 'panel__title' }, 'Timeline'),
      h('div', { class: 'toolbar__spacer' }),
      h('button', { class: 'btn btn--ghost', type: 'button', onClick: () => commands.addTrack('video') }, '+ Pista video'),
      h('button', { class: 'btn btn--ghost', type: 'button', onClick: () => commands.addTrack('text') }, '+ Pista texto'),
      h('button', { class: 'btn btn--ghost', type: 'button', onClick: () => commands.addTrack('audio') }, '+ Pista audio'),
      iconButton('zoomOut', 'Alejar (-)', () => commands.setZoom(state.ui.get().pxPerSecond / 1.4)),
      zoomLabel,
      iconButton('zoomIn', 'Acercar (+)', () => commands.setZoom(state.ui.get().pxPerSecond * 1.4)),
    ),
    scroll,
  );

  const clipEls = new Map();
  let lastTracks = null;
  let lanes = new Map();

  function buildRows(project) {
    lanes = new Map();
    rows.replaceChildren(
      ...project.tracks.map((track) => {
        const lane = h('div', { class: `tl-lane tl-lane--${track.kind}`, dataset: { trackId: track.id } });
        lanes.set(track.id, lane);
        return h('div', { class: 'tl-row' }, trackHeader(track, commands), lane);
      }),
    );
    lastTracks = project.tracks;
  }

  function render() {
    const project = state.project.get();
    const { pxPerSecond, selectedClipId } = state.ui.get();
    if (project.tracks !== lastTracks) buildRows(project);

    const seconds = projectDuration(project) + TAIL_SECONDS;
    content.style.width = `${HEAD_WIDTH + seconds * pxPerSecond}px`;
    renderRuler(ruler, seconds, pxPerSecond);
    zoomLabel.textContent = `${Math.round(pxPerSecond)} px/s`;

    const alive = new Set();
    for (const clip of project.clips) {
      alive.add(clip.id);
      const el = renderClipElement(clipEls.get(clip.id), clip, project.assets[clip.assetId], {
        pxPerSecond,
        selected: clip.id === selectedClipId,
      });
      clipEls.set(clip.id, el);
      const lane = lanes.get(clip.trackId);
      if (el.parentElement !== lane) lane.append(el);
    }
    for (const [id, el] of clipEls) {
      if (!alive.has(id)) {
        el.remove();
        clipEls.delete(id);
      }
    }
    movePlayhead(playback.getTime());
  }

  function movePlayhead(time) {
    const x = time * state.ui.get().pxPerSecond;
    playhead.style.transform = `translateX(${HEAD_WIDTH + x}px)`;
    if (state.ui.get().playing) followPlayhead(x);
  }

  function followPlayhead(x) {
    const visible = scroll.clientWidth - HEAD_WIDTH;
    if (x > scroll.scrollLeft + visible - 40 || x < scroll.scrollLeft) scroll.scrollLeft = Math.max(0, x - 40);
  }

  const scheduleRender = rafThrottle(render);
  state.project.subscribe(scheduleRender);
  state.ui.subscribe(scheduleRender);
  state.events.on('time', movePlayhead);
  attachTimelineInteractions(scroll, { state, commands, playback });
  render();
}
