import { h } from './dom.js';
import { downloadBlob } from '../export/download.js';

/** Diálogo modal de exportación con barra de progreso y cancelación. */
export function createExportDialog({ state, commands }) {
  const bar = h('div', { class: 'progress__bar' });
  const status = h('p', { class: 'dialog__status' });
  const cancelBtn = h('button', { class: 'btn', type: 'button' }, 'Cancelar');
  const dialog = h(
    'dialog',
    { class: 'dialog' },
    h('h2', {}, 'Exportando video'),
    h('div', { class: 'progress' }, bar),
    status,
    h('div', { class: 'dialog__actions' }, cancelBtn),
  );
  dialog.addEventListener('cancel', (e) => e.preventDefault());
  document.body.append(dialog);

  const setExporting = (exporting) => state.ui.set((s) => ({ ...s, exporting }));

  async function run() {
    const project = state.project.get();
    const controller = new AbortController();
    cancelBtn.onclick = () => controller.abort();
    bar.style.width = '0%';
    status.textContent = 'Preparando…';
    dialog.showModal();
    setExporting(true);
    const startedAt = performance.now();
    try {
      // Carga diferida: el motor de exportación (WebCodecs + muxer) sólo se descarga al exportar.
      const { exportProject } = await import('../export/exporter.js');
      const { blob, extension } = await exportProject(project, {
        signal: controller.signal,
        onProgress: (p) => {
          bar.style.width = `${(p * 100).toFixed(1)}%`;
          status.textContent = `Renderizando… ${Math.round(p * 100)}%`;
        },
      });
      const seconds = ((performance.now() - startedAt) / 1000).toFixed(1);
      downloadBlob(blob, `edithor-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}${extension}`);
      commands.notify(`Exportado en ${seconds}s (${(blob.size / 1e6).toFixed(1)} MB)`, 'success');
    } catch (error) {
      if (error.name !== 'AbortError') commands.notify(`Error al exportar: ${error.message}`, 'error');
    } finally {
      setExporting(false);
      dialog.close();
    }
  }

  return { open: run };
}
