import React, { useState } from 'react';
import { Config } from '@/shared/api';
import { ActionsMenu } from '@/shared/ui';
import { Edit, Eye, ImageOff, ImageMinus, Trash2, Settings, Upload, Users, CheckCircle, AlertTriangle, Copy, ArrowLeftRight } from 'lucide-react';

/** Estado del evento: define la insignia y cuál es la siguiente acción recomendada. */
const estadoDe = (tieneImagen, campos) => {
  if (!tieneImagen) return { listo: false, texto: 'Falta la imagen' };
  if (campos === 0) return { listo: false, texto: 'Faltan los campos' };
  return { listo: true, texto: `Listo · ${campos} ${campos === 1 ? 'campo' : 'campos'}` };
};

const btnBase = 'flex h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cf152d]';

const EventCard = ({ ev, onEdit, onDuplicar, onVerImagen, onCampos, onCopiarCampos, onParticipantes, onQuitarImagen, onEliminar }) => {
  const [imagenRota, setImagenRota] = useState(false);
  const tieneImagen = !!ev.imagen_certificado;
  const campos = parseInt(ev.campos_configurados || 0, 10);
  const participantes = parseInt(ev.participantes || 0, 10);
  const estado = estadoDe(tieneImagen, campos);

  const menu = [
    { label: 'Editar evento', icon: Edit, onClick: () => onEdit(ev) },
    { label: 'Ver participantes', icon: Users, onClick: () => onParticipantes(ev) },
    { label: 'Duplicar evento', icon: Copy, onClick: () => onDuplicar(ev) },
    tieneImagen && { label: 'Ver imagen', icon: Eye, onClick: () => onVerImagen(ev) },
    tieneImagen && { label: 'Quitar imagen', icon: ImageMinus, onClick: () => onQuitarImagen(ev) },
    {
      label: 'Copiar campos de otro evento…',
      icon: ArrowLeftRight,
      onClick: () => onCopiarCampos(ev),
      separatorBefore: true,
      disabled: !tieneImagen,
      hint: !tieneImagen ? 'Sube la imagen del certificado primero' : undefined,
    },
    {
      label: 'Eliminar evento',
      icon: Trash2,
      onClick: () => onEliminar(ev),
      danger: true,
      separatorBefore: true,
      disabled: participantes > 0,
      hint: participantes > 0 ? `Tiene ${participantes} ${participantes === 1 ? 'participante' : 'participantes'}: quítalos primero` : undefined,
    },
  ].filter(Boolean);

  return (
    <li className="flex flex-col rounded-xl border border-gray-200 bg-white shadow-sm">
      {/* Miniatura del certificado */}
      {tieneImagen && !imagenRota ? (
        <button
          type="button"
          onClick={() => onVerImagen(ev)}
          aria-label={`Ver la imagen del certificado de ${ev.nombre_evento}`}
          className="group relative block aspect-[3/2] w-full cursor-zoom-in overflow-hidden rounded-t-xl bg-gray-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#cf152d]"
        >
          <img
            src={Config.getCertificatesImageUrl(ev.imagen_certificado)}
            alt=""
            loading="lazy"
            onError={() => setImagenRota(true)}
            className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
        </button>
      ) : (
        <div className="flex aspect-[3/2] w-full flex-col items-center justify-center gap-2 rounded-t-xl bg-gray-50 text-gray-400">
          <ImageOff size={28} aria-hidden="true" />
          <span className="text-sm">{tieneImagen ? 'No se pudo cargar la imagen' : 'Sin imagen del certificado'}</span>
        </div>
      )}

      <div className="flex flex-1 flex-col p-4">
        <h3 className="truncate text-base font-semibold text-gray-900" title={ev.nombre_evento}>{ev.nombre_evento}</h3>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${estado.listo ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>
            {estado.listo ? <CheckCircle size={12} aria-hidden="true" /> : <AlertTriangle size={12} aria-hidden="true" />}
            {estado.texto}
          </span>
          {participantes > 0 ? (
            <button
              type="button"
              onClick={() => onParticipantes(ev)}
              title="Ver participantes"
              className="inline-flex cursor-pointer items-center gap-1 rounded text-sm text-gray-600 underline-offset-2 transition-colors hover:text-[#cf152d] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cf152d]"
            >
              <Users size={14} aria-hidden="true" />
              {participantes} {participantes === 1 ? 'participante' : 'participantes'}
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 text-sm text-gray-500">
              <Users size={14} aria-hidden="true" />
              0 participantes
            </span>
          )}
        </div>

        <div className="mt-4 flex items-center gap-2 pt-1">
          {!tieneImagen ? (
            <button type="button" onClick={() => onEdit(ev)} className={`${btnBase} bg-[#cf152d] text-white hover:bg-[#b01226]`}>
              <Upload size={16} aria-hidden="true" />Subir imagen
            </button>
          ) : campos === 0 ? (
            <button type="button" onClick={() => onCampos(ev)} className={`${btnBase} bg-[#cf152d] text-white hover:bg-[#b01226]`}>
              <Settings size={16} aria-hidden="true" />Configurar campos
            </button>
          ) : (
            <button type="button" onClick={() => onCampos(ev)} className={`${btnBase} border border-gray-300 bg-white text-gray-700 hover:bg-gray-50`}>
              <Settings size={16} aria-hidden="true" />Editar campos
            </button>
          )}
          <ActionsMenu label={`Más acciones para ${ev.nombre_evento}`} items={menu} />
        </div>
      </div>
    </li>
  );
};

export default EventCard;
