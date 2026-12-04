let counter = 0;

/** Genera un id corto, único durante la sesión. */
export function uid(prefix = 'id') {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}`;
}
