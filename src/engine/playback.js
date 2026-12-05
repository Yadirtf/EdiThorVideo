import { clamp } from '../core/time.js';
import { projectDuration, getTrack } from '../core/timeline.js';
import { clipEnd, clipSpeed, sourceTimeAt } from '../core/project.js';
import { renderFrame } from './renderer.js';
import { fadeFactor } from './effects.js';
import { createElementPool } from './elementPool.js';
import { createAudioGraph } from './audioGraph.js';
import { clipVolume } from './effects.js';

const DRIFT_TOLERANCE = 0.25;
const SEEK_TOLERANCE = 0.05;
const PRELOAD_AHEAD = 1.5;

/** Último instante con imagen: los clips son [inicio, fin), así que el fin exacto sería negro. */
function lastFrameTime(project) {
  const end = projectDuration(project);
  return end > 0 ? Math.max(0, end - 1 / project.settings.fps) : 0;
}

/**
 * Motor de reproducción: reloj maestro + sincronización de elementos multimedia + render al canvas.
 * `getProject()` devuelve el proyecto actual; `onTime(t)` notifica el tiempo del cabezal.
 */
export function createPlayback({ canvas, getProject, onTime = () => {}, onStateChange = () => {} }) {
  const ctx = canvas.getContext('2d', { alpha: false });
  let time = 0;
  let playing = false;
  let clockBase = { time: 0, now: 0 };
  let frameRequest = 0;
  let renderQueued = false;

  const audio = createAudioGraph();
  const pool = createElementPool({ onFrameReady: () => !playing && requestRender(), onRelease: audio.release });

  function getVisual(clip) {
    const asset = getProject().assets[clip.assetId];
    if (!asset) return null;
    if (clip.type === 'image') {
      const img = pool.imageFor(asset);
      return img.complete && img.naturalWidth ? img : null;
    }
    const el = pool.existingMedia(clip.id);
    return el && el.readyState >= 2 ? el : null;
  }

  function syncClip(project, clip, active) {
    const asset = project.assets[clip.assetId];
    if (!asset) return;
    const el = pool.mediaFor(clip, asset);
    const target = sourceTimeAt(clip, active ? time : clip.start);
    const muted = Boolean(getTrack(project, clip.trackId)?.muted);
    audio.setVolume(el, muted ? 0 : clipVolume(clip) * (active ? fadeFactor(clip, time) : 1));
    // Sin corrección de tono, igual que en la exportación (que remuestrea el audio).
    el.preservesPitch = false;
    if (el.playbackRate !== clipSpeed(clip)) el.playbackRate = clipSpeed(clip);
    if (active && playing) {
      if (el.paused) {
        if (Math.abs(el.currentTime - target) > SEEK_TOLERANCE) el.currentTime = target;
        el.play().catch(() => {});
      } else if (!el.seeking && el.readyState >= 3 && Math.abs(el.currentTime - target) > DRIFT_TOLERANCE * clipSpeed(clip)) {
        // Sólo se corrige la deriva cuando el elemento ya está reproduciendo con datos suficientes.
        el.currentTime = target;
      }
    } else {
      if (!el.paused) el.pause();
      if (Math.abs(el.currentTime - target) > 0.01) el.currentTime = target;
    }
  }

  /** Sincroniza los elementos activos y precarga los que empiezan pronto. */
  function syncMedia() {
    const project = getProject();
    const keep = new Set();
    for (const clip of project.clips) {
      if (clip.type !== 'video' && clip.type !== 'audio') continue;
      const active = time >= clip.start && time < clipEnd(clip);
      const upcoming = !active && clip.start > time && clip.start - time < PRELOAD_AHEAD;
      if (!active && !upcoming) continue;
      keep.add(clip.id);
      syncClip(project, clip, active);
    }
    pool.prune(keep, new Set(project.clips.map((c) => c.id)));
  }

  function render() {
    renderQueued = false;
    const project = getProject();
    if (canvas.width !== project.settings.width || canvas.height !== project.settings.height) {
      canvas.width = project.settings.width;
      canvas.height = project.settings.height;
    }
    renderFrame(ctx, project, time, getVisual);
  }

  function requestRender() {
    if (renderQueued || playing) return;
    renderQueued = true;
    requestAnimationFrame(render);
  }

  function tick(now) {
    const project = getProject();
    time = clockBase.time + (now - clockBase.now) / 1000;
    if (time >= projectDuration(project)) {
      time = lastFrameTime(project);
      pause();
      return;
    }
    syncMedia();
    render();
    onTime(time);
    frameRequest = requestAnimationFrame(tick);
  }

  function play() {
    if (playing) return;
    const last = lastFrameTime(getProject());
    if (projectDuration(getProject()) <= 0) return;
    if (time >= last - 1e-3) time = 0;
    playing = true;
    audio.resume();
    clockBase = { time, now: performance.now() };
    onStateChange(true);
    frameRequest = requestAnimationFrame(tick);
  }

  function pause() {
    if (!playing) return;
    playing = false;
    cancelAnimationFrame(frameRequest);
    pool.pauseAll();
    syncMedia();
    render();
    onTime(time);
    onStateChange(false);
  }

  function seek(t) {
    time = clamp(t, 0, lastFrameTime(getProject()));
    if (playing) clockBase = { time, now: performance.now() };
    syncMedia();
    if (!playing) requestRender();
    onTime(time);
  }

  /** Llamar cuando cambia el proyecto (edición) para refrescar la vista. */
  function refresh() {
    syncMedia();
    requestRender();
  }

  // Si la pestaña pasa a segundo plano, requestAnimationFrame se detiene: pausamos para no desincronizar.
  document.addEventListener('visibilitychange', () => document.hidden && pause());

  return {
    play,
    pause,
    toggle: () => (playing ? pause() : play()),
    seek,
    refresh,
    getTime: () => time,
    isPlaying: () => playing,
  };
}
