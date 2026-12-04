/**
 * Credenciales públicas de Google (no son secretos: van en el navegador).
 * Se leen de variables de entorno de Vite; si falta alguna, la integración con Drive se oculta.
 */
const env = import.meta.env ?? {};

export const googleConfig = {
  clientId: env.VITE_GOOGLE_CLIENT_ID ?? '',
  apiKey: env.VITE_GOOGLE_API_KEY ?? '',
  appId: env.VITE_GOOGLE_APP_ID ?? '',
};

/** Permiso mínimo: sólo los archivos que el usuario elige o que crea la app. */
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

export const isDriveConfigured = (config = googleConfig) => Boolean(config.clientId && config.apiKey && config.appId);
