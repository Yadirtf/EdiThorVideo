import { crc32OfBlob } from './crc32.js';

/**
 * Escritor ZIP mínimo sin compresión (método "store").
 * Los videos ya están comprimidos, así que comprimir de nuevo sólo gastaría CPU.
 * El resultado es un Blob compuesto: los archivos no se copian en memoria.
 */
const MAX_SIZE = 0xffffffff; // Sin ZIP64: hasta 4 GB por archivo y en total.
const UTF8_FLAG = 0x0800;

/** Fecha y hora en formato MS-DOS (la que muestran los descompresores). */
function dosDateTime(date = new Date()) {
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const day = ((Math.max(date.getFullYear(), 1980) - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { time, day };
}

function header(size, fill) {
  const bytes = new Uint8Array(size);
  fill(new DataView(bytes.buffer));
  return bytes;
}

function localHeader(name, crc, size, stamp) {
  return header(30, (v) => {
    v.setUint32(0, 0x04034b50, true);
    v.setUint16(4, 20, true);
    v.setUint16(6, UTF8_FLAG, true);
    v.setUint16(10, stamp.time, true);
    v.setUint16(12, stamp.day, true);
    v.setUint32(14, crc, true);
    v.setUint32(18, size, true);
    v.setUint32(22, size, true);
    v.setUint16(26, name.length, true);
  });
}

function centralHeader(name, crc, size, offset, stamp) {
  return header(46, (v) => {
    v.setUint32(0, 0x02014b50, true);
    v.setUint16(4, 20, true);
    v.setUint16(6, 20, true);
    v.setUint16(8, UTF8_FLAG, true);
    v.setUint16(12, stamp.time, true);
    v.setUint16(14, stamp.day, true);
    v.setUint32(16, crc, true);
    v.setUint32(20, size, true);
    v.setUint32(24, size, true);
    v.setUint16(28, name.length, true);
    v.setUint32(42, offset, true);
  });
}

function endRecord(count, cdSize, cdOffset) {
  return header(22, (v) => {
    v.setUint32(0, 0x06054b50, true);
    v.setUint16(8, count, true);
    v.setUint16(10, count, true);
    v.setUint32(12, cdSize, true);
    v.setUint32(16, cdOffset, true);
  });
}

/** Crea un ZIP a partir de `[{ name, blob }]`. */
export async function createZip(entries) {
  const encoder = new TextEncoder();
  const parts = [];
  const central = [];
  const stamp = dosDateTime();
  let offset = 0;
  for (const { name, blob } of entries) {
    const nameBytes = encoder.encode(name);
    const crc = await crc32OfBlob(blob);
    const local = localHeader(nameBytes, crc, blob.size, stamp);
    central.push(centralHeader(nameBytes, crc, blob.size, offset, stamp), nameBytes);
    parts.push(local, nameBytes, blob);
    offset += local.length + nameBytes.length + blob.size;
    if (offset > MAX_SIZE) throw new Error('El proyecto supera 4 GB y no se puede empaquetar en un solo archivo');
  }
  const cdSize = central.reduce((sum, part) => sum + part.length, 0);
  return new Blob([...parts, ...central, endRecord(entries.length, cdSize, offset)], { type: 'application/zip' });
}
