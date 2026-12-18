import React, { useState, useEffect, useRef } from 'react';
import { Toaster } from 'sonner';
import { Info } from 'lucide-react';
import { Modal } from '@/shared/ui';
import { SignInForm, AdminCodeModal } from '@/features/sign-in';
import { CertificatesModal } from '@/features/view-certificates';

const _0x4e7c={_0xa2:"Q3Jpc3RpYW4gUmFtaXJleiB8IENURSA6RA==",_0xb5:"U2lzdGVtYSBkZSBDZXJ0aWZpY2Fkb3MgVVRFUFNB",_0xc8:"Y29sb3I6ICNjZjE1MmQ7IGZvbnQtd2VpZ2h0OiBib2xkOyBmb250LXNpemU6IDE2cHg7IGZvbnQtZmFtaWx5OiBtb25vc3BhY2U7",_0xd1:"Y29sb3I6ICM2NjY7IGZvbnQtc3R5bGU6IGl0YWxpYzsgZm9udC1zaXplOiAxMXB4Ow=="};
const _0xd4=()=>{console.log("%c"+atob(_0x4e7c._0xa2)+"\n%c"+atob(_0x4e7c._0xb5),atob(_0x4e7c._0xc8),atob(_0x4e7c._0xd1));};
if(typeof window!=="undefined")window["_0xd4"]=_0xd4;

const LoginView = () => {
  const [modalCerts, setModalCerts] = useState(false);
  const [modalAyuda, setModalAyuda] = useState(false);
  const [modalAdmin, setModalAdmin] = useState(false);
  const [adminUserData, setAdminUserData] = useState(null);

  const lottieRef = useRef(null);

  useEffect(() => {
    const script = document.createElement('script');
    script.src = 'https://unpkg.com/lottie-web@5.12.2/build/player/lottie.min.js';
    script.onload = () => {
      if (lottieRef.current && window.lottie) {
        window.lottie.loadAnimation({ container: lottieRef.current, renderer: 'svg', loop: true, autoplay: true, path: '/animation/student.json' });
      }
    };
    document.head.appendChild(script);
    return () => { if (document.head.contains(script)) document.head.removeChild(script); };
  }, []);

  return (
    <>
      <Toaster position="top-right" duration={4000} closeButton richColors expand theme="light" />

      {/* ── Tarjeta principal ── */}
      <div className="w-full max-w-4xl mx-auto bg-white/95 backdrop-blur-sm rounded-3xl shadow-2xl overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-2">

          {/* Lado izquierdo – animación */}
          <div className="bg-[#cf152d] p-6 lg:p-8 flex flex-col justify-center items-center relative min-h-[300px] lg:min-h-[600px]">
            <div className="absolute inset-0 bg-black/10" />
            <div className="relative z-10 text-center">
              <div ref={lottieRef} className="w-48 h-48 lg:w-64 lg:h-64 mx-auto mb-4" />
              <h2 className="text-xl lg:text-2xl font-bold text-white mt-6 text-center">Sistema de Certificados Digitales</h2>
            </div>
            <div className="absolute top-6 left-6 lg:top-10 lg:left-10 w-16 h-16 lg:w-20 lg:h-20 bg-white/10 rounded-full" />
            <div className="absolute bottom-6 right-6 lg:bottom-10 lg:right-10 w-24 h-24 lg:w-32 lg:h-32 bg-white/5 rounded-full" />
            <div className="absolute top-1/2 left-3 lg:left-5 w-12 h-12 lg:w-16 lg:h-16 bg-white/10 rounded-full" />
          </div>

          {/* Lado derecho – formulario */}
          <div className="p-6 lg:p-8 flex flex-col justify-center min-h-[400px] lg:min-h-[600px]">
            <div className="w-full max-w-md mx-auto">
              <div className="text-center mb-6 lg:mb-8">
                <h1 className="text-2xl lg:text-3xl font-bold text-[#cf152d] mb-2">Iniciar Sesión</h1>
                <p className="text-gray-600 text-sm lg:text-base">Accede a tu cuenta para descargar tus certificados</p>
              </div>

              <SignInForm
                onStudent={() => setModalCerts(true)}
                onAdmin={(user) => { setAdminUserData(user); setModalAdmin(true); }}
                onHelp={() => setModalAyuda(true)}
              />

              <div className="text-center mt-6 pt-4 border-t border-gray-200">
                <p className="text-xs lg:text-sm text-gray-500">© 2025 Todos los derechos reservados.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <CertificatesModal isOpen={modalCerts} onClose={() => setModalCerts(false)} />

      {/* ── Modal: Ayuda / Cómo ingresar ── */}
      <Modal
        isOpen={modalAyuda}
        onClose={() => setModalAyuda(false)}
        title="Información de Acceso"
        icon={<Info className="w-6 h-6 text-[#cf152d]" />}
        backdrop="bg-white/30"
      >
        <div className="space-y-4 text-gray-700">
          <p className="text-sm"><strong>Tus credenciales de acceso son:</strong></p>
          <div className="bg-gray-50 rounded-lg p-4 space-y-3">
            <p className="text-sm"><span className="font-semibold text-[#cf152d]">Usuario:</span> Las primeras letras de tu nombre y el primer apellido completo</p>
            <p className="text-sm"><span className="font-semibold text-[#cf152d]">Contraseña:</span> Tu C.I. sin extensiones</p>
            <div className="p-3 bg-white border border-gray-200 rounded-lg">
              <p className="text-xs text-gray-600 mb-1">Ejemplo de Usuario:</p>
              <p className="text-sm text-gray-700">En el carnet aparece: <span className="font-mono text-[#cf152d]">Cristian David Ramirez Callejas</span></p>
              <p className="text-sm text-gray-700">Solo introducir: <span className="font-mono text-[#cf152d] font-bold">cdramirez</span></p>
            </div>
            <div className="p-3 bg-white border border-gray-200 rounded-lg">
              <p className="text-xs text-gray-600 mb-1">Ejemplo de Contraseña:</p>
              <p className="text-sm text-gray-700">En el carnet aparece: <span className="font-mono text-[#cf152d]">12345678 SC</span></p>
              <p className="text-sm text-gray-700">Solo introducir: <span className="font-mono text-[#cf152d] font-bold">12345678</span></p>
            </div>
          </div>
            <div className="bg-blue-50 border-l-4 border-blue-400 p-4">
              <p className="text-sm text-blue-800">
                <strong>En caso de inconvenientes</strong>, puedes enviar un correo con tus datos a{' '}
                <a href="mailto:cristian25ramirezrc@gmail.com" className="font-semibold underline hover:text-blue-900 transition-colors">
                  cristian25ramirezrc@gmail.com
                </a>
              </p>
            </div>
      </div>
      </Modal>

      <AdminCodeModal isOpen={modalAdmin} onClose={() => setModalAdmin(false)} user={adminUserData} />
    </>
  );
};

export default LoginView;
