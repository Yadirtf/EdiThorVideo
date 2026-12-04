import { h } from './dom.js';

const button = (label, title, onClick) =>
  h('button', { type: 'button', class: 'btn btn--ghost btn--labeled', title, onClick }, label);

/** Acciones de proyecto: nuevo, abrir y guardar una copia portable. */
export function createProjectMenu({ state, session }) {
  const input = h('input', {
    type: 'file',
    accept: '.zip,application/zip',
    hidden: true,
    onChange: async (e) => {
      const [file] = e.target.files;
      e.target.value = '';
      if (file && confirmReplace('Abrir este proyecto')) await session.openFile(file);
    },
  });

  const hasContent = () => {
    const p = state.project.get();
    return p.clips.length > 0 || Object.keys(p.assets).length > 0;
  };
  const confirmReplace = (action) =>
    !hasContent() || window.confirm(`${action} reemplazará el proyecto actual. ¿Continuar?\n\nSi quieres conservarlo, primero usa "Guardar copia".`);

  return h(
    'div',
    { class: 'toolbar__group' },
    button('Nuevo', 'Empezar un proyecto vacío', () => confirmReplace('Crear un proyecto nuevo') && session.newProject()),
    button('Abrir', 'Abrir un proyecto guardado (.zip)', () => input.click()),
    button('Guardar copia', 'Descargar el proyecto con sus medios (.zip) para llevarlo a otro equipo', session.saveCopy),
    input,
  );
}
