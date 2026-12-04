const loading = new Map();

/** Carga un script externo una sola vez (sólo cuando se usa la función que lo necesita). */
export function loadScript(src) {
  if (!loading.has(src)) {
    loading.set(
      src,
      new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.async = true;
        script.onload = resolve;
        script.onerror = () => {
          loading.delete(src);
          reject(new Error('No se pudo cargar Google. ¿Hay conexión a internet?'));
        };
        document.head.append(script);
      }),
    );
  }
  return loading.get(src);
}
