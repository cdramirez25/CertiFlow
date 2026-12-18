import React from 'react';
import { Shield } from 'lucide-react';

const UserRoleBadge = ({ admin }) =>
  admin ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#cf152d]/10 px-2.5 py-1 text-xs font-medium text-[#a10f22]">
      <Shield size={12} aria-hidden="true" />
      Administrador
    </span>
  ) : (
    <span className="inline-flex items-center rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">
      Usuario
    </span>
  );

export default UserRoleBadge;
