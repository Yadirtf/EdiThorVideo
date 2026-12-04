import { h } from './dom.js';

const LABELS = {
  off: 'Google Drive',
  pending: 'Drive: cambios por subir…',
  syncing: 'Drive: sincronizando…',
  synced: 'Drive: sincronizado',
  reconnect: 'Drive: reconectar',
  error: 'Drive: error',
};

const timeOf = (date) => date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** Menú de Google Drive (sólo se muestra si la app tiene credenciales de Google configuradas). */
export function createDriveMenu({ state, drive, confirmReplace }) {
  const summary = h('summary', { class: 'btn btn--ghost btn--labeled drive-menu__summary' }, h('span', { class: 'drive-menu__dot' }), h('span', { class: 'drive-menu__label' }, LABELS.off));
  const details = h('details', { class: 'drive-menu is-off' });
  const item = (label, title, onClick) =>
    h('button', { type: 'button', class: 'drive-menu__item', title, onClick: () => { details.open = false; onClick(); } }, label);

  const reconnect = item('Reconectar con Google', 'El permiso de Google dura una hora; vuelve a conectarte para seguir sincronizando', drive.reconnect);
  const unlink = item('Dejar de sincronizar', 'Los cambios seguirán guardándose sólo en este navegador', drive.unlink);
  const save = item('Guardar en Drive', 'Sube el proyecto y sus medios a la carpeta "EdiThor Video" y sincroniza cada cambio', drive.saveToDrive);
  const detail = h('p', { class: 'drive-menu__detail' });

  details.append(
    summary,
    h(
      'div',
      { class: 'drive-menu__panel' },
      detail,
      item('Importar medios desde Drive', 'Elige videos, audios o imágenes de tu Google Drive', drive.importMedia),
      save,
      item('Abrir proyecto de Drive', 'Continúa un proyecto guardado en Drive (también desde otro equipo)', () => confirmReplace('Abrir un proyecto de Drive') && drive.openFromDrive()),
      reconnect,
      unlink,
    ),
  );

  state.events.on('drive-status', ({ status, linked, at, detail: text, error }) => {
    details.className = `drive-menu is-${status}`;
    summary.querySelector('.drive-menu__label').textContent = status === 'synced' && at ? `${LABELS.synced} ${timeOf(at)}` : LABELS[status];
    detail.textContent = text ?? (error ? error.message : linked ? 'Cada cambio se guarda en tu Drive.' : 'Tus cambios se guardan en este navegador.');
    reconnect.hidden = status !== 'reconnect' && status !== 'error';
    unlink.hidden = !linked;
    save.textContent = linked ? 'Sincronizar ahora' : 'Guardar en Drive';
  });
  reconnect.hidden = true;
  unlink.hidden = true;
  return details;
}
