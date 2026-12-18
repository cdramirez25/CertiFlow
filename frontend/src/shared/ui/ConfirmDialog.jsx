import React, { useEffect, useRef } from 'react';

/**
 * Diálogo de confirmación (sí / no).
 *
 * Props:
 *  isOpen        boolean   – muestra/oculta
 *  title         string    – pregunta principal
 *  description   string    – texto de apoyo
 *  icon          ReactNode – ícono dentro del círculo
 *  confirmLabel  string    – texto del botón de confirmar (default: 'Confirmar')
 *  cancelLabel   string    – texto del botón de cancelar  (default: 'Cancelar')
 *  onConfirm     fn
 *  onCancel      fn        – también se llama con Escape o al tocar el fondo
 */
const ConfirmDialog = ({
  isOpen,
  title,
  description,
  icon,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  onConfirm,
  onCancel,
}) => {
  const cancelRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => e.key === 'Escape' && onCancel();
    document.addEventListener('keydown', onKey);
    cancelRef.current?.focus(); // el foco empieza en la opción segura
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-desc"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-2xl"
      >
        {icon && (
          <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-[#cf152d]/10 text-[#cf152d]">
            {icon}
          </div>
        )}
        <h3 id="confirm-title" className="text-lg font-semibold text-gray-900">{title}</h3>
        {description && <p id="confirm-desc" className="mt-1 text-sm text-gray-600">{description}</p>}

        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="h-11 w-full cursor-pointer sm:flex-1 rounded-xl border border-gray-300 bg-white text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-400"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="h-11 w-full cursor-pointer sm:flex-1 rounded-xl bg-[#cf152d] text-sm font-medium text-white transition-colors hover:bg-[#b01226] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cf152d]"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmDialog;
