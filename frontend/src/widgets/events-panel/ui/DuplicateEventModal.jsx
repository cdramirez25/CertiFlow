import React, { useState, useEffect } from 'react';
import { Copy, Loader2, ImageIcon } from 'lucide-react';
import { Modal } from '@/shared/ui';

/**
 * Duplica un evento: nombre editable + copia independiente de la imagen.
 * onSubmit({ nombre, copiarCampos }) debe devolver true si salió bien (entonces se cierra).
 */
const DuplicateEventModal = ({ isOpen, evento, onClose, onSubmit }) => {
  const [nombre, setNombre] = useState('');
  const [copiarCampos, setCopiarCampos] = useState(true);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (isOpen && evento) {
      setNombre(`Copia de ${evento.nombre_evento}`);
      setCopiarCampos(true);
      setEnviando(false);
    }
  }, [isOpen, evento]);

  if (!evento) return null;
  const tieneImagen = !!evento.imagen_certificado;
  const campos = parseInt(evento.campos_configurados || 0, 10);

  const enviar = async (e) => {
    e.preventDefault();
    setEnviando(true);
    const ok = await onSubmit({ nombre: nombre.trim(), copiarCampos: copiarCampos && campos > 0 });
    setEnviando(false);
    if (ok) onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={enviando ? () => {} : onClose}
      title="Duplicar evento"
      icon={<Copy className="w-6 h-6 text-[#cf152d]" />}
      iconBg="bg-[#cf152d]/10"
    >
      <form onSubmit={enviar} className="space-y-4">
        <div>
          <label htmlFor="dup-nombre" className="block text-sm font-medium text-gray-700 mb-2">Nombre del nuevo evento</label>
          <input
            id="dup-nombre"
            type="text"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            maxLength={200}
            required
            autoFocus
            autoComplete="off"
            className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#cf152d]/20 focus:border-[#cf152d] transition-all duration-200"
          />
        </div>

        <div className="rounded-xl border border-gray-200 p-4 space-y-3 text-sm">
          <p className="flex items-start gap-2 text-gray-700">
            <ImageIcon size={18} className="mt-0.5 shrink-0 text-gray-400" aria-hidden="true" />
            {tieneImagen
              ? 'Se hace una copia de la imagen del certificado. Cada evento queda con su propio archivo: cambiar o quitar la imagen de uno no afecta al otro.'
              : 'Este evento no tiene imagen, así que la copia tampoco la tendrá.'}
          </p>

          {tieneImagen && campos > 0 && (
            <label className="flex cursor-pointer items-start gap-3 text-gray-700">
              <input
                type="checkbox"
                checked={copiarCampos}
                onChange={(e) => setCopiarCampos(e.target.checked)}
                className="mt-0.5 size-4 shrink-0 cursor-pointer accent-[#cf152d]"
              />
              <span>Copiar también la posición de los {campos} {campos === 1 ? 'campo' : 'campos'}</span>
            </label>
          )}

          <p className="text-gray-500">Los participantes no se copian.</p>
        </div>

        <div className="flex space-x-3 pt-2">
          <button type="button" onClick={onClose} disabled={enviando} className="flex-1 px-4 py-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-50">Cancelar</button>
          <button type="submit" disabled={enviando || !nombre.trim()} aria-busy={enviando} className="flex-1 px-4 py-3 bg-[#cf152d] text-white rounded-lg hover:bg-[#b01226] transition-colors cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2">
            {enviando ? (<><Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />Duplicando…</>) : 'Duplicar'}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default DuplicateEventModal;
