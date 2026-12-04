const THUMB_WIDTH = 160;

function once(target, okEvent, errorMessage) {
  return new Promise((resolve, reject) => {
    target.addEventListener(okEvent, () => resolve(target), { once: true });
    target.addEventListener('error', () => reject(new Error(errorMessage)), { once: true });
  });
}

function thumbnailOf(source, width, height) {
  if (!width || !height) return '';
  const canvas = document.createElement('canvas');
  canvas.width = THUMB_WIDTH;
  canvas.height = Math.round((THUMB_WIDTH * height) / width);
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.7);
}

async function probeVideo(url) {
  const video = document.createElement('video');
  video.preload = 'auto';
  video.muted = true;
  video.src = url;
  await once(video, 'loadeddata', 'No se pudo leer el video');
  const { duration, videoWidth: width, videoHeight: height } = video;
  video.currentTime = Math.min(0.5, duration / 3);
  await once(video, 'seeked', 'No se pudo generar la miniatura');
  const thumbnail = thumbnailOf(video, width, height);
  video.removeAttribute('src');
  video.load();
  return { duration, width, height, thumbnail };
}

async function probeAudio(url) {
  const audio = new Audio();
  audio.preload = 'metadata';
  audio.src = url;
  await once(audio, 'loadedmetadata', 'No se pudo leer el audio');
  return { duration: audio.duration, width: 0, height: 0, thumbnail: '' };
}

async function probeImage(url) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const { naturalWidth: width, naturalHeight: height } = img;
  return { duration: 0, width, height, thumbnail: thumbnailOf(img, width, height) };
}

/** Lee duración, dimensiones y miniatura de un archivo local. */
export function probeMedia(type, url) {
  if (type === 'video') return probeVideo(url);
  if (type === 'audio') return probeAudio(url);
  return probeImage(url);
}
