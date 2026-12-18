import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Loader2, ArrowLeftRight, AlertTriangle, FileUp } from 'lucide-react';
import { Modal } from '@/shared/ui';
import { eventoApi } from '@/entities/evento';

const MAX_ARCHIVO = 200 * 1024; // un archivo de campos pesa menos de 1 KB; esto es un tope de seguridad

const TABS = [
  { id: 'evento', label: 'Desde otro evento' },
  { id: 'archivo', label: 'Desde un archivo' },
];

/**
 * Trae la configuración de campos al evento `evento` (destino), desde otro evento o desde un archivo
 * exportado. onApply({ origenId } | { config }) debe devolver true si salió bien (entonces se cierra).
 */
const TransferFieldsModal = ({ isOpen, evento, onClose, onApply }) => {
  const [tab, setTab] = useState('evento');
  const [fuentes, setFuentes] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [origenId, setOrigenId] = useState('');
  const [archivo, setArchivo] = useState(null); // { nombre, config }
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!isOpen || !evento) return;
    setTab('evento'); setOrigenId(''); setArchivo(null); setEnviando(false);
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
  const listo = tab === 'evento' ? origenId !== '' : archivo !== null;

  const elegirArchivo = async (e) => {
    const file = e.target.files[0];
    setArchivo(null);
    if (!file) return;
    if (file.size > MAX_ARCHIVO) { toast.error('El archivo es demasiado grande'); e.target.value = ''; return; }
    try {
      const config = JSON.parse(await file.text());
      if (config?.formato !== 'certiflow-campos' || !Array.isArray(config.campos) || config.campos.length === 0) throw new Error();
      setArchivo({ nombre: file.name, config });
    } catch {
      toast.error('Ese archivo no es una configuración de campos de CertiFlow');
      e.target.value = '';
    }
  };

  const enviar = async (e) => {
    e.preventDefault();
    if (!listo) return;
    setEnviando(true);
    const ok = await onApply(tab === 'evento' ? { origenId: Number(origenId) } : { config: archivo.config });
    setEnviando(false);
    if (ok) onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={enviando ? () => {} : onClose}
      title="Importar campos"
      icon={<ArrowLeftRight className="w-6 h-6 text-[#cf152d]" />}
      iconBg="bg-[#cf152d]/10"
    >
      <form onSubmit={enviar} className="space-y-4">
        <p className="text-sm text-gray-600">
          Trae la posición de los campos al evento <strong className="text-gray-900">{evento.nombre_evento}</strong>.
        </p>

        <div role="tablist" aria-label="Origen de los campos" className="flex rounded-lg bg-gray-100 p-1">
          {TABS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`h-9 flex-1 cursor-pointer rounded-md text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#cf152d] ${tab === id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'evento' ? (
          <div role="tabpanel">
            <label htmlFor="origen-evento" className="block text-sm font-medium text-gray-700 mb-2">Evento de origen</label>
            {cargando ? (
              <p className="flex items-center gap-2 text-sm text-gray-500"><Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />Cargando eventos…</p>
            ) : fuentes.length === 0 ? (
              <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-600">No hay otros eventos con campos configurados.</p>
            ) : (
              <select
                id="origen-evento"
                value={origenId}
                onChange={(e) => setOrigenId(e.target.value)}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-[#cf152d]/20 focus:border-[#cf152d]"
              >
                <option value="">Elige un evento…</option>
                {fuentes.map((f) => (
                  <option key={f.id} value={f.id}>{f.nombre_evento} · {f.campos_configurados} {parseInt(f.campos_configurados, 10) === 1 ? 'campo' : 'campos'}</option>
                ))}
              </select>
            )}
          </div>
        ) : (
          <div role="tabpanel">
            <label htmlFor="archivo-campos" className="block text-sm font-medium text-gray-700 mb-2">Archivo exportado (.json)</label>
            <input
              id="archivo-campos"
              type="file"
              accept=".json,application/json"
              onChange={elegirArchivo}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#cf152d]/20 focus:border-[#cf152d]"
            />
            {archivo && (
              <p className="mt-2 flex items-center gap-2 rounded-lg bg-green-50 p-2 text-sm text-green-700">
                <FileUp size={16} aria-hidden="true" />
                {archivo.nombre} · {archivo.config.campos.length} {archivo.config.campos.length === 1 ? 'campo' : 'campos'}
                {archivo.config.evento ? ` de «${archivo.config.evento}»` : ''}
              </p>
            )}
          </div>
        )}

        {camposActuales > 0 && (
          <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            Reemplazará los {camposActuales} {camposActuales === 1 ? 'campo' : 'campos'} que este evento ya tiene configurados.
          </p>
        )}

        <div className="flex space-x-3 pt-2">
          <button type="button" onClick={onClose} disabled={enviando} className="flex-1 px-4 py-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-50">Cancelar</button>
          <button type="submit" disabled={!listo || enviando} aria-busy={enviando} className="flex-1 px-4 py-3 bg-[#cf152d] text-white rounded-lg hover:bg-[#b01226] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2">
            {enviando ? (<><Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />Aplicando…</>) : 'Importar'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default TransferFieldsModal;
