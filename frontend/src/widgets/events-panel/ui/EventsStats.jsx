import React from 'react';
import { Calendar, CheckCircle, AlertTriangle } from 'lucide-react';
import { StatTile } from '@/shared/ui';

/** Indicadores globales: "Listos" = con imagen y campos configurados (ya pueden emitir certificados). */
const EventsStats = ({ resumen }) => (
  <div className="grid grid-cols-3 gap-3" role="group" aria-label="Resumen de eventos">
    <StatTile icon={Calendar} label="Total" value={resumen?.total} />
    <StatTile icon={CheckCircle} label="Listos" value={resumen?.listos} tone="bg-green-100 text-green-700" />
    <StatTile icon={AlertTriangle} label="Por configurar" short="Pendientes" value={resumen?.pendientes} tone="bg-amber-100 text-amber-700" />
  </div>
);

export default EventsStats;
