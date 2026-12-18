import React from 'react';

/** Avatar con iniciales. Los administradores se distinguen con el tono de la marca. */
const UserAvatar = ({ nombre = '', apellido = '', usuario = '', admin = false, size = 'md' }) => {
  const initials = `${nombre[0] ?? ''}${apellido[0] ?? ''}`.toUpperCase() || (usuario[0] ?? '?').toUpperCase();
  const dim = size === 'lg' ? 'size-11 text-base' : 'size-10 text-sm';
  return (
    <span
      aria-hidden="true"
      className={`${dim} flex shrink-0 items-center justify-center rounded-full font-semibold ${
        admin ? 'bg-[#cf152d]/10 text-[#cf152d]' : 'bg-gray-100 text-gray-600'
      }`}
    >
      {initials}
    </span>
  );
};

export default UserAvatar;
