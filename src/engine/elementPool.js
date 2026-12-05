/**
 * Mantiene los elementos <video>/<audio>/<img> que alimentan la vista previa.
 * Los de video/audio son uno por clip (un mismo archivo puede sonar en dos clips a la vez);
 * las imágenes se comparten por asset.
 */
const MAX_IDLE_ELEMENTS = 6;

export function createElementPool({ onFrameReady = () => {}, onRelease = () => {} } = {}) {
  const media = new Map();
  const images = new Map();

  function createMediaElement(clip, asset) {
    const el = document.createElement(clip.type === 'audio' ? 'audio' : 'video');
    el.preload = 'auto';
    el.playsInline = true;
    el.src = asset.url;
    el.dataset.assetId = asset.id;
    el.addEventListener('seeked', onFrameReady);
    el.addEventListener('loadeddata', onFrameReady);
    return el;
  }

  function mediaFor(clip, asset) {
    let el = media.get(clip.id);
    if (!el || el.dataset.assetId !== asset.id) {
      if (el) release(clip.id, el);
      el = createMediaElement(clip, asset);
      media.set(clip.id, el);
    }
    return el;
  }

  const existingMedia = (clipId) => media.get(clipId);

  function imageFor(asset) {
    let img = images.get(asset.id);
    if (!img) {
      img = new Image();
      img.decoding = 'async';
      img.onload = onFrameReady;
      img.src = asset.url;
      images.set(asset.id, img);
    }
    return img;
  }

  function release(clipId, el) {
    onRelease(el);
    el.pause();
    el.removeAttribute('src');
    el.load();
    media.delete(clipId);
  }

  /**
   * Pausa los elementos que no estén en `keepIds`, libera los de clips borrados y,
   * si hay demasiados inactivos, libera los más antiguos (los decodificadores consumen memoria).
   */
  function prune(keepIds, aliveIds) {
    const idle = [];
    for (const [clipId, el] of media) {
      if (!aliveIds.has(clipId)) release(clipId, el);
      else if (!keepIds.has(clipId)) {
        if (!el.paused) el.pause();
        idle.push(clipId);
      }
    }
    // Map conserva el orden de inserción: los primeros son los más antiguos.
    idle.slice(0, Math.max(0, idle.length - MAX_IDLE_ELEMENTS)).forEach((id) => release(id, media.get(id)));
  }

  function pauseAll() {
    media.forEach((el) => el.pause());
  }

  return { mediaFor, existingMedia, imageFor, prune, pauseAll };
}
