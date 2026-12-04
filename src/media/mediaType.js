const EXTENSIONS = {
  video: ['mp4', 'webm', 'mov', 'm4v', 'mkv', 'ogv'],
  audio: ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'opus'],
  image: ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'avif'],
};

/** Determina el tipo de medio ('video' | 'audio' | 'image' | null) por MIME o extensión. */
export function detectMediaType(file) {
  const mime = file.type || '';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  if (mime.startsWith('image/')) return 'image';
  const ext = file.name.split('.').pop()?.toLowerCase();
  return Object.keys(EXTENSIONS).find((type) => EXTENSIONS[type].includes(ext)) ?? null;
}
