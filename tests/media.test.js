import { describe, it, expect } from 'vitest';
import { detectMediaType } from '../src/media/mediaType.js';
import { createEmitter } from '../src/core/emitter.js';

describe('detectMediaType', () => {
  it('usa el MIME si está disponible', () => {
    expect(detectMediaType({ name: 'x', type: 'video/mp4' })).toBe('video');
    expect(detectMediaType({ name: 'x', type: 'audio/mpeg' })).toBe('audio');
    expect(detectMediaType({ name: 'x', type: 'image/png' })).toBe('image');
  });

  it('recurre a la extensión', () => {
    expect(detectMediaType({ name: 'clip.MOV', type: '' })).toBe('video');
    expect(detectMediaType({ name: 'song.flac', type: '' })).toBe('audio');
    expect(detectMediaType({ name: 'doc.pdf', type: 'application/pdf' })).toBeNull();
  });
});

describe('emitter', () => {
  it('on/emit/off', () => {
    const events = createEmitter();
    const received = [];
    const off = events.on('a', (v) => received.push(v));
    events.emit('a', 1);
    off();
    events.emit('a', 2);
    expect(received).toEqual([1]);
  });
});
