import { describe, it, expect } from 'vitest';
import { fitRect, splitLines, lineOffsets } from '../src/engine/layout.js';

describe('layout', () => {
  it('fitRect encaja con bandas laterales (pillarbox)', () => {
    expect(fitRect(1000, 1000, 1920, 1080)).toEqual({ x: 420, y: 0, width: 1080, height: 1080 });
  });

  it('fitRect encaja con bandas superiores (letterbox)', () => {
    expect(fitRect(1920, 1080, 1080, 1080)).toEqual({ x: 0, y: 236.25, width: 1080, height: 607.5 });
  });

  it('fitRect aplica escala y desplazamiento relativo', () => {
    const rect = fitRect(100, 100, 200, 100, { scale: 0.5, x: 0.25, y: -0.1 });
    expect(rect).toEqual({ x: 75 + 50, y: 25 - 10, width: 50, height: 50 });
  });

  it('fitRect devuelve vacío si la fuente no tiene tamaño', () => {
    expect(fitRect(0, 0, 100, 100).width).toBe(0);
  });

  it('splitLines y lineOffsets centran el bloque', () => {
    expect(splitLines('a\nb')).toEqual(['a', 'b']);
    expect(splitLines(undefined)).toEqual(['']);
    expect(lineOffsets(2, 10, 100)).toEqual([95, 105]);
    expect(lineOffsets(1, 10, 50)).toEqual([50]);
  });
});
