import React, { useState } from 'react';
import { toast } from 'sonner';
import { ShieldCheck } from 'lucide-react';
import { Modal } from '@/shared/ui';
import { verificarCodigoAdmin } from '@/entities/session';
import { SessionExpiredError } from '@/shared/api';
import { saveAdminSession } from '@/shared/lib';

/** Segundo paso del administrador: pide el código y, si es correcto, guarda el token de admin. */
const AdminCodeModal = ({ isOpen, onClose, user }) => {
  const [adminCode, setAdminCode] = useState('');
  const [adminLoading, setAdminLoading] = useState(false);

  const handleClose = () => { setAdminCode(''); onClose(); };

  const handleVerificarAdmin = async (e) => {
    e.preventDefault();
    if (!adminCode) { toast.error('Por favor, ingresa el código de administrador'); return; }
    setAdminLoading(true);
    try {
      const data = await verificarCodigoAdmin(adminCode);
      if (data.success) {
        toast.success('Código verificado correctamente');
        saveAdminSession(user, data.token);
        setTimeout(() => { window.location.href = '/admin-panel'; }, 1000);
      } else { toast.error(data.message || 'Código incorrecto'); setAdminCode(''); }
    } catch (err) {
      toast.error(err instanceof SessionExpiredError ? err.message : 'Error al verificar el código');
      if (err instanceof SessionExpiredError) handleClose();
    }
    finally { setAdminLoading(false); }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Acceso Administrador"
      icon={<ShieldCheck className="w-8 h-8 text-[#cf152d]" />}
      iconBg="bg-[#cf152d]/10"
    >
      <div className="text-center mb-6">
        <h4 className="text-lg font-medium text-gray-900 mb-2">Verificación de Seguridad</h4>
        <p className="text-gray-600 text-sm">Ingresa tu código de administrador para acceder al panel de control</p>
      </div>
      <form onSubmit={handleVerificarAdmin} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Código de Administrador</label>
          <div className="relative">
            <input type="password" value={adminCode} onChange={(e) => setAdminCode(e.target.value)} className="w-full px-4 py-3 pl-12 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#cf152d]/20 focus:border-[#cf152d] transition-all duration-200" placeholder="Ingresa tu código" maxLength={32} autoFocus />
            <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
          </div>
        </div>
        <button type="submit" disabled={adminLoading} className="w-full bg-gradient-to-r from-[#cf152d] to-[#cf152d]/90 text-white py-3 px-6 rounded-xl font-semibold shadow-lg hover:shadow-xl transform hover:scale-[1.02] transition-all duration-200 cursor-pointer disabled:opacity-75 disabled:scale-100 flex items-center justify-center space-x-2">
          {adminLoading ? (
            <><svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" /></svg><span>Verificando...</span></>
          ) : <span>Verificar Código</span>}
        </button>
      </form>
      <p className="mt-4 text-center text-xs text-gray-500">Este código es requerido para acceder a funciones administrativas</p>
    </Modal>

  );
};

export default AdminCodeModal;
