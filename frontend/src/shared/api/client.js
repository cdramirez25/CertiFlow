import Config from '../config/api.js';
import { getToken, clearSession } from '../lib/session.js';

/** La sesión del usuario expiró o dejó de ser válida (el cliente ya la limpió). */
export class SessionExpiredError extends Error {
  constructor() {
    super('La sesión expiró. Inicia sesión nuevamente.');
    this.name = 'SessionExpiredError';
  }
}

function expireSession() {
  clearSession();
  if (typeof window !== 'undefined' && window.location.pathname !== '/') window.location.href = '/';
}

/**
 * Único lugar donde se hace fetch a la API: agrega "Authorization: Bearer <token>" y, si el
 * servidor rechaza el token (estados de `expireOn`), cierra la sesión y manda al login.
 * Devuelve la Response sin leer.
 */
export async function apiRequest(url, { method = 'GET', headers = {}, body, auth = true, expireOn = [401] } = {}) {
  const token = auth ? getToken() : null;
  const res = await fetch(url, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body,
  });
  if (token && expireOn.includes(res.status)) {
    expireSession();
    throw new SessionExpiredError();
  }
  return res;
}

export async function postJson(url, payload, options = {}) {
  const res = await apiRequest(url, {
    ...options,
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

/** Acción del panel de administración: POST admin.php {action, ...payload} */
export function adminAction(action, payload = {}) {
  return postJson(Config.getAdminUrl(), { action, ...payload }, { expireOn: [401, 403] });
}

/** Acción del panel que sube archivos (multipart/form-data). */
export async function adminUpload(action, formData) {
  formData.append('action', action);
  const res = await apiRequest(Config.getAdminUrl(), { method: 'POST', body: formData, expireOn: [401, 403] });
  return res.json();
}

/** Descarga un archivo binario (PDF). Lanza Error con el mensaje del servidor si falla. */
export async function downloadBlob(url, options = {}) {
  const res = await apiRequest(url, options);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'No se pudo descargar el archivo');
  }
  return res.blob();
}
