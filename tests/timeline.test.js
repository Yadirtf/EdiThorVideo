import { describe, it, expect } from 'vitest';
import * as tl from '../src/core/timeline.js';
import { sampleProject, createTextClip, createMediaClip } from './fixtures.js';

describe('timeline: consultas', () => {
  it('calcula la duración del proyecto', () => {
    const { project } = sampleProject();
    expect(tl.projectDuration(project)).toBe(10);
  });

  it('defaultTrackFor elige la pista de video más baja y la primera de texto/audio', () => {
    const { project } = sampleProject();
    expect(tl.defaultTrackFor(project, 'video').name).toBe('V1');
    expect(tl.defaultTrackFor(project, 'image').name).toBe('V1');
    expect(tl.defaultTrackFor(project, 'text').name).toBe('T1');
    expect(tl.defaultTrackFor(project, 'audio').name).toBe('A1');
  });

  it('activeClipsAt ordena de la capa inferior a la superior', () => {
    let { project, image } = sampleProject();
    const v2 = project.tracks.find((t) => t.name === 'V2');
    project = tl.addClip(project, createMediaClip(image, v2.id, 0));
    project = tl.addClip(project, createTextClip(tl.defaultTrackFor(project, 'text').id, 0));
    const types = tl.activeClipsAt(project, 3).map((c) => c.type);
    expect(types).toEqual(['audio', 'video', 'image', 'text']);
  });

  it('activeClipsAt excluye el instante final del clip', () => {
    const { project } = sampleProject();
    expect(tl.activeClipsAt(project, 10)).toHaveLength(0);
    expect(tl.activeClipsAt(project, 0)).toHaveLength(1);
  });
});

describe('timeline: findFreeStart', () => {
  const clips = [
    { start: 0, duration: 5 },
    { start: 8, duration: 2 },
  ];
  it('respeta la posición deseada si está libre', () => {
    expect(tl.findFreeStart(clips, 2, 5.5)).toBe(5.5);
  });
  it('encuentra el hueco más cercano si hay solapamiento', () => {
    expect(tl.findFreeStart(clips, 2, 4)).toBe(5);
    expect(tl.findFreeStart(clips, 2, 7.5)).toBe(6);
  });
  it('si no cabe en ningún hueco va al final', () => {
    expect(tl.findFreeStart(clips, 4, 3)).toBe(10);
  });
  it('nunca devuelve tiempos negativos', () => {
    expect(tl.findFreeStart([], 2, -3)).toBe(0);
  });
});

