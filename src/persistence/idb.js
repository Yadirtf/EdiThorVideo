/** Envoltorio mínimo de IndexedDB con promesas. */
const done = (request) =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

export function openDatabase(name, version, stores) {
  const request = indexedDB.open(name, version);
  request.onupgradeneeded = () => {
    for (const store of stores) {
      if (!request.result.objectStoreNames.contains(store)) request.result.createObjectStore(store);
    }
  };
  return done(request).then((db) => {
    const run = (store, mode, fn) => {
      const tx = db.transaction(store, mode);
      const result = done(fn(tx.objectStore(store)));
      return new Promise((resolve, reject) => {
        tx.oncomplete = () => resolve(result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error ?? new Error('Transacción cancelada'));
      });
    };
    return {
      get: (store, key) => run(store, 'readonly', (s) => s.get(key)),
      put: (store, key, value) => run(store, 'readwrite', (s) => s.put(value, key)),
      delete: (store, key) => run(store, 'readwrite', (s) => s.delete(key)),
      keys: (store) => run(store, 'readonly', (s) => s.getAllKeys()),
      clear: (store) => run(store, 'readwrite', (s) => s.clear()),
    };
  });
}
