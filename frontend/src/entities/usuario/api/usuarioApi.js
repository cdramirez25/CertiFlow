import { adminAction, adminUpload } from '@/shared/api';

/** tipo: 'todos' | 'administradores' | 'usuarios'. La respuesta incluye `resumen` con los conteos globales. */
export const listar = ({ pagina, porPagina, busqueda, tipo }) =>
  adminAction('obtener_usuarios', { pagina, por_pagina: porPagina, busqueda, tipo });

export const agregar = (datos) => adminAction('agregar_usuario', { user_data: datos });
export const editar = (id, datos) => adminAction('editar_usuario', { user_id: id, user_data: datos });
export const eliminar = (id) => adminAction('eliminar_usuario', { user_id: id });
export const darAdmin = (id, codigo) => adminAction('dar_admin', { user_id: id, codigo });
export const quitarAdmin = (id) => adminAction('quitar_admin', { user_id: id });

/** Usuarios y eventos para la hoja de referencia del registro masivo. */
export const referencia = () => adminAction('obtener_usuarios_eventos_referencia');

export const subirArchivo = (archivo) => {
  const fd = new FormData();
  fd.append('archivo', archivo);
  return adminUpload('subir_usuarios_archivo', fd);
};
