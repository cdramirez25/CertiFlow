import { Config, postJson, adminAction } from '@/shared/api';

/** Contraseña: devuelve { success, user, token } (token "pendiente" si el usuario es admin). */
export const login = (usuario, contrasena) =>
  postJson(Config.getLoginUrl(), { usuario, contrasena }, { auth: false });

/** Segundo paso del admin: canjea el token pendiente + código por el token de administrador. */
export const verificarCodigoAdmin = (codigo) => adminAction('verificar_codigo_admin', { codigo });
