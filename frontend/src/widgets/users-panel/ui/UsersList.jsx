import React from 'react';
import { Edit, Eye, Shield, Trash2, UserMinus, UserPlus, SearchX } from 'lucide-react';
import UserAvatar from './UserAvatar.jsx';
import UserRoleBadge from './UserRoleBadge.jsx';
import UserActionsMenu from './UserActionsMenu.jsx';

const nombreCompleto = (u) => `${u.nombre} ${u.apellido}`.trim();

/** Opciones del menú "⋯" de un usuario (Editar va aparte, siempre visible). */
const buildMenu = (u, { onParticipaciones, onDarAdmin, onQuitarAdmin, onDelete }) => {
  const esAdmin = u.es_admin === 1;
  return [
    !esAdmin && { label: 'Ver participaciones', icon: Eye, onClick: () => onParticipaciones(u) },
    esAdmin
      ? { label: 'Quitar administrador', icon: UserMinus, onClick: () => onQuitarAdmin(u) }
      : { label: 'Dar administrador', icon: Shield, onClick: () => onDarAdmin(u) },
    { label: 'Eliminar usuario', icon: Trash2, onClick: () => onDelete(u), danger: true, separatorBefore: true },
  ].filter(Boolean);
};

const EditButton = ({ user, onEdit }) => (
  <button
    type="button"
    onClick={() => onEdit(user)}
    aria-label={`Editar a ${nombreCompleto(user)}`}
    title="Editar"
    className="flex size-10 cursor-pointer items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#cf152d]"
  >
    <Edit size={18} aria-hidden="true" />
  </button>
);

const Row = ({ u, handlers }) => (
  <tr className="transition-colors hover:bg-gray-50/80">
    <td className="px-5 py-3">
      <div className="flex items-center gap-3">
        <UserAvatar nombre={u.nombre} apellido={u.apellido} usuario={u.usuario} admin={u.es_admin === 1} />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-gray-900">{nombreCompleto(u)}</p>
          <p className="truncate text-sm text-gray-500">@{u.usuario}</p>
        </div>
      </div>
    </td>
    <td className="px-5 py-3"><UserRoleBadge admin={u.es_admin === 1} /></td>
    <td className="px-5 py-3">
      <div className="flex items-center justify-end gap-1">
        <EditButton user={u} onEdit={handlers.onEdit} />
        <UserActionsMenu label={`Más acciones para ${nombreCompleto(u)}`} items={buildMenu(u, handlers)} />
      </div>
    </td>
  </tr>
);

const Card = ({ u, handlers }) => (
  <li className="flex items-center gap-3 px-4 py-3">
    <UserAvatar nombre={u.nombre} apellido={u.apellido} usuario={u.usuario} admin={u.es_admin === 1} size="lg" />
    <div className="min-w-0 flex-1">
      <p className="truncate text-sm font-medium text-gray-900">{nombreCompleto(u)}</p>
      <p className="truncate text-sm text-gray-500">@{u.usuario}</p>
      <div className="mt-1.5"><UserRoleBadge admin={u.es_admin === 1} /></div>
    </div>
    <div className="flex shrink-0 items-center">
      <EditButton user={u} onEdit={handlers.onEdit} />
      <UserActionsMenu label={`Más acciones para ${nombreCompleto(u)}`} items={buildMenu(u, handlers)} />
    </div>
  </li>
);

const Skeleton = () => (
  <div role="status" aria-label="Cargando usuarios" className="divide-y divide-gray-100">
    {Array.from({ length: 5 }).map((_, i) => (
      <div key={i} className="flex items-center gap-3 px-5 py-3.5">
        <div className="size-10 animate-pulse rounded-full bg-gray-100 motion-reduce:animate-none" />
        <div className="flex-1 space-y-2">
          <div className="h-3.5 w-40 animate-pulse rounded bg-gray-100 motion-reduce:animate-none" />
          <div className="h-3 w-24 animate-pulse rounded bg-gray-100 motion-reduce:animate-none" />
        </div>
        <div className="hidden h-6 w-24 animate-pulse rounded-full bg-gray-100 motion-reduce:animate-none md:block" />
      </div>
    ))}
  </div>
);

const Empty = ({ busqueda, onClearSearch, onAdd }) => (
  <div className="flex flex-col items-center px-6 py-14 text-center">
    <div className="flex size-12 items-center justify-center rounded-full bg-gray-100 text-gray-500">
      {busqueda ? <SearchX size={22} aria-hidden="true" /> : <UserPlus size={22} aria-hidden="true" />}
    </div>
    <h3 className="mt-4 text-sm font-semibold text-gray-900">
      {busqueda ? `Sin resultados para "${busqueda}"` : 'Todavía no hay usuarios'}
    </h3>
    <p className="mt-1 max-w-xs text-sm text-gray-500">
      {busqueda ? 'Prueba con otro nombre, apellido o usuario.' : 'Agrega el primero o sube varios desde un archivo.'}
    </p>
    <button
      type="button"
      onClick={busqueda ? onClearSearch : onAdd}
      className="mt-5 h-10 cursor-pointer rounded-lg bg-[#cf152d] px-4 text-sm font-medium text-white transition-colors hover:bg-[#b01226] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cf152d]"
    >
      {busqueda ? 'Limpiar búsqueda' : 'Agregar usuario'}
    </button>
  </div>
);

/**
 * Lista de usuarios: tabla desde `md`, tarjetas en pantallas pequeñas.
 * `loading` solo muestra el esqueleto cuando todavía no hay datos; al recargar se atenúa la lista.
 */
const UsersList = ({ usuarios, loading, refreshing, busqueda, onClearSearch, onAdd, ...handlers }) => {
  if (loading) return <Skeleton />;
  if (usuarios.length === 0) return <Empty busqueda={busqueda} onClearSearch={onClearSearch} onAdd={onAdd} />;

  return (
    <div aria-busy={refreshing} className={`transition-opacity duration-150 motion-reduce:transition-none ${refreshing ? 'opacity-60' : ''}`}>
      <table className="hidden w-full md:table">
        <thead>
          <tr className="border-b border-gray-200 text-left text-xs font-medium text-gray-500">
            <th scope="col" className="px-5 py-2.5">Usuario</th>
            <th scope="col" className="px-5 py-2.5">Tipo</th>
            <th scope="col" className="px-5 py-2.5"><span className="sr-only">Acciones</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {usuarios.map((u) => <Row key={u.id} u={u} handlers={handlers} />)}
        </tbody>
      </table>

      <ul className="divide-y divide-gray-100 md:hidden">
        {usuarios.map((u) => <Card key={u.id} u={u} handlers={handlers} />)}
      </ul>
    </div>
  );
};

export default UsersList;
