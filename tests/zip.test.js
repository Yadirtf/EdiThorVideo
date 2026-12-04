import { describe, it, expect } from 'vitest';
import { crc32Update } from '../src/persistence/zip/crc32.js';
import { createZip } from '../src/persistence/zip/zipWriter.js';
import { readZip } from '../src/persistence/zip/zipReader.js';
import { packProject, unpackProject, projectFileName } from '../src/persistence/projectFile.js';
import { sampleProject } from './fixtures.js';

describe('zip', () => {
  it('calcula el CRC-32 estándar', () => {
    expect(crc32Update(0, new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });

  it('escribe y lee entradas con nombres UTF-8', async () => {
    const bytes = new Uint8Array(70_000).map((_, i) => i % 251);
    const zip = await createZip([
      { name: 'a.txt', blob: new Blob(['hola']) },
      { name: 'media/canción ñ.bin', blob: new Blob([bytes]) },
    ]);
    const entries = await readZip(zip);
    expect([...entries.keys()]).toEqual(['a.txt', 'media/canción ñ.bin']);
    expect(await entries.get('a.txt').text()).toBe('hola');
    expect(new Uint8Array(await entries.get('media/canción ñ.bin').arrayBuffer())).toEqual(bytes);
  });

  it('rechaza archivos que no son zip', async () => {
    await expect(readZip(new Blob(['no soy un zip']))).rejects.toThrow('ZIP');
  });
});

describe('archivo de proyecto', () => {
  it('empaqueta y recupera proyecto y medios', async () => {
    const { project } = sampleProject();
    const assets = {};
    for (const a of Object.values(project.assets)) {
      assets[a.id] = { ...a, url: 'blob:x', file: new File([`datos de ${a.name}`], a.name, { type: 'audio/mpeg' }) };
    }
    const zip = await packProject({ ...project, assets });
    const { snapshot, files } = await unpackProject(zip);
    expect(snapshot.project.clips).toEqual(project.clips);
    expect(files.size).toBe(3);
    const [id] = Object.keys(assets);
    expect(await files.get(id).text()).toBe(`datos de ${assets[id].name}`);
    expect(files.get(id).type).toBe('audio/mpeg');
  });

  it('rechaza un zip sin proyecto', async () => {
    const zip = await createZip([{ name: 'otro.txt', blob: new Blob(['x']) }]);
    await expect(unpackProject(zip)).rejects.toThrow('proyecto');
  });

  it('nombra el archivo con fecha y hora', () => {
    expect(projectFileName(new Date(2026, 11, 4, 9, 5))).toBe('edithor-proyecto-2026-12-04_0905.zip');
  });
});
