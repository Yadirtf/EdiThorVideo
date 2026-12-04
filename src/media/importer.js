import { createAsset } from '../core/project.js';
import { detectMediaType } from './mediaType.js';
import { probeMedia } from './probe.js';

/**
 * Convierte archivos locales en assets. Nunca se suben a ningún servidor:
 * se usan mediante URLs de objeto (blob:) del propio navegador.
 */
export async function importFiles(files) {
  const assets = [];
  const errors = [];
  for (const file of files) {
    const type = detectMediaType(file);
    if (!type) {
      errors.push(`${file.name}: formato no soportado`);
      continue;
    }
    const url = URL.createObjectURL(file);
    try {
      const meta = await probeMedia(type, url);
      if (type !== 'image' && !Number.isFinite(meta.duration)) throw new Error('duración desconocida');
      assets.push(createAsset({ name: file.name, type, url, file, ...meta }));
    } catch (error) {
      URL.revokeObjectURL(url);
      errors.push(`${file.name}: ${error.message}`);
    }
  }
  return { assets, errors };
}
