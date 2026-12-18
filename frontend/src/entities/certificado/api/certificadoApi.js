import { Config, postJson, downloadBlob } from '@/shared/api';

/** Certificados del usuario con sesión iniciada (el servidor los saca del token). */
export const listarMios = () => postJson(Config.getCertificadosUrl(), {});

/** PDF de uno de MIS certificados. */
export const descargarMio = ({ eventoId, nroCertificado }) => {
  const q = new URLSearchParams({ eventoId, certificateId: nroCertificado });
  return downloadBlob(`${Config.getDownloadUrl()}?${q}`);
};
