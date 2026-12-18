import React from 'react';
import { Users, Shield, User } from 'lucide-react';

const Tile = ({ icon: Icon, label, short, value, tone }) => (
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

/** Indicadores globales: no cambian con la búsqueda ni con el filtro. */
const UsersStats = ({ resumen }) => (
  <div className="grid grid-cols-3 gap-3" role="group" aria-label="Resumen de usuarios">
    <Tile icon={Users} label="Total" value={resumen?.total} tone="bg-gray-100 text-gray-600" />
    <Tile icon={Shield} label="Administradores" short="Admins" value={resumen?.administradores} tone="bg-[#cf152d]/10 text-[#cf152d]" />
    <Tile icon={User} label="Usuarios" value={resumen?.usuarios} tone="bg-gray-100 text-gray-600" />
  </div>
);

export default UsersStats;
