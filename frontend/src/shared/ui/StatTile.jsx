import React from 'react';

/** Indicador compacto (icono + etiqueta + número). `short` es la etiqueta abreviada para pantallas pequeñas. */
const StatTile = ({ icon: Icon, label, short, value, tone = 'bg-gray-100 text-gray-600' }) => (
  <div className="flex min-w-0 items-center gap-3 rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4">
    <span className={`hidden size-10 shrink-0 items-center justify-center rounded-lg sm:flex ${tone}`}>
      <Icon size={20} aria-hidden="true" />
    </span>
    <div className="min-w-0">
      <p className="truncate text-xs text-gray-500 sm:text-sm">
        {short ? (<><span className="sm:hidden">{short}</span><span className="hidden sm:inline">{label}</span></>) : label}
      </p>
      <p className="text-xl font-semibold leading-tight text-gray-900 sm:text-2xl">{value ?? '—'}</p>
    </div>
  </div>
);

export default StatTile;
