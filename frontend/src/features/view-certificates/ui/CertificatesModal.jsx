import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Download, AlertTriangle, FileText } from 'lucide-react';
import { Modal } from '@/shared/ui';
import { listarMios, descargarMio } from '@/entities/certificado';

const CERTS_POR_PAGINA = 2;

/** Lista los certificados del usuario con sesión iniciada y permite descargar los pagados. */
const CertificatesModal = ({ isOpen, onClose }) => {
  const [certificados, setCertificados] = useState([]);
  const [pagina, setPagina] = useState(1);
  const certPorPagina = CERTS_POR_PAGINA;

  // Al abrirse pide los certificados al servidor (que los saca del token, no de un id del cliente)
  useEffect(() => {
    if (!isOpen) return;
    let activo = true;
    (async () => {
      try {
        const data = await listarMios();
        if (activo) { setCertificados(data.success && data.certificados?.length > 0 ? data.certificados : []); setPagina(1); }
      } catch { toast.error('Error al obtener certificados. Intenta nuevamente.'); }
    })();
    return () => { activo = false; };
  }, [isOpen]);

  const handleDescargar = async (nroCertificado, eventoId) => {
    const cert = certificados.find((c) => c.nro_certificado === nroCertificado && c.evento_id === eventoId);
    if (!cert) { toast.error('No se pudo obtener información del certificado'); return; }
    if (cert.estado_pago !== 'pagado') { toast.warning('Este certificado tiene pago pendiente. No se puede descargar.'); return; }
    toast.info('Generando certificado...');
    try {
      const blob = await descargarMio({ eventoId, nroCertificado });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `certificado_${cert.nombre_evento.replace(/\s+/g, '_')}_${nroCertificado}.pdf`;
      document.body.appendChild(link); link.click(); document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
      toast.success(`Certificado del evento ${cert.nombre_evento} descargado exitosamente`);
    } catch (error) { toast.error(error.message || 'Error al descargar el certificado'); }
  };

  const totalPaginas = Math.ceil(certificados.length / certPorPagina);
  const inicio = (pagina - 1) * certPorPagina;
  const certsPagina = certificados.slice(inicio, inicio + certPorPagina);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Mis Certificados"
      icon={<FileText className="w-6 h-6 text-[#cf152d]" />}
      maxWidth="max-w-2xl"
      backdrop="bg-white/30"
      zIndex="z-[9999]"
    >
      {certificados.length === 0 ? (
        <div className="text-center py-8">
          <svg className="w-16 h-16 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
          <p className="text-gray-600">No se encuentra con certificados</p>
        </div>
      ) : (
        <div className="space-y-4">
          {certsPagina.map((cert) => (
            <div key={cert.nro_certificado} className="border border-gray-200 rounded-lg p-4 flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center space-x-2 mb-2">
                  <div className="w-8 h-8 bg-[#cf152d]/10 rounded-lg flex items-center justify-center flex-shrink-0">
                    <svg className="w-4 h-4 text-[#cf152d]" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" /></svg>
                  </div>
                  <h4 className="font-medium text-gray-900">{cert.nombre_evento}</h4>
                </div>
                <p className="text-sm text-gray-600 ml-10">Nro: <span className="font-medium text-gray-900">{cert.nro_certificado}</span></p>
              </div>
              <div className="ml-4 flex-shrink-0">
                {cert.estado_pago === 'pagado' ? (
                  <button onClick={() => handleDescargar(cert.nro_certificado, cert.evento_id)} className="flex items-center space-x-2 bg-[#cf152d] text-white px-4 py-2 rounded-lg hover:bg-[#cf152d]/90 transition-colors cursor-pointer text-sm">
                    <Download className="w-4 h-4" /><span>Descargar</span>
                  </button>
                ) : (
                  <div className="flex items-center space-x-2 text-orange-600 text-sm bg-orange-50 px-3 py-2 rounded-lg">
                    <AlertTriangle className="w-4 h-4" /><span>Pago Pendiente</span>
                  </div>
                )}
              </div>
            </div>
          ))}

          {totalPaginas > 1 && (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
              <p className="text-sm text-gray-600">Mostrando {inicio + 1}–{Math.min(inicio + certPorPagina, certificados.length)} de {certificados.length}</p>
              <div className="flex items-center space-x-2">
                <button onClick={() => setPagina((p) => Math.max(1, p - 1))} disabled={pagina === 1} className="px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer">Anterior</button>
                {Array.from({ length: totalPaginas }, (_, i) => i + 1).map((p) => (
                  <button key={p} onClick={() => setPagina(p)} className={`px-3 py-2 text-sm rounded-lg ${p === pagina ? 'bg-[#cf152d] text-white' : 'border border-gray-300 hover:bg-gray-50 cursor-pointer'}`}>{p}</button>
                ))}
                <button onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))} disabled={pagina === totalPaginas} className="px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer">Siguiente</button>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
};

export default CertificatesModal;
