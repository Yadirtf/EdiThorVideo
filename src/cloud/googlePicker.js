import { loadScript } from './scriptLoader.js';

const API_URL = 'https://apis.google.com/js/api.js';

let pickerReady = null;
function loadPicker() {
  pickerReady ??= loadScript(API_URL).then(() => new Promise((resolve) => window.gapi.load('picker', resolve)));
  return pickerReady;
}

/**
 * Abre el selector de archivos de Google Drive y devuelve `[{ id, name, mimeType, sizeBytes }]`
 * (vacío si el usuario cancela). Con el permiso `drive.file`, elegir un archivo aquí
 * es lo que da acceso a la app a ese archivo.
 */
export async function pickDriveFiles({ token, apiKey, appId, mimeTypes, multiselect = false, title }) {
  await loadPicker();
  const { picker } = window.google;
  const view = new picker.DocsView(picker.ViewId.DOCS).setIncludeFolders(true).setMimeTypes(mimeTypes.join(','));
  return new Promise((resolve) => {
    const builder = new picker.PickerBuilder()
      .setOAuthToken(token)
      .setDeveloperKey(apiKey)
      .setAppId(appId)
      .setTitle(title)
      .setLocale('es')
      .addView(view)
      .setCallback((data) => {
        if (data.action === picker.Action.PICKED) {
          resolve(data.docs.map((d) => ({ id: d.id, name: d.name, mimeType: d.mimeType, sizeBytes: Number(d.sizeBytes ?? 0) })));
        } else if (data.action === picker.Action.CANCEL) {
          resolve([]);
        }
      });
    if (multiselect) builder.enableFeature(picker.Feature.MULTISELECT_ENABLED);
    builder.build().setVisible(true);
  });
}
