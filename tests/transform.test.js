import { describe, it, expect } from 'vitest';
import { movePosition, scaleFromHandle, rotationFromHandle } from '../src/ui/transformMath.js';

const canvas = { width: 1000, height: 500 };

describe('manipulación directa', () => {
  it('movePosition convierte píxeles a posición relativa', () => {
    expect(movePosition({ x: 0.1, y: 0.1 }, { x: 100, y: -100 }, canvas)).toMatchObject({ x: 0.2, y: -0.1 });
  });
  it('movePosition se pega al centro y lo indica con guías', () => {
    const result = movePosition({ x: 0.1, y: 0 }, { x: -95, y: 2 }, canvas);
    expect(result).toEqual({ x: 0, y: 0, guides: { vertical: true, horizontal: true } });
  });
  it('scaleFromHandle escala proporcionalmente a la distancia al centro', () => {
    const center = { x: 0, y: 0 };
    expect(scaleFromHandle(1, center, { x: 10, y: 0 }, { x: 20, y: 0 })).toBe(2);
    expect(scaleFromHandle(1, center, { x: 10, y: 0 }, { x: 0, y: 0 })).toBe(0.05);
  });
  it('rotationFromHandle calcula el giro y aplica imanes', () => {
    const center = { x: 0, y: 0 };
    expect(rotationFromHandle(0, center, { x: 10, y: 0 }, { x: 0, y: 10 })).toBe(90);
    expect(rotationFromHandle(0, center, { x: 10, y: 0 }, { x: 10, y: 0.2 })).toBe(0);
    expect(rotationFromHandle(0, center, { x: 10, y: 0 }, { x: 10, y: 4 }, true)).toBe(15);
    expect(rotationFromHandle(170, center, { x: 10, y: 0 }, { x: 0, y: 10 })).toBe(-100);
  });
});
