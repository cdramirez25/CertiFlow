import React from 'react';
import { Users, Shield, User } from 'lucide-react';
import { StatTile } from '@/shared/ui';

/** Indicadores globales: no cambian con la búsqueda ni con el filtro. */
const UsersStats = ({ resumen }) => (
  <div className="grid grid-cols-3 gap-3" role="group" aria-label="Resumen de usuarios">
    <StatTile icon={Users} label="Total" value={resumen?.total} />
    <StatTile icon={Shield} label="Administradores" short="Admins" value={resumen?.administradores} tone="bg-[#cf152d]/10 text-[#cf152d]" />
    <StatTile icon={User} label="Usuarios" value={resumen?.usuarios} />
  </div>
);

export default UsersStats;
