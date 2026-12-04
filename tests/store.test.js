import { describe, it, expect, vi } from 'vitest';
import { createStore } from '../src/core/store.js';

describe('store', () => {
  it('notifica a los suscriptores en cada cambio', () => {
    const store = createStore({ n: 0 });
    const fn = vi.fn();
    store.subscribe(fn);
    store.set((s) => ({ n: s.n + 1 }));
    expect(store.get()).toEqual({ n: 1 });
    expect(fn).toHaveBeenCalledWith({ n: 1 });
  });

  it('no notifica si el estado no cambia', () => {
    const store = createStore({ n: 0 });
    const fn = vi.fn();
    store.subscribe(fn);
    store.set((s) => s);
    expect(fn).not.toHaveBeenCalled();
  });

  it('deshace y rehace', () => {
    const store = createStore(1, { historyLimit: 10 });
    store.set(2);
    store.set(3);
    expect(store.undo()).toBe(true);
    expect(store.get()).toBe(2);
    expect(store.redo()).toBe(true);
    expect(store.get()).toBe(3);
    store.undo();
    store.set(9);
    expect(store.canRedo()).toBe(false);
  });

  it('sin historial no deshace', () => {
    const store = createStore(1);
    store.set(2);
    expect(store.undo()).toBe(false);
    expect(store.get()).toBe(2);
  });

  it('un gesto genera un único punto de deshacer', () => {
    const store = createStore(0, { historyLimit: 10 });
    store.beginGesture();
    store.set(1);
    store.set(2);
    store.set(3);
    store.endGesture();
    store.undo();
    expect(store.get()).toBe(0);
    expect(store.canUndo()).toBe(false);
  });

  it('respeta el límite de historial', () => {
    const store = createStore(0, { historyLimit: 2 });
    [1, 2, 3, 4].forEach((v) => store.set(v));
    store.undo();
    store.undo();
    expect(store.undo()).toBe(false);
    expect(store.get()).toBe(2);
  });

  it('setEverywhere modifica estado e historial sin crear punto de deshacer', () => {
    const store = createStore({ a: 1, assets: [] }, { historyLimit: 10 });
    store.set((s) => ({ ...s, a: 2 }));
    store.setEverywhere((s) => ({ ...s, assets: ['x'] }));
    store.undo();
    expect(store.get()).toEqual({ a: 1, assets: ['x'] });
    expect(store.canUndo()).toBe(false);
  });
});

describe('store: gestos y deshacer', () => {
  it('deshacer cierra un gesto abierto para que las ediciones siguientes creen su propio punto', () => {
    const store = createStore(0, { historyLimit: 10 });
    store.beginGesture();
    store.set(1);
    store.undo();
    store.set(5);
    store.set(6);
    store.undo();
    expect(store.get()).toBe(5);
  });

  it('reset reemplaza el estado y borra el historial', () => {
    const store = createStore(1, { historyLimit: 10 });
    store.set(2);
    store.reset(5);
    expect(store.get()).toBe(5);
    expect(store.canUndo()).toBe(false);
    expect(store.canRedo()).toBe(false);
  });
});
