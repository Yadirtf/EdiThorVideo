/** Emisor de eventos mínimo: on/off/emit. */
export function createEmitter() {
  const listeners = new Map();

  function on(event, fn) {
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event).add(fn);
    return () => off(event, fn);
  }

  function off(event, fn) {
    listeners.get(event)?.delete(fn);
  }

  function emit(event, payload) {
    listeners.get(event)?.forEach((fn) => fn(payload));
  }

  return { on, off, emit };
}
