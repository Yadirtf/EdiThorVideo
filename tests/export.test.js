import { describe, it, expect } from 'vitest';
import { frameCount, clipFramePlan } from '../src/export/framePlan.js';
import { buildAudioSchedule } from '../src/export/audioMix.js';
import { updateTrack, updateClip } from '../src/core/timeline.js';
import { sampleProject } from './fixtures.js';

describe('framePlan', () => {
  it('frameCount redondea hacia arriba', () => {
    expect(frameCount(1, 30)).toBe(30);
    expect(frameCount(1.01, 30)).toBe(31);
    expect(frameCount(0, 30)).toBe(1);
  });

  it('clipFramePlan calcula índices y tiempos de la fuente', () => {
    const clip = { start: 1, duration: 0.1, offset: 2 };
    const plan = clipFramePlan(clip, 30, 300);
    expect(plan.first).toBe(30);
    expect(plan.last).toBe(32);
    expect(plan.timestamps).toHaveLength(3);
    expect(plan.timestamps[0]).toBeCloseTo(2);
    expect(plan.timestamps[2]).toBeCloseTo(2 + 2 / 30);
  });

  it('clipFramePlan se limita al total de fotogramas', () => {
    const plan = clipFramePlan({ start: 0, duration: 10, offset: 0 }, 10, 50);
    expect(plan.last).toBe(49);
    expect(plan.timestamps).toHaveLength(50);
  });

  it('clips que empiezan entre fotogramas usan el siguiente fotograma', () => {
    const plan = clipFramePlan({ start: 0.05, duration: 1, offset: 0 }, 10, 100);
    expect(plan.first).toBe(1);
    expect(plan.timestamps[0]).toBeCloseTo(0.05);
  });
});

describe('buildAudioSchedule', () => {
  it('incluye clips de audio y video con su volumen', () => {
    const { project, videoClip, audioClip } = sampleProject();
    const schedule = buildAudioSchedule(updateClip(project, audioClip.id, { volume: 0.4 }));
    expect(schedule).toEqual([
      { clipId: videoClip.id, assetId: videoClip.assetId, when: 0, offset: 0, duration: 10, gain: 1, speed: 1, fadeIn: 0, fadeOut: 0 },
      { clipId: audioClip.id, assetId: audioClip.assetId, when: 2, offset: 0, duration: 8, gain: 0.4, speed: 1, fadeIn: 0, fadeOut: 0 },
    ]);
  });

  it('omite pistas silenciadas y clips con volumen 0', () => {
    const { project, videoClip, audioClip } = sampleProject();
    const muted = updateTrack(project, audioClip.trackId, { muted: true });
    expect(buildAudioSchedule(muted).map((e) => e.clipId)).toEqual([videoClip.id]);
    const silent = updateClip(project, videoClip.id, { volume: 0 });
    expect(buildAudioSchedule(silent).map((e) => e.clipId)).toEqual([audioClip.id]);
  });
});

describe('velocidad en la exportación', () => {
  it('clipFramePlan avanza la fuente según la velocidad', () => {
    const plan = clipFramePlan({ start: 0, duration: 1, offset: 1, speed: 2 }, 10, 10);
    expect(plan.timestamps[0]).toBeCloseTo(1);
    expect(plan.timestamps[5]).toBeCloseTo(2);
  });

  it('buildAudioSchedule incluye velocidad y fundidos', () => {
    const { project, audioClip } = sampleProject();
    const schedule = buildAudioSchedule(updateClip(project, audioClip.id, { speed: 2, fadeIn: 1, fadeOut: 0.5 }));
    expect(schedule.find((e) => e.clipId === audioClip.id)).toMatchObject({ speed: 2, fadeIn: 1, fadeOut: 0.5 });
  });
});

import { gainEnvelope } from '../src/export/audioMix.js';

describe('gainEnvelope', () => {
  const base = { when: 10, duration: 10, gain: 0.8 };
  it('sin fundidos mantiene el volumen', () => {
    expect(gainEnvelope({ ...base, fadeIn: 0, fadeOut: 0 })).toEqual([
      { time: 10, value: 0.8 },
      { time: 20, value: 0.8 },
    ]);
  });
  it('fundidos de entrada y salida', () => {
    const points = gainEnvelope({ ...base, fadeIn: 2, fadeOut: 4 });
    expect(points.map((p) => p.time)).toEqual([10, 12, 16, 20]);
    expect(points.map((p) => p.value)).toEqual([0, 0.8, 0.8, 0]);
  });
  it('fundidos solapados alcanzan el mismo pico que la vista previa', () => {
    const points = gainEnvelope({ when: 0, duration: 2, gain: 1, fadeIn: 2, fadeOut: 2 });
    expect(points).toEqual([
      { time: 0, value: 0 },
      { time: 1, value: 0.5 },
      { time: 2, value: 0 },
    ]);
  });
  it('fundido más largo que el clip empieza bajo', () => {
    const [first] = gainEnvelope({ when: 0, duration: 2, gain: 1, fadeIn: 0, fadeOut: 4 });
    expect(first.value).toBeCloseTo(0.5);
  });
});
