/**
 * Llamadas REST mínimas a Google Drive v3 (fetch/XHR, sin la librería gapi.client).
 * Todas reciben el token de acceso; no guardan estado.
 */
const API = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const FOLDER_MIME = 'application/vnd.google-apps.folder';

async function request(url, token, init = {}) {
  const response = await fetch(url, { ...init, headers: { Authorization: `Bearer ${token}`, ...init.headers } });
  if (!response.ok) throw await driveError(response);
  return response;
}

async function driveError(response) {
  let message = `Google Drive respondió ${response.status}`;
  try {
    message = (await response.json()).error?.message ?? message;
  } catch {
    /* respuesta sin JSON */
  }
  const error = new Error(message);
  error.status = response.status;
  return error;
}

/** Descarga el contenido de un archivo como Blob, informando el progreso (0..1). */
export async function downloadFile(token, fileId, { onProgress, size = 0 } = {}) {
  const response = await request(`${API}/${encodeURIComponent(fileId)}?alt=media&supportsAllDrives=true`, token);
  const total = Number(response.headers.get('Content-Length')) || size;
  const reader = response.body.getReader();
  const chunks = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    if (total) onProgress?.(loaded / total);
  }
  return new Blob(chunks, { type: response.headers.get('Content-Type') ?? '' });
}

export async function getMetadata(token, fileId) {
  const url = `${API}/${encodeURIComponent(fileId)}?fields=id,name,mimeType,size,trashed&supportsAllDrives=true`;
  return (await request(url, token)).json();
}

/** Busca (o crea) la carpeta de la app en la raíz de Drive. */
export async function ensureFolder(token, name) {
  const q = `name = '${name.replace(/'/g, "\\'")}' and mimeType = '${FOLDER_MIME}' and trashed = false`;
  const found = await (await request(`${API}?q=${encodeURIComponent(q)}&fields=files(id)&spaces=drive`, token)).json();
  if (found.files?.length) return found.files[0].id;
  const created = await request(`${API}?fields=id`, token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, mimeType: FOLDER_MIME }),
  });
  return (await created.json()).id;
}

function putWithProgress(url, blob, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onload = () => (xhr.status < 300 ? resolve(JSON.parse(xhr.responseText)) : reject(new Error(`Subida fallida (${xhr.status})`)));
    xhr.onerror = () => reject(new Error('Se perdió la conexión durante la subida'));
    xhr.send(blob);
  });
}

/**
 * Sube un archivo con subida reanudable (apta para videos grandes).
 * Con `fileId` reemplaza el contenido de un archivo existente.
 */
export async function uploadFile(token, { blob, name, mimeType, parentId, fileId, onProgress }) {
  const metadata = fileId ? {} : { name, mimeType, ...(parentId ? { parents: [parentId] } : {}) };
  const url = fileId ? `${UPLOAD}/${encodeURIComponent(fileId)}?uploadType=resumable` : `${UPLOAD}?uploadType=resumable`;
  const session = await request(`${url}&fields=id,name`, token, {
    method: fileId ? 'PATCH' : 'POST',
    headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': mimeType || 'application/octet-stream' },
    body: JSON.stringify(metadata),
  });
  const location = session.headers.get('Location');
  if (!location) throw new Error('Google Drive no devolvió la dirección de subida');
  return putWithProgress(location, blob, onProgress);
}
