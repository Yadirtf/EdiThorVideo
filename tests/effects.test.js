import { describe, it, expect } from 'vitest';
import { fadeFactor, filterString } from '../src/engine/effects.js';
import { fitRect, containsPoint, toLocal } from '../src/engine/layout.js';
import { mediaBox } from '../src/engine/boxes.js';
import { defaultsFor } from '../src/core/clipProps.js';

describe('fadeFactor', () => {
  const clip = { start: 10, duration: 10, fadeIn: 2, fadeOut: 4 };
  it('sube durante el fundido de entrada', () => {
    expect(fadeFactor(clip, 10)).toBe(0);
    expect(fadeFactor(clip, 11)).toBeCloseTo(0.5);
    expect(fadeFactor(clip, 13)).toBe(1);
  });
  it('baja durante el fundido de salida', () => {
    expect(fadeFactor(clip, 18)).toBeCloseTo(0.5);
    expect(fadeFactor(clip, 20)).toBe(0);
  });
  it('sin fundidos siempre es 1', () => {
    expect(fadeFactor({ start: 0, duration: 5, fadeIn: 0, fadeOut: 0 }, 0)).toBe(1);
  });
});

describe('filterString', () => {
  it('devuelve none con los valores por defecto', () => {
    expect(filterString(defaultsFor('video'))).toBe('none');
  });
  it('combina los ajustes y escala el desenfoque', () => {
    const clip = { ...defaultsFor('image'), brightness: 1.2, saturation: 0, blur: 4, sepia: 0.5 };
    expect(filterString(clip, 0.5)).toBe('brightness(1.2) saturate(0) sepia(0.5) blur(2px)');
  });
});

describe('encaje y cajas', () => {
  it('cover llena el lienzo recortando', () => {
    expect(fitRect(1000, 1000, 1920, 1080, { fit: 'cover' })).toEqual({ x: 0, y: -420, width: 1920, height: 1920 });
  });
  it('fill estira al tamaño del lienzo', () => {
    expect(fitRect(10, 50, 200, 100, { fit: 'fill', scale: 0.5 })).toEqual({ x: 50, y: 25, width: 100, height: 50 });
  });
  it('mediaBox devuelve centro, tamaño y rotación', () => {
    const box = mediaBox({ x: 0.25, y: 0, scale: 0.5, rotation: 30 }, 100, 100, 200, 100);
    expect(box).toEqual({ cx: 150, cy: 50, width: 50, height: 50, rotation: 30 });
  });
  it('containsPoint tiene en cuenta la rotación', () => {
    const box = { cx: 0, cy: 0, width: 100, height: 10, rotation: 90 };
    expect(containsPoint(box, { x: 0, y: 40 })).toBe(true);
    expect(containsPoint(box, { x: 40, y: 0 })).toBe(false);
    const local = toLocal({ x: 0, y: 40 }, box);
    expect(local.x).toBeCloseTo(40);
  });
});
