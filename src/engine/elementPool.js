/**
 * Mantiene los elementos <video>/<audio>/<img> que alimentan la vista previa.
 * Los de video/audio son uno por clip (un mismo archivo puede sonar en dos clips a la vez);
 * las imágenes se comparten por asset.
 */
export function createElementPool({ onFrameReady = () => {} } = {}) {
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
      el?.pause();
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

  /** Pausa los elementos que no estén en `keepIds` y libera los de clips borrados. */
  function prune(keepIds, aliveIds) {
    for (const [clipId, el] of media) {
      if (!aliveIds.has(clipId)) {
        el.pause();
        el.removeAttribute('src');
        el.load();
        media.delete(clipId);
      } else if (!keepIds.has(clipId) && !el.paused) {
        el.pause();
      }
    }
  }

  function pauseAll() {
    media.forEach((el) => el.pause());
  }

  return { mediaFor, existingMedia, imageFor, prune, pauseAll };
}
