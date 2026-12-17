import { adminAction, adminUpload } from '@/shared/api';

export const listar = ({ pagina, porPagina }) =>
  adminAction('obtener_eventos', { pagina, por_pagina: porPagina });

/** Crea (sin id) o edita (con id) un evento; la imagen es opcional. */
export const guardar = ({ id = null, nombre, imagen = null }) => {
  const fd = new FormData();
  fd.append('evento_data[nombre_evento]', nombre);
  if (id !== null) fd.append('evento_id', id);
  if (imagen instanceof File) fd.append('imagen', imagen);
  return adminUpload(id === null ? 'agregar_evento' : 'editar_evento', fd);
};

export const eliminar = (id) => adminAction('eliminar_evento', { evento_id: id });
export const quitarImagen = (id) => adminAction('eliminar_imagen_evento', { evento_id: id });

// Campos (posición del texto sobre la imagen del certificado)
export const obtenerCampos = (eventoId) => adminAction('obtener_campos_evento', { evento_id: eventoId });
export const guardarCampos = (eventoId, campos) =>
  adminAction('guardar_campos_evento', { evento_id: eventoId, campos });
export const eliminarCampo = (eventoId, campo) =>
  adminAction('eliminar_campo_evento', { evento_id: eventoId, campo });
