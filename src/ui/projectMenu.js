import { h } from './dom.js';
import { createDriveMenu } from './driveMenu.js';

const button = (label, title, onClick) =>
  h('button', { type: 'button', class: 'btn btn--ghost btn--labeled', title, onClick }, label);

/** Pide confirmación antes de reemplazar un proyecto con contenido. */
export function replaceConfirmer(state) {
  return (action) => {
    const p = state.project.get();
    const empty = p.clips.length === 0 && Object.keys(p.assets).length === 0;
    return empty || window.confirm(`${action} reemplazará el proyecto actual. ¿Continuar?\n\nSi quieres conservarlo, primero usa "Guardar copia".`);
  };
}

/** Acciones de proyecto: nuevo, abrir, guardar una copia portable y (si está configurado) Google Drive. */
export function createProjectMenu({ state, session, drive }) {
  const confirmReplace = replaceConfirmer(state);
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

  return h(
    'div',
    { class: 'toolbar__group' },
    button('Nuevo', 'Empezar un proyecto vacío', () => confirmReplace('Crear un proyecto nuevo') && session.newProject()),
    button('Abrir', 'Abrir un proyecto guardado (.zip)', () => input.click()),
    button('Guardar copia', 'Descargar el proyecto con sus medios (.zip) para llevarlo a otro equipo', session.saveCopy),
    drive && createDriveMenu({ state, drive, confirmReplace }),
    input,
  );
}
