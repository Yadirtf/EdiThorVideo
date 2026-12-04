import { loadScript } from './scriptLoader.js';
import { DRIVE_SCOPE } from './googleConfig.js';

const GIS_URL = 'https://accounts.google.com/gsi/client';
const EXPIRY_MARGIN_MS = 60_000;

/**
 * Autorización con Google Identity Services (modelo de token, sin backend).
 * El token vive sólo en memoria y dura ~1 hora; pedir uno nuevo abre una ventana de Google,
 * por eso `getToken` sólo debe llamarse tras un clic del usuario.
 */
export function createGoogleAuth({ clientId, now = () => Date.now() }) {
  let client = null;
  let token = null;
  let expiresAt = 0;
  let pending = null; // { resolve, reject } de la petición en curso

  async function init() {
    if (client) return client;
    await loadScript(GIS_URL);
    client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      callback: (response) => {
        if (response.error) return pending?.reject(new Error(response.error_description || 'Permiso denegado'));
        token = response.access_token;
        expiresAt = now() + Number(response.expires_in ?? 3600) * 1000;
        pending?.resolve(token);
      },
      // Ventana cerrada o bloqueada por el navegador.
      error_callback: (error) => pending?.reject(new Error(error?.type === 'popup_failed_to_open' ? 'El navegador bloqueó la ventana de Google' : 'Se cerró la ventana de Google')),
    });
    return client;
  }

  const hasValidToken = () => Boolean(token) && now() < expiresAt - EXPIRY_MARGIN_MS;

  /** Token vigente o null (no abre ventanas). */
  const currentToken = () => (hasValidToken() ? token : null);

  /** Devuelve un token válido, pidiendo permiso al usuario si hace falta. */
  async function getToken() {
    if (hasValidToken()) return token;
    const tokenClient = await init();
    return new Promise((resolve, reject) => {
      pending = { resolve, reject };
      tokenClient.requestAccessToken(token ? { prompt: '' } : {});
    });
  }

  function signOut() {
    if (token) window.google?.accounts.oauth2.revoke(token);
    token = null;
    expiresAt = 0;
  }

  return { getToken, currentToken, hasValidToken, signOut };
}
