import React, { useEffect, useRef } from 'react';
import { ChevronsLeft, ChevronsRight, LogOut, X } from 'lucide-react';

/**
 * Sidebar del panel de administración.
 *  - Desktop (≥ lg): fijo a la izquierda; se contrae a solo iconos con animación de ancho.
 *  - Mobile (< lg): cajón que se desliza desde la izquierda sobre un fondo oscuro.
 *
 * Es controlado: el estado (sección activa, contraído, abierto en mobile) vive en la vista.
 */
const AdminSidebar = ({
  items,
  activeId,
  onSelect,
  onLogout,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onMobileClose,
}) => {
  const closeRef = useRef(null);

  // Mobile: Escape cierra, se bloquea el scroll del fondo y el foco entra al cajón.
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e) => e.key === 'Escape' && onMobileClose();
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen, onMobileClose]);

  // Texto que se desvanece al contraer (solo en desktop; en mobile siempre se ve).
  const label = `min-w-0 truncate whitespace-nowrap transition-[opacity,width] duration-200 motion-reduce:transition-none ${
    collapsed ? 'lg:w-0 lg:opacity-0' : 'lg:opacity-100'
  }`;

  const itemBase =
    'group relative flex w-full items-center gap-3 rounded-xl px-3 h-11 text-sm font-medium cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cf152d]';

  return (
    <>
      {/* Fondo oscuro (solo mobile) */}
      <div
        onClick={onMobileClose}
        aria-hidden="true"
        className={`fixed inset-0 z-40 bg-gray-900/50 transition-opacity duration-300 motion-reduce:transition-none lg:hidden ${
          mobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      <aside
        id="admin-sidebar"
        aria-label="Navegación del administrador"
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col overflow-hidden border-r border-gray-200 bg-white
          transition-[transform,width,visibility] duration-300 ease-out motion-reduce:transition-none
          ${mobileOpen ? 'translate-x-0 visible' : '-translate-x-full invisible'}
          lg:visible lg:translate-x-0 ${collapsed ? 'lg:w-[4.5rem]' : 'lg:w-64'}`}
      >
        {/* Marca */}
        <div className="flex h-16 shrink-0 items-center gap-3 border-b border-gray-100 px-3.5">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-[#cf152d]">
            <svg className="size-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          </div>
          <div className={`min-w-0 flex-1 ${label}`}>
            <p className="truncate text-base font-semibold leading-tight text-gray-900">CertiFlow</p>
            <p className="truncate text-xs text-gray-500">Administración</p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onMobileClose}
            aria-label="Cerrar menú"
            className="flex size-10 shrink-0 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-[#cf152d] lg:hidden cursor-pointer"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {/* Navegación */}
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {items.map(({ id, label: text, icon: Icon }) => {
            const active = id === activeId;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelect(id)}
                aria-current={active ? 'page' : undefined}
                title={collapsed ? text : undefined}
                className={`${itemBase} ${
                  active
                    ? 'bg-[#cf152d] text-white shadow-sm'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                }`}
              >
                <Icon size={20} className="shrink-0" aria-hidden="true" />
                <span className={label}>{text}</span>
              </button>
            );
          })}
        </nav>

        {/* Pie: contraer + cerrar sesión */}
        <div className="shrink-0 space-y-1 border-t border-gray-100 p-3">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded={!collapsed}
            aria-controls="admin-sidebar"
            title={collapsed ? 'Expandir menú' : undefined}
            className={`${itemBase} hidden text-gray-500 hover:bg-gray-100 hover:text-gray-900 lg:flex`}
          >
            {collapsed ? (
              <ChevronsRight size={20} className="shrink-0" aria-hidden="true" />
            ) : (
              <ChevronsLeft size={20} className="shrink-0" aria-hidden="true" />
            )}
            <span className={label}>Contraer menú</span>
          </button>

          <button
            type="button"
            onClick={onLogout}
            title={collapsed ? 'Cerrar sesión' : undefined}
            className={`${itemBase} text-[#cf152d] hover:bg-red-50`}
          >
            <LogOut size={20} className="shrink-0" aria-hidden="true" />
            <span className={label}>Cerrar sesión</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default AdminSidebar;
