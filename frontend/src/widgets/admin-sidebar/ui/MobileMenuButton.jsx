import React from 'react';
import { Menu } from 'lucide-react';

/** Botón flotante que abre el sidebar en pantallas pequeñas (reemplaza al navbar). */
const MobileMenuButton = ({ onClick, expanded }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label="Abrir menú"
    aria-expanded={expanded}
    aria-controls="admin-sidebar"
    className="fixed top-3 left-3 z-30 flex size-11 items-center justify-center rounded-xl bg-white text-gray-700 shadow-md ring-1 ring-gray-200 transition-colors hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cf152d] lg:hidden cursor-pointer"
  >
    <Menu size={20} aria-hidden="true" />
  </button>
);

export default MobileMenuButton;
