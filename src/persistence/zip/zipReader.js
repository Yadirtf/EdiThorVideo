/**
 * Lector ZIP mínimo para archivos creados sin compresión (los que genera `createZip`).
 * Lee sólo las cabeceras: el contenido de cada entrada se devuelve como `blob.slice`,
 * así abrir un proyecto de varios GB no lo carga en memoria.
 */
const EOCD_SIZE = 22;
const MAX_COMMENT = 0xffff;

const bytesOf = async (blob, start, end) => new DataView(await blob.slice(start, end).arrayBuffer());

async function findEndRecord(blob) {
  const start = Math.max(0, blob.size - EOCD_SIZE - MAX_COMMENT);
  const view = await bytesOf(blob, start, blob.size);
  for (let i = view.byteLength - EOCD_SIZE; i >= 0; i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      return { count: view.getUint16(i + 10, true), cdSize: view.getUint32(i + 12, true), cdOffset: view.getUint32(i + 16, true) };
    }
  }
  throw new Error('El archivo no es un ZIP válido');
}

/** Devuelve un Map nombre → Blob con el contenido de cada entrada. */
export async function readZip(blob) {
  const { count, cdSize, cdOffset } = await findEndRecord(blob);
  const cd = await bytesOf(blob, cdOffset, cdOffset + cdSize);
  const decoder = new TextDecoder();
  const entries = new Map();
  let p = 0;
  for (let i = 0; i < count; i += 1) {
    if (cd.getUint32(p, true) !== 0x02014b50) throw new Error('ZIP dañado');
    const method = cd.getUint16(p + 10, true);
    const size = cd.getUint32(p + 20, true);
    const nameLength = cd.getUint16(p + 28, true);
    const skip = nameLength + cd.getUint16(p + 30, true) + cd.getUint16(p + 32, true);
    const localOffset = cd.getUint32(p + 42, true);
    const name = decoder.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nameLength));
    p += 46 + skip;
    if (method !== 0) throw new Error(`"${name}" está comprimido; usa un archivo exportado por EdiThor`);
    const local = await bytesOf(blob, localOffset, localOffset + 30);
    const dataStart = localOffset + 30 + local.getUint16(26, true) + local.getUint16(28, true);
    entries.set(name, blob.slice(dataStart, dataStart + size));
  }
  return entries;
}
