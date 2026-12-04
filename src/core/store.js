/**
 * Store inmutable con suscripción y (opcionalmente) historial deshacer/rehacer.
 * El estado nunca se muta: cada cambio produce un objeto nuevo.
 */
export function createStore(initialState, { historyLimit = 0 } = {}) {
  let state = initialState;
  let past = [];
  let future = [];
  let gestureOpen = false;
  const subscribers = new Set();

  const notify = () => subscribers.forEach((fn) => fn(state));

  function pushHistory(snapshot) {
    if (historyLimit <= 0) return;
    past.push(snapshot);
    if (past.length > historyLimit) past.shift();
    future = [];
  }

  /**
   * Aplica un cambio. `update` puede ser un objeto (estado nuevo) o una función (estado) => estado.
   * Dentro de un gesto (arrastre) sólo se guarda un punto de historial al inicio.
   */
  function set(update, { history = true } = {}) {
    const next = typeof update === 'function' ? update(state) : update;
    if (next === state) return;
    if (history && !gestureOpen) pushHistory(state);
    state = next;
    notify();
  }

  /** Inicia un gesto continuo: guarda un único punto de deshacer. */
  function beginGesture() {
    if (gestureOpen) return;
    pushHistory(state);
    gestureOpen = true;
  }

  function endGesture() {
    gestureOpen = false;
  }

  function undo() {
    gestureOpen = false;
    if (!past.length) return false;
    future.push(state);
    state = past.pop();
    notify();
    return true;
  }

  function redo() {
    gestureOpen = false;
    if (!future.length) return false;
    past.push(state);
    state = future.pop();
    notify();
    return true;
  }

  /**
   * Aplica `fn` al estado actual y a todo el historial sin crear un punto de deshacer.
   * Útil para datos que no deben deshacerse (p. ej. archivos importados).
   */
  function setEverywhere(fn) {
    past = past.map(fn);
    future = future.map(fn);
    state = fn(state);
    notify();
  }

  /** Reemplaza el estado y borra el historial (p. ej. al abrir otro proyecto). */
  function reset(next) {
    past = [];
    future = [];
    gestureOpen = false;
    state = next;
    notify();
  }

  function subscribe(fn) {
    subscribers.add(fn);
    return () => subscribers.delete(fn);
  }

  return {
    get: () => state,
    set,
    setEverywhere,
    reset,
    subscribe,
    beginGesture,
    endGesture,
    undo,
    redo,
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
  };
}
