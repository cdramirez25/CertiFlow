import React from 'react';
import { CalendarPlus, SearchX } from 'lucide-react';
import EventCard from './EventCard.jsx';

const Skeleton = () => (
  <ul role="status" aria-label="Cargando eventos" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
    {Array.from({ length: 3 }).map((_, i) => (
      <li key={i} className="rounded-xl border border-gray-200 bg-white">
        <div className="aspect-[3/2] animate-pulse rounded-t-xl bg-gray-100 motion-reduce:animate-none" />
        <div className="space-y-3 p-4">
          <div className="h-4 w-3/4 animate-pulse rounded bg-gray-100 motion-reduce:animate-none" />
          <div className="h-6 w-1/2 animate-pulse rounded-full bg-gray-100 motion-reduce:animate-none" />
          <div className="h-10 animate-pulse rounded-lg bg-gray-100 motion-reduce:animate-none" />
        </div>
      </li>
    ))}
  </ul>
);

const Empty = ({ filtrando, busqueda, onClear, onAdd }) => (
  <div className="flex flex-col items-center rounded-xl border border-dashed border-gray-300 bg-white px-6 py-14 text-center">
    <div className="flex size-12 items-center justify-center rounded-full bg-gray-100 text-gray-500">
      {filtrando ? <SearchX size={22} aria-hidden="true" /> : <CalendarPlus size={22} aria-hidden="true" />}
    </div>
    <h3 className="mt-4 text-sm font-semibold text-gray-900">
      {busqueda ? `Sin resultados para "${busqueda}"` : filtrando ? 'No hay eventos con este filtro' : 'Todavía no hay eventos'}
    </h3>
    <p className="mt-1 max-w-xs text-sm text-gray-500">
      {filtrando ? 'Prueba con otra búsqueda o cambia el filtro.' : 'Crea el primero, sube la imagen del certificado y define dónde va cada dato.'}
    </p>
    <button
      type="button"
      onClick={filtrando ? onClear : onAdd}
      className="mt-5 h-10 cursor-pointer rounded-lg bg-[#cf152d] px-4 text-sm font-medium text-white transition-colors hover:bg-[#b01226] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cf152d]"
    >
      {filtrando ? 'Limpiar filtros' : 'Agregar evento'}
    </button>
  </div>
);

/** Tarjetas de eventos. `loading` = primera carga (esqueleto); `refreshing` = recarga (se atenúa la lista). */
const EventsGrid = ({ eventos, loading, refreshing, busqueda, filtrando, onClear, onAdd, ...handlers }) => {
  if (loading) return <Skeleton />;
  if (eventos.length === 0) return <Empty filtrando={filtrando} busqueda={busqueda} onClear={onClear} onAdd={onAdd} />;
  return (
    <ul aria-busy={refreshing} className={`grid gap-4 transition-opacity duration-150 motion-reduce:transition-none sm:grid-cols-2 xl:grid-cols-3 ${refreshing ? 'opacity-60' : ''}`}>
      {eventos.map((ev) => <EventCard key={ev.id} ev={ev} {...handlers} />)}
    </ul>
  );
};

export default EventsGrid;
