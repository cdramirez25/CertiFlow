import { Config, adminAction, adminUpload, downloadBlob } from '@/shared/api';

export const deUsuario = (userId) => adminAction('obtener_participaciones_usuario', { user_id: userId });

export const agregar = ({ userId, eventoId, nroCertificado, estadoPago }) =>
  adminAction('agregar_participacion', {
    user_id: userId,
    evento_id: eventoId,
    nro_certificado: nroCertificado,
    estado_pago: estadoPago,
  });

export const editar = ({ id, nroCertificado, estadoPago }) =>
  adminAction('editar_participacion', { participacion_id: id, nro_certificado: nroCertificado, estado_pago: estadoPago });

export const eliminar = (id) => adminAction('eliminar_participacion', { participacion_id: id });

export const subirArchivo = (archivo) => {
  const fd = new FormData();
  fd.append('archivo', archivo);
  return adminUpload('subir_participaciones_archivo', fd);
};

/** PDF del certificado de cualquier usuario (solo administradores). */
export const descargarPdf = ({ userId, eventoId, nroCertificado }) => {
  const q = new URLSearchParams({ userId, eventoId, certificateId: nroCertificado });
  return downloadBlob(`${Config.getAdminDownloadUrl()}?${q}`, { expireOn: [401, 403] });
};