describe('timeline: edición', () => {
  it('addClip rechaza pistas incompatibles', () => {
    const { project, audio } = sampleProject();
    const videoTrack = tl.defaultTrackFor(project, 'video');
    const next = tl.addClip(project, createMediaClip(audio, videoTrack.id, 20));
    expect(next).toBe(project);
  });

  it('addClip evita solapamientos', () => {
    const { project, video } = sampleProject();
    const next = tl.addClip(project, createMediaClip(video, tl.defaultTrackFor(project, 'video').id, 3));
    expect(next.clips.at(-1).start).toBe(10);
  });

  it('moveClip cambia de pista sólo si es compatible', () => {
    const { project, videoClip } = sampleProject();
    const v2 = project.tracks.find((t) => t.name === 'V2');
    const a1 = tl.defaultTrackFor(project, 'audio');
    expect(tl.getClip(tl.moveClip(project, videoClip.id, 1, v2.id), videoClip.id)).toMatchObject({ trackId: v2.id, start: 1 });
    expect(tl.getClip(tl.moveClip(project, videoClip.id, 1, a1.id), videoClip.id).trackId).toBe(videoClip.trackId);
  });

  it('trimClip por la izquierda ajusta inicio, offset y duración', () => {
    const { project, videoClip } = sampleProject();
    const clip = tl.getClip(tl.trimClip(project, videoClip.id, 'start', 2), videoClip.id);
    expect(clip).toMatchObject({ start: 2, offset: 2, duration: 8 });
  });

  it('trimClip no excede la duración del archivo fuente', () => {
    const { project, videoClip } = sampleProject();
    const trimmed = tl.trimClip(project, videoClip.id, 'end', 5);
    expect(tl.getClip(trimmed, videoClip.id).duration).toBe(5);
    const extended = tl.trimClip(trimmed, videoClip.id, 'end', 50);
    expect(tl.getClip(extended, videoClip.id).duration).toBe(10);
    const back = tl.trimClip(tl.trimClip(project, videoClip.id, 'start', 3), videoClip.id, 'start', -5);
    expect(tl.getClip(back, videoClip.id)).toMatchObject({ start: 0, offset: 0, duration: 10 });
  });

  it('trimClip no invade el clip vecino', () => {
    let { project, video, videoClip } = sampleProject();
    project = tl.trimClip(project, videoClip.id, 'end', 4);
    project = tl.addClip(project, createMediaClip(video, videoClip.trackId, 6));
    const extended = tl.trimClip(project, videoClip.id, 'end', 9);
    expect(tl.getClip(extended, videoClip.id).duration).toBe(6);
  });

  it('trimClip mantiene una duración mínima', () => {
    const { project, videoClip } = sampleProject();
    const clip = tl.getClip(tl.trimClip(project, videoClip.id, 'end', -1), videoClip.id);
    expect(clip.duration).toBeCloseTo(0.1);
  });

  it('las imágenes y textos pueden alargarse sin límite', () => {
    let { project, image } = sampleProject();
    const clip = createMediaClip(image, tl.defaultTrackFor(project, 'image').id, 20);
    project = tl.addClip(project, clip);
    expect(tl.getClip(tl.trimClip(project, clip.id, 'end', 100), clip.id).duration).toBe(80);
  });

  it('splitClip divide en dos piezas contiguas', () => {
    const { project, videoClip } = sampleProject();
    const { project: next, newClipId } = tl.splitClip(project, videoClip.id, 4);
    const left = tl.getClip(next, videoClip.id);
    const right = tl.getClip(next, newClipId);
    expect(left).toMatchObject({ start: 0, duration: 4, offset: 0 });
    expect(right).toMatchObject({ start: 4, duration: 6, offset: 4 });
    expect(next.clips).toHaveLength(project.clips.length + 1);
  });

  it('splitClip ignora cortes en los bordes', () => {
    const { project, videoClip } = sampleProject();
    expect(tl.splitClip(project, videoClip.id, 0).newClipId).toBeNull();
    expect(tl.splitClip(project, videoClip.id, 10).newClipId).toBeNull();
  });

  it('removeClip y updateClip', () => {
    const { project, videoClip } = sampleProject();
    expect(tl.getClip(tl.updateClip(project, videoClip.id, { volume: 0.5 }), videoClip.id).volume).toBe(0.5);
    expect(tl.getClip(tl.removeClip(project, videoClip.id), videoClip.id)).toBeUndefined();
  });

  it('las operaciones no mutan el proyecto original', () => {
    const { project, videoClip } = sampleProject();
    const snapshot = JSON.stringify(project);
    tl.splitClip(project, videoClip.id, 3);
    tl.trimClip(project, videoClip.id, 'start', 1);
    tl.moveClip(project, videoClip.id, 30);
    expect(JSON.stringify(project)).toBe(snapshot);
  });
});

describe('timeline: pistas', () => {
  it('addTrack añade pistas visuales arriba y de audio abajo', () => {
    const { project } = sampleProject();
    const withVideo = tl.addTrack(project, 'video');
    expect(withVideo.tracks[0]).toMatchObject({ kind: 'video', name: 'V3' });
    const withAudio = tl.addTrack(project, 'audio');
    expect(withAudio.tracks.at(-1)).toMatchObject({ kind: 'audio', name: 'A2' });
  });

  it('updateTrack y edgeTimes', () => {
    const { project, videoClip } = sampleProject();
    const muted = tl.updateTrack(project, videoClip.trackId, { muted: true });
    expect(tl.getTrack(muted, videoClip.trackId).muted).toBe(true);
    expect(tl.edgeTimes(project).sort((a, b) => a - b)).toEqual([0, 2, 10, 10]);
    expect(tl.edgeTimes(project, videoClip.id)).toEqual([2, 10]);
  });
});

describe('timeline: recorte de imágenes y textos', () => {
  it('se pueden alargar por la izquierda sin acumular offset', () => {
    let { project, image } = sampleProject();
    const clip = createMediaClip(image, tl.defaultTrackFor(project, 'image').id, 20);
    project = tl.addClip(project, clip);
    const trimmed = tl.getClip(tl.trimClip(project, clip.id, 'start', 15), clip.id);
    expect(trimmed).toMatchObject({ start: 15, duration: 10, offset: 0 });
  });

  it('no invaden el clip anterior', () => {
    let { project, image } = sampleProject();
    const clip = createMediaClip(image, tl.defaultTrackFor(project, 'image').id, 20);
    project = tl.addClip(project, clip);
    expect(tl.getClip(tl.trimClip(project, clip.id, 'start', 2), clip.id).start).toBe(10);
  });
});

