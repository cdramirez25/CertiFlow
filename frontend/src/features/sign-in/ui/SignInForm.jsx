import React, { useState } from 'react';
import { toast } from 'sonner';
import { Eye, EyeOff } from 'lucide-react';
import { login } from '@/entities/session';
import { clearSession, setAuthToken } from '@/shared/lib';

/**
 * Formulario de usuario y contraseña.
 *
 * Props:
 *  onStudent()        el usuario es estudiante: ya hay token guardado, se pueden pedir sus certificados
 *  onAdmin(user)      el usuario es admin: falta verificar el código (el token guardado es "pendiente")
 *  onHelp()           abre la ayuda "¿Cómo puedo ingresar?"
 */
const SignInForm = ({ onStudent, onAdmin, onHelp }) => {
  const [usuario, setUsuario] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    window._0xd4?.();
    if (!usuario || !contrasena) { toast.error('Por favor, completa todos los campos'); return; }
    setLoading(true);
    try {
      clearSession(); // un login nuevo parte de cero: no arrastrar el token de otra sesión
      const data = await login(usuario, contrasena);
      if (data.success) {
        setAuthToken(data.token);
        if (data.user.is_admin) onAdmin(data.user);
        else onStudent(data.user);
      } else {
        const errores = {
          user_not_found: 'El usuario no existe. Verifica tu número de estudiante.',
          wrong_password: 'Contraseña incorrecta. Intenta nuevamente.',
          database_error: 'Error del servidor. Contacta al administrador.',
        };
        toast.error(errores[data.error_type] || data.message || 'Error al iniciar sesión');
      }
    } catch { toast.error('Error de conexión. Verifica tu conexión a internet e intenta nuevamente.'); }
    finally { setLoading(false); }
  };

  return (
    <form onSubmit={handleLogin} className="space-y-4 lg:space-y-6">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">Usuario:</label>
        <div className="relative">
          <input type="text" value={usuario} onChange={(e) => setUsuario(e.target.value)} className="w-full px-4 py-3 pl-12 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#cf152d]/20 focus:border-[#cf152d] transition-all duration-200 bg-white/80" placeholder="Ingresa tu usuario" />
          <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">Contraseña:</label>
        <div className="relative">
          <input type={showPassword ? 'text' : 'password'} value={contrasena} onChange={(e) => setContrasena(e.target.value)} className="w-full px-4 py-3 pl-12 pr-12 border border-gray-300 rounded-xl focus:ring-2 focus:ring-[#cf152d]/20 focus:border-[#cf152d] transition-all duration-200 bg-white/80" placeholder="Ingresa tu contraseña" />
          <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
          <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer">
            {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
          </button>
        </div>
      </div>

      <div className="text-right">
        <button type="button" onClick={() => onHelp()} className="text-sm text-[#cf152d] hover:text-[#cf152d]/80 transition-colors cursor-pointer">
          ¿Cómo puedo ingresar?
        </button>
      </div>

      <button type="submit" disabled={loading} className="w-full bg-gradient-to-r from-[#cf152d] to-[#cf152d]/90 text-white py-3 px-6 rounded-xl font-semibold shadow-lg hover:shadow-xl transform hover:scale-[1.02] transition-all duration-200 cursor-pointer disabled:opacity-75 disabled:scale-100 flex items-center justify-center space-x-2">
        {loading ? (
          <><svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" /></svg><span>Iniciando sesión...</span></>
        ) : <span>Iniciar Sesión</span>}
      </button>
    </form>
  );
};

export default SignInForm;
