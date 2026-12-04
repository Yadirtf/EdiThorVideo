import { getClip, edgeTimes } from '../../core/timeline.js';
import { clipEnd } from '../../core/project.js';
import { snapTime } from '../../core/time.js';
import { SNAP_PX, timeAtPointer } from './geometry.js';
import { ASSET_DRAG_TYPE } from '../mediaPanel.js';

const DRAG_THRESHOLD_PX = 3;

/** Sigue el puntero en toda la ventana hasta soltar. */
function trackPointer(onMove, onUp) {
  const move = (e) => onMove(e);
  const up = (e) => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    onUp(e);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
}

/** Conecta arrastrar/recortar clips, barrido del cabezal, zoom con rueda y soltar medios. */
export function attachTimelineInteractions(scrollEl, { state, commands, playback }) {
  const pps = () => state.ui.get().pxPerSecond;
  const refLane = () => scrollEl.querySelector('.tl-ruler');

  function snapCandidates(ignoreId) {
    return [...edgeTimes(state.project.get(), ignoreId), playback.getTime(), 0];
  }

  function startClipDrag(event, clipEl) {
    const id = clipEl.dataset.clipId;
    const edge = event.target.dataset.edge;
    const clip = getClip(state.project.get(), id);
    commands.select(id);
    if (!clip) return;
    const candidates = snapCandidates(id);
    const threshold = SNAP_PX / pps();
    const startX = event.clientX;
    let started = false;

    trackPointer(
      (e) => {
        const dx = e.clientX - startX;
        if (!started && Math.abs(dx) < DRAG_THRESHOLD_PX) return;
        if (!started) commands.gesture.begin();
        started = true;
        const dt = dx / pps();
        if (edge) {
          const base = edge === 'start' ? clip.start : clipEnd(clip);
          commands.gesture.trim(id, edge, snapTime(base + dt, candidates, threshold));
          return;
        }
        let start = clip.start + dt;
        const snappedStart = snapTime(start, candidates, threshold);
        start = snappedStart !== start ? snappedStart : snapTime(start + clip.duration, candidates, threshold) - clip.duration;
        const lane = document.elementFromPoint(e.clientX, e.clientY)?.closest('.tl-lane');
        commands.gesture.move(id, start, lane?.dataset.trackId);
      },
      () => started && commands.gesture.end(),
    );
  }

  function startScrub(event) {
    const seekTo = (e) => commands.seek(timeAtPointer(e, refLane(), pps()));
    seekTo(event);
    trackPointer(seekTo, () => {});
  }

  scrollEl.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    // Quita el foco de cualquier control (select, slider…) para que los atajos vuelvan a funcionar.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    const clipEl = event.target.closest('.clip');
    if (clipEl) {
      event.preventDefault();
      startClipDrag(event, clipEl);
    } else if (event.target.closest('.tl-ruler, .tl-lane')) {
      if (event.target.closest('.tl-lane')) commands.select(null);
      startScrub(event);
    }
  });

  scrollEl.addEventListener(
    'wheel',
    (event) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const anchor = timeAtPointer(event, refLane(), pps());
      const offsetPx = event.clientX - refLane().getBoundingClientRect().left - scrollEl.scrollLeft;
      commands.setZoom(pps() * (event.deltaY < 0 ? 1.15 : 1 / 1.15));
      // El timeline se re-renderiza en el siguiente fotograma; ajustamos el scroll después.
      requestAnimationFrame(() => requestAnimationFrame(() => (scrollEl.scrollLeft = anchor * pps() - offsetPx)));
    },
    { passive: false },
  );

  scrollEl.addEventListener('dragover', (event) => {
    const types = event.dataTransfer.types;
    if (types.includes(ASSET_DRAG_TYPE) || types.includes('Files')) event.preventDefault();
  });

  scrollEl.addEventListener('drop', async (event) => {
    event.preventDefault();
    const lane = event.target.closest('.tl-lane');
    const start = timeAtPointer(event, refLane(), pps());
    const assetId = event.dataTransfer.getData(ASSET_DRAG_TYPE);
    if (assetId) return commands.addAssetToTimeline(assetId, { trackId: lane?.dataset.trackId, start });
    const assets = await commands.importMedia([...event.dataTransfer.files]);
    assets.forEach((asset) => commands.addAssetToTimeline(asset.id, { trackId: lane?.dataset.trackId, start }));
  });
}