describe('timeline: velocidad', () => {
  it('setClipSpeed acorta el clip al acelerar y conserva la fuente', () => {
    const { project, videoClip } = sampleProject();
    const clip = tl.getClip(tl.setClipSpeed(project, videoClip.id, 2), videoClip.id);
    expect(clip).toMatchObject({ speed: 2, duration: 5 });
  });

  it('setClipSpeed al ralentizar no invade el clip siguiente', () => {
    let { project, video, videoClip } = sampleProject();
    project = tl.addClip(project, createMediaClip(video, videoClip.trackId, 12));
    const clip = tl.getClip(tl.setClipSpeed(project, videoClip.id, 0.5), videoClip.id);
    expect(clip.duration).toBe(12);
  });

  it('dividir y recortar respetan la velocidad', () => {
    const { project, videoClip } = sampleProject();
    const fast = tl.setClipSpeed(project, videoClip.id, 2);
    const { project: split, newClipId } = tl.splitClip(fast, videoClip.id, 2);
    expect(tl.getClip(split, newClipId)).toMatchObject({ start: 2, offset: 4, duration: 3 });
    const trimmed = tl.trimClip(fast, videoClip.id, 'start', 1);
    expect(tl.getClip(trimmed, videoClip.id)).toMatchObject({ start: 1, offset: 2, duration: 4 });
  });
});

describe('timeline: plantillas de texto', () => {
  it('createTextClip aplica las propiedades de la plantilla sobre los valores por defecto', () => {
    const clip = createTextClip('t', 0, { text: 'Hola', align: 'left' });
    expect(clip).toMatchObject({ text: 'Hola', align: 'left', fontSize: 64, strokeWidth: 0, type: 'text' });
  });
});

describe('timeline: findFreeTrack', () => {
  it('devuelve la primera pista compatible libre o null', () => {
    let { project } = sampleProject();
    const textTrack = tl.defaultTrackFor(project, 'text');
    expect(tl.findFreeTrack(project, 'text', 0, 4).id).toBe(textTrack.id);
    project = tl.addClip(project, createTextClip(textTrack.id, 0));
    expect(tl.findFreeTrack(project, 'text', 1, 2)).toBeNull();
    expect(tl.findFreeTrack(project, 'text', 4, 2).id).toBe(textTrack.id);
    expect(tl.findFreeTrack(project, 'video', 0, 1).name).toBe('V2');
  });
});

describe('timeline: dividir con fundidos', () => {
  it('no deja un fundido en el punto de corte', () => {
    const { project, videoClip } = sampleProject();
    const faded = tl.updateClip(project, videoClip.id, { fadeIn: 1, fadeOut: 1 });
    const { project: split, newClipId } = tl.splitClip(faded, videoClip.id, 5);
    expect(tl.getClip(split, videoClip.id)).toMatchObject({ fadeIn: 1, fadeOut: 0 });
    expect(tl.getClip(split, newClipId)).toMatchObject({ fadeIn: 0, fadeOut: 1 });
  });
});

describe('timeline: separar audio', () => {
  it('crea un clip de audio idéntico en tiempos y deja el video sin sonido', () => {
    let { project, videoClip } = sampleProject();
    project = tl.updateClip(project, videoClip.id, { volume: 2.5, speed: 2, duration: 5, fadeIn: 1 });
    const { project: next, audioClipId } = tl.detachAudio(project, videoClip.id);
    const audio = tl.getClip(next, audioClipId);
    expect(audio).toMatchObject({ type: 'audio', assetId: videoClip.assetId, start: 0, duration: 5, offset: 0, volume: 2.5, speed: 2, fadeIn: 1 });
    expect(tl.getTrack(next, audio.trackId).kind).toBe('audio');
    expect(tl.getClip(next, videoClip.id).audioDetached).toBe(true);
  });

  it('usa una pista de audio nueva si la existente está ocupada', () => {
    const { project, videoClip } = sampleProject();
    const { project: next, audioClipId } = tl.detachAudio(project, videoClip.id);
    const track = tl.getTrack(next, tl.getClip(next, audioClipId).trackId);
    expect(track.name).toBe('A2');
    expect(next.tracks).toHaveLength(project.tracks.length + 1);
  });

  it('no hace nada con clips que no son de video o ya separados', () => {
    const { project, audioClip, videoClip } = sampleProject();
    expect(tl.detachAudio(project, audioClip.id).audioClipId).toBeNull();
    const once = tl.detachAudio(project, videoClip.id).project;
    expect(tl.detachAudio(once, videoClip.id).audioClipId).toBeNull();
  });

  it('ensureFreeTrack reutiliza una pista libre', () => {
    const { project } = sampleProject();
    const { project: same, track } = tl.ensureFreeTrack(project, 'audio', 'audio', 20, 2);
    expect(same).toBe(project);
    expect(track.name).toBe('A1');
  });
});
