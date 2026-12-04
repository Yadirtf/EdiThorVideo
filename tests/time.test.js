import { describe, it, expect } from 'vitest';
import { clamp, formatTime, quantize, snapTime, rulerStep } from '../src/core/time.js';

describe('time', () => {
  it('clamp limita al rango', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(clamp(2, 0, 3)).toBe(2);
  });

  it('formatTime usa mm:ss.cc', () => {
    expect(formatTime(0)).toBe('00:00.00');
    expect(formatTime(65.5)).toBe('01:05.50');
    expect(formatTime(-3)).toBe('00:00.00');
    expect(formatTime(undefined)).toBe('00:00.00');
  });

  it('quantize redondea al fotograma', () => {
    expect(quantize(1.01, 30)).toBeCloseTo(1, 5);
    expect(quantize(0.52, 10)).toBeCloseTo(0.5, 5);
  });

  it('snapTime se pega al candidato más cercano dentro del umbral', () => {
    expect(snapTime(1.05, [0, 1, 2], 0.1)).toBe(1);
    expect(snapTime(1.5, [0, 1, 2], 0.1)).toBe(1.5);
    expect(snapTime(1.96, [1.9, 2], 0.1)).toBe(2);
  });

  it('rulerStep elige intervalos legibles según el zoom', () => {
    expect(rulerStep(60)).toBe(2);
    expect(rulerStep(400)).toBe(0.25);
    expect(rulerStep(5)).toBe(15);
  });
});
