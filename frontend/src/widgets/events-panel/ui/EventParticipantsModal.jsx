import React, { useState, useEffect, useRef } from 'react';
import { Users, Search, X, SearchX } from 'lucide-react';
import { Modal, UserAvatar } from '@/shared/ui';
import { participacionApi } from '@/entities/participacion';

const POR_PAGINA = 6;
const FILTROS = [
  { id: 'todos', label: 'Todos' },
  { id: 'pagado', label: 'Pagados' },
  { id: 'pendiente', label: 'Pendientes' },
];
const VACIO = { participantes: [], resumen: { total: 0, pagados: 0, pendientes: 0 }, total: 0, totalPaginas: 0 };

const EstadoPago = ({ estado }) => (
  <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-medium ${estado === 'pagado' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>
    {estado === 'pagado' ? 'Pagado' : 'Pendiente'}
  </span>
);

const Resumen = ({ resumen, cargado }) => (
  <dl className="grid grid-cols-3 gap-2 text-center">
    {[
      ['Total', resumen.total, 'text-gray-900'],
      ['Pagados', resumen.pagados, 'text-green-700'],
      ['Pendientes', resumen.pendientes, 'text-amber-700'],
    ].map(([label, valor, color]) => (
      <div key={label} className="rounded-lg bg-gray-50 px-2 py-2">
        <dt className="text-xs text-gray-500">{label}</dt>
        <dd className={`text-lg font-semibold tabular-nums ${color}`}>{cargado ? valor : '–'}</dd>
      </div>
    ))}
  </dl>
);

const Skeleton = ({ rows }) => (
  <ul role="status" aria-label="Cargando participantes" className="divide-y divide-gray-100">
    {Array.from({ length: rows }).map((_, i) => (
      <li key={i} className="flex items-center gap-3 py-3">
        <div className="size-10 animate-pulse rounded-full bg-gray-200 motion-reduce:animate-none" />
        <div className="flex-1 space-y-2">
          <div className="h-3.5 w-1/2 animate-pulse rounded bg-gray-200 motion-reduce:animate-none" />
          <div className="h-3 w-1/3 animate-pulse rounded bg-gray-200 motion-reduce:animate-none" />
        </div>
        <div className="h-6 w-16 animate-pulse rounded-full bg-gray-200 motion-reduce:animate-none" />
      </li>
    ))}
  </ul>
);

/**
 * Participantes de un evento: lista paginada con búsqueda en vivo (nombre, usuario o nº de certificado)
 * y filtro por estado de pago. Mientras carga muestra un esqueleto.
 * Solo lectura; las participaciones se editan desde el panel de Usuarios.
 */
const EventParticipantsModal = ({ isOpen, evento, onClose }) => {
  const [busqueda, setBusqueda] = useState('');
  const [termino, setTermino] = useState('');   // la búsqueda ya "asentada" (con debounce)
  const [estado, setEstado] = useState('todos');
  const [pagina, setPagina] = useState(1);
  const [data, setData] = useState(null);       // null = todavía no llegó la primera respuesta
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [reintento, setReintento] = useState(0);
  const reqId = useRef(0);

  // Al cerrar (evento = null) se limpia todo para que la próxima apertura empiece de cero
  useEffect(() => {
    if (evento) return;
    setBusqueda(''); setTermino(''); setEstado('todos'); setPagina(1); setData(null); setError(''); setCargando(false);
  }, [evento]);

  // Debounce de la búsqueda; al cambiarla se vuelve a la primera página
  useEffect(() => {
    const t = setTimeout(() => {
      const limpio = busqueda.trim();
      setTermino((actual) => {
        if (actual !== limpio) setPagina(1);
        return limpio;
      });
    }, 300);
    return () => clearTimeout(t);
  }, [busqueda]);

  useEffect(() => {
    if (!isOpen || !evento) return;
    const id = ++reqId.current; // descarta respuestas viejas si se escribe rápido
    setCargando(true);
    setError('');
    participacionApi.deEvento({ eventoId: evento.id, pagina, porPagina: POR_PAGINA, busqueda: termino, estadoPago: estado })
      .then((res) => {
        if (id !== reqId.current) return;
        if (res.success) {
          setData({ participantes: res.participantes, resumen: res.resumen, total: res.total, totalPaginas: res.total_paginas });
        } else {
          setError(res.message || 'No se pudieron cargar los participantes');
        }
      })
      .catch(() => { if (id === reqId.current) setError('Error de conexión al cargar los participantes'); })
      .finally(() => { if (id === reqId.current) setCargando(false); });
  }, [isOpen, evento, termino, estado, pagina, reintento]);

  if (!evento) return null;

  const { participantes, resumen, total, totalPaginas } = data ?? VACIO;
  const buscando = termino !== '';
  const filtrando = buscando || estado !== 'todos';
  const cambiarEstado = (id) => { setEstado(id); setPagina(1); };
  const desde = total === 0 ? 0 : (pagina - 1) * POR_PAGINA + 1;
  const hasta = Math.min(pagina * POR_PAGINA, total);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Participantes"
      icon={<Users className="w-6 h-6 text-[#cf152d]" />}
      iconBg="bg-[#cf152d]/10"
      maxWidth="max-w-2xl"
      scrollable
    >
      <div className="space-y-4">
        <p className="text-sm text-gray-600">
          Evento <strong className="text-gray-900">{evento.nombre_evento}</strong>
        </p>

        <Resumen resumen={resumen} cargado={data !== null} />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden="true" />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Nombre, usuario o certificado…"
              aria-label="Buscar participantes"
              autoComplete="off"
              className="h-11 w-full rounded-lg border border-gray-300 pl-9 pr-10 text-sm focus:border-[#cf152d] focus:ring-2 focus:ring-[#cf152d]/20 [&::-webkit-search-cancel-button]:hidden"
            />
            {busqueda && (
              <button
                type="button"
                onClick={() => setBusqueda('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-1 top-1/2 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-gray-400 hover:text-gray-600 focus-visible:outline-2 focus-visible:outline-[#cf152d]"
              >
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>

          <div role="group" aria-label="Filtrar por estado de pago" className="flex shrink-0 self-start rounded-lg bg-gray-100 p-1 sm:self-auto">
            {FILTROS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => cambiarEstado(id)}
                aria-pressed={estado === id}
                className={`h-9 cursor-pointer rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#cf152d] ${
                  estado === id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {error ? (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
            <button type="button" onClick={() => setReintento((n) => n + 1)} className="ml-2 cursor-pointer font-medium underline">Reintentar</button>
          </div>
        ) : cargando ? (
          <Skeleton rows={Math.min(Math.max(participantes.length, 3), POR_PAGINA)} />
        ) : participantes.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-10 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-gray-100 text-gray-500">
              {filtrando ? <SearchX size={22} aria-hidden="true" /> : <Users size={22} aria-hidden="true" />}
            </div>
            <h4 className="mt-3 text-sm font-semibold text-gray-900">
              {buscando ? `Sin resultados para "${termino}"` : filtrando ? 'No hay participantes con este filtro' : 'Este evento todavía no tiene participantes'}
            </h4>
            <p className="mt-1 max-w-xs text-sm text-gray-500">
              {filtrando ? 'Prueba con otra búsqueda o cambia el filtro.' : 'Se agregan desde Usuarios → Ver participaciones, o con la carga masiva.'}
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {participantes.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-3">
                <UserAvatar nombre={p.nombre} apellido={p.apellido} usuario={p.usuario} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-gray-900">{`${p.nombre} ${p.apellido}`.trim()}</p>
                  <p className="truncate text-sm text-gray-500">@{p.usuario}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-3">
                  <span className="text-xs font-medium tabular-nums text-gray-600" title="Número de certificado">{p.nro_certificado}</span>
                  <EstadoPago estado={p.estado_pago} />
                </div>
              </li>
            ))}
          </ul>
        )}

        {!error && total > 0 && (
          <div className="flex items-center justify-between gap-3 border-t border-gray-100 pt-3">
            <p aria-live="polite" className="text-sm text-gray-600">
              {desde}–{hasta} de {total}
            </p>
            {totalPaginas > 1 && (
              <div className="flex gap-2">
                <button type="button" onClick={() => setPagina((p) => p - 1)} disabled={pagina <= 1 || cargando} className="h-10 cursor-pointer rounded-lg border border-gray-300 px-3 text-sm text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#cf152d]">Anterior</button>
                <button type="button" onClick={() => setPagina((p) => p + 1)} disabled={pagina >= totalPaginas || cargando} className="h-10 cursor-pointer rounded-lg border border-gray-300 px-3 text-sm text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#cf152d]">Siguiente</button>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
};

export default EventParticipantsModal;
