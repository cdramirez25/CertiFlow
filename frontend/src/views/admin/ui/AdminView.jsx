import React, { useState, useEffect, useCallback } from 'react';
import { Toaster } from 'sonner';
import { Users, Calendar, LogOut } from 'lucide-react';
import { UsersPanel } from '@/widgets/users-panel';
import { EventsPanel } from '@/widgets/events-panel';
import { AdminSidebar, MobileMenuButton } from '@/widgets/admin-sidebar';
import { ConfirmDialog } from '@/shared/ui';
import { getAdminSession, clearSession } from '@/shared/lib';

const SECTIONS = [
  { id: 'usuarios', label: 'Usuarios', icon: Users },
  { id: 'eventos', label: 'Eventos', icon: Calendar },
];

const COLLAPSED_KEY = 'certiflow.sidebarCollapsed';

const AdminView = () => {
  const [activeSection, setActiveSection] = useState('usuarios');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  useEffect(() => {
    // Sin sesión de admin con token (o con una sesión vieja sin token) se vuelve al login
    if (!getAdminSession()) window.location.href = '/';
    setCollapsed(localStorage.getItem(COLLAPSED_KEY) === '1');
  }, []);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      localStorage.setItem(COLLAPSED_KEY, prev ? '0' : '1');
      return !prev;
    });
  }, []);

  const closeMobile = useCallback(() => setMobileOpen(false), []);

  const selectSection = (id) => {
    setActiveSection(id);
    setMobileOpen(false);
  };

  const pedirCierreSesion = () => {
    setMobileOpen(false);
    setConfirmLogout(true);
  };

  const cerrarSesion = () => {
    clearSession();
    window.location.href = '/';
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Toaster position="top-right" duration={4000} closeButton richColors expand theme="light" />

      <MobileMenuButton onClick={() => setMobileOpen(true)} expanded={mobileOpen} />

      <AdminSidebar
        items={SECTIONS}
        activeId={activeSection}
        onSelect={selectSection}
        onLogout={pedirCierreSesion}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapsed}
        mobileOpen={mobileOpen}
        onMobileClose={closeMobile}
      />

      <ConfirmDialog
        isOpen={confirmLogout}
        icon={<LogOut size={22} aria-hidden="true" />}
        title="¿Cerrar sesión?"
        description="Tendrás que volver a ingresar tu contraseña y tu código de seguridad."
        confirmLabel="Cerrar sesión"
        cancelLabel="Cancelar"
        onConfirm={cerrarSesion}
        onCancel={() => setConfirmLogout(false)}
      />

      {/* El contenido se desplaza junto con el ancho del sidebar */}
      <div
        className={`pt-14 transition-[padding] duration-300 ease-out motion-reduce:transition-none lg:pt-0 ${
          collapsed ? 'lg:pl-[4.5rem]' : 'lg:pl-64'
        }`}
      >
        {activeSection === 'usuarios' ? <UsersPanel /> : <EventsPanel />}
      </div>
    </div>
  );
};

export default AdminView;
