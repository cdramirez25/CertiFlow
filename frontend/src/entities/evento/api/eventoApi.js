import { adminAction, adminUpload } from '@/shared/api';

/** estado: 'todos' | 'listos' | 'pendientes'. La respuesta incluye `resumen` con los conteos globales. */
export const listar = ({ pagina, porPagina, busqueda, estado }) =>
  adminAction('obtener_eventos', { pagina, por_pagina: porPagina, busqueda, estado });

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

/** Duplica un evento: copia su nombre (con prefijo) y una copia física de la imagen. */
export const duplicar = (id, { nombre = '', copiarCampos = true } = {}) =>
  adminAction('duplicar_evento', { evento_id: id, nombre, copiar_campos: copiarCampos });

/** Configuración de campos en formato portable (se guarda como archivo .json). */
export const exportarCampos = (id) => adminAction('exportar_campos_evento', { evento_id: id });
/** Reemplaza los campos del evento con los de un archivo exportado. */
export const importarCampos = (id, config) => adminAction('importar_campos_evento', { evento_id: id, config });
/** Copia los campos de un evento a otro (reemplaza los del destino). */
export const copiarCampos = (origenId, destinoId) =>
  adminAction('copiar_campos_evento', { origen_id: origenId, destino_id: destinoId });
