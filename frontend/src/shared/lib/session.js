/**
 * Sesión del navegador: guarda el token que entrega el backend.
 *
 *  - Estudiante, o administrador antes de verificar su código -> sessionStorage (solo esta pestaña).
 *  - Administrador con código verificado -> localStorage "adminSession" (dura hasta que el token expire
 *    o cierre sesión). Además se deja una cookie SIN token para que Astro pueda proteger /admin-panel.
 *
 * El token firmado es lo que el servidor valida; lo demás (user, isAdmin) es solo para dibujar la interfaz.
 */
const ADMIN_KEY = 'adminSession';
const AUTH_KEY = 'certiflow.auth';

export function setAuthToken(token) {
  sessionStorage.setItem(AUTH_KEY, token);
}

export function getAdminSession() {
  try {
    const s = JSON.parse(localStorage.getItem(ADMIN_KEY));
    return s?.isAdmin && s?.adminVerified && s?.token ? s : null;
  } catch {
    return null;
  }
}

/** Token que se manda en cada petición (el de esta pestaña tiene prioridad sobre el de admin guardado). */
export function getToken() {
  return sessionStorage.getItem(AUTH_KEY) || getAdminSession()?.token || null;
}

export function saveAdminSession(user, token) {
  const data = { user, isAdmin: true, adminVerified: true, timestamp: new Date().toISOString() };
  localStorage.setItem(ADMIN_KEY, JSON.stringify({ ...data, token }));
  // Cookie para el guard de Astro (nunca lleva el token)
  document.cookie = `${ADMIN_KEY}=${encodeURIComponent(JSON.stringify(data))}; path=/; max-age=28800; SameSite=Strict`;
  sessionStorage.removeItem(AUTH_KEY); // ya no hace falta el token "pendiente"
}

export function clearSession() {
  sessionStorage.removeItem(AUTH_KEY);
  localStorage.removeItem(ADMIN_KEY);
  document.cookie = `${ADMIN_KEY}=; path=/; max-age=0; SameSite=Strict`;
}
