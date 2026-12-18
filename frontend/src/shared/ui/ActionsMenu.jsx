import React, { useEffect, useRef, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';

/**
 * Menú "⋯" para las acciones de una fila o tarjeta.
 * items: [{ label, icon: Icon, onClick, danger?, separatorBefore?, disabled?, hint? }]
 * (hint se muestra como tooltip; útil para explicar por qué una opción está deshabilitada)
 * Se cierra con clic afuera, con Escape y al elegir una opción. Si no hay espacio abajo, abre hacia arriba.
 */
const ActionsMenu = ({ items, label }) => {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => !rootRef.current?.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = () => {
    if (!open && rootRef.current) {
      const { bottom } = rootRef.current.getBoundingClientRect();
      setUp(window.innerHeight - bottom < 60 + items.length * 44);
    }
    setOpen((v) => !v);
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        className="flex size-10 cursor-pointer items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#cf152d]"
      >
        <MoreHorizontal size={18} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className={`absolute right-0 z-20 w-56 rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg ${
            up ? 'bottom-full mb-1' : 'top-full mt-1'
          }`}
        >
          {items.map(({ label: text, icon: Icon, onClick, danger, separatorBefore, disabled, hint }) => (
            <React.Fragment key={text}>
              {separatorBefore && <div role="separator" className="my-1 h-px bg-gray-100" />}
              <button
                type="button"
                role="menuitem"
                disabled={disabled}
                title={hint}
                onClick={() => { setOpen(false); onClick(); }}
                className={`flex h-10 w-full items-center gap-2.5 rounded-lg px-3 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#cf152d] ${
                  disabled
                    ? 'cursor-not-allowed text-gray-400'
                    : danger ? 'cursor-pointer text-[#cf152d] hover:bg-red-50' : 'cursor-pointer text-gray-700 hover:bg-gray-100'
                }`}
              >
                <Icon size={16} className="shrink-0" aria-hidden="true" />
                {text}
              </button>
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
};

export default ActionsMenu;
