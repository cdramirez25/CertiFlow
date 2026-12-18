import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Loader2, ArrowLeftRight, AlertTriangle } from 'lucide-react';
import { Modal } from '@/shared/ui';
import { eventoApi } from '@/entities/evento';

/**
 * Copia la posición de los campos de otro evento al evento `evento` (el destino).
 * onApply(origenId) debe devolver true si salió bien (entonces se cierra).
 */
const TransferFieldsModal = ({ isOpen, evento, onClose, onApply }) => {
  const [fuentes, setFuentes] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [origenId, setOrigenId] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!isOpen || !evento) return;
    setOrigenId(''); setEnviando(false);
    let activo = true;
    setCargando(true);
    // Solo los eventos "listos" tienen campos que copiar
    eventoApi.listar({ pagina: 1, porPagina: 100, busqueda: '', estado: 'listos' })
      .then((data) => { if (activo && data.success) setFuentes(data.eventos.filter((e) => e.id !== evento.id)); })
      .catch(() => { if (activo) toast.error('No se pudieron cargar los eventos'); })
      .finally(() => { if (activo) setCargando(false); });
    return () => { activo = false; };
  }, [isOpen, evento]);

  if (!evento) return null;
  const camposActuales = parseInt(evento.campos_configurados || 0, 10);

  const enviar = async (e) => {
    e.preventDefault();
    if (origenId === '') return;
    setEnviando(true);
    const ok = await onApply(Number(origenId));
    setEnviando(false);
    if (ok) onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={enviando ? () => {} : onClose}
      title="Copiar campos"
      icon={<ArrowLeftRight className="w-6 h-6 text-[#cf152d]" />}
      iconBg="bg-[#cf152d]/10"
    >
      <form onSubmit={enviar} className="space-y-4">
        <p className="text-sm text-gray-600">
          Copia la posición de los campos de otro evento a <strong className="text-gray-900">{evento.nombre_evento}</strong>.
        </p>

        <div>
          <label htmlFor="origen-evento" className="block text-sm font-medium text-gray-700 mb-2">Copiar desde</label>
          {cargando ? (
            <p className="flex items-center gap-2 text-sm text-gray-500"><Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />Cargando eventos…</p>
          ) : fuentes.length === 0 ? (
            <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-600">No hay otros eventos con campos configurados.</p>
          ) : (
            <select
              id="origen-evento"
              value={origenId}
              onChange={(e) => setOrigenId(e.target.value)}
              autoFocus
              className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-[#cf152d]/20 focus:border-[#cf152d]"
            >
              <option value="">Elige un evento…</option>
              {fuentes.map((f) => (
                <option key={f.id} value={f.id}>{f.nombre_evento} · {f.campos_configurados} {parseInt(f.campos_configurados, 10) === 1 ? 'campo' : 'campos'}</option>
              ))}
            </select>
          )}
        </div>

        {camposActuales > 0 && (
          <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            Reemplazará los {camposActuales} {camposActuales === 1 ? 'campo' : 'campos'} que este evento ya tiene configurados.
          </p>
        )}

        <div className="flex space-x-3 pt-2">
          <button type="button" onClick={onClose} disabled={enviando} className="flex-1 px-4 py-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-50">Cancelar</button>
          <button type="submit" disabled={origenId === '' || enviando} aria-busy={enviando} className="flex-1 px-4 py-3 bg-[#cf152d] text-white rounded-lg hover:bg-[#b01226] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2">
            {enviando ? (<><Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />Copiando…</>) : 'Copiar'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default TransferFieldsModal;
