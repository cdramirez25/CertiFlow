import React, { useState, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { Config } from '@/shared/api';
import { eventoApi } from '@/entities/evento';
import { Plus, Search, X, Image as ImageIcon, Calendar, AlertTriangle, Trash2, ImageMinus } from 'lucide-react';
import { Modal, ConfirmDialog } from '@/shared/ui';
import { descargarJson, aNombreDeArchivo } from '@/shared/lib';
import { ModalPosicionCampos } from '@/features/position-fields';
import EventsGrid from './EventsGrid.jsx';
import EventsStats from './EventsStats.jsx';
import DuplicateEventModal from './DuplicateEventModal.jsx';
import TransferFieldsModal from './TransferFieldsModal.jsx';

const FILTROS = [
  { id: 'todos', label: 'Todos' },
  { id: 'listos', label: 'Listos' },
  { id: 'pendientes', label: 'Por configurar' },
];

const EventsPanelComponent = () => {
  const [eventos, setEventos] = useState([]);
  const [resumen, setResumen] = useState(null); // { total, listos, pendientes } globales
  const [totalEventos, setTotalEventos] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false); // ya llegó la primera respuesta
  const [error, setError] = useState(null);
  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState('todos');
  const [paginaActual, setPaginaActual] = useState(1);
  const [porPagina] = useState(15);
  const [totalPaginas, setTotalPaginas] = useState(0);

  // Modales
  const [modalEvento, setModalEvento] = useState(false);
  const [modalMode, setModalMode] = useState('add');
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [modalImagen, setModalImagen] = useState(false);
  const [selectedImagen, setSelectedImagen] = useState('');
  const [modalCampos, setModalCampos] = useState(false);
  const [eventoParaCampos, setEventoParaCampos] = useState(null);

  // Duplicar y trasladar campos
  const [eventoDuplicar, setEventoDuplicar] = useState(null);
  const [eventoImportar, setEventoImportar] = useState(null);

  // Confirmaciones
  const [confirmEliminar, setConfirmEliminar] = useState(null); // evento a eliminar
  const [confirmImagen, setConfirmImagen] = useState(null);     // evento al que se le quita la imagen

  // Archivo
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileName, setFileName] = useState('');

  const reqId = useRef(0);
  const primeraBusqueda = useRef(true);
  const primerFiltro = useRef(true);

  useEffect(() => { cargarEventos(1); }, []);

  // Búsqueda en vivo: espera 300 ms después de la última tecla
  useEffect(() => {
    if (primeraBusqueda.current) { primeraBusqueda.current = false; return; }
    const t = setTimeout(() => cargarEventos(1, busqueda), 300);
    return () => clearTimeout(t);
  }, [busqueda]);

  // El filtro por estado se resuelve en el servidor (la paginación y los conteos coinciden)
  useEffect(() => {
    if (primerFiltro.current) { primerFiltro.current = false; return; }
    cargarEventos(1, busqueda, filtro);
  }, [filtro]);

  const cargarEventos = async (pagina = paginaActual, terminoBusqueda = busqueda, estado = filtro) => {
    const id = ++reqId.current; // descarta respuestas viejas si se escribe rápido
    try {
      setLoading(true);
      const data = await eventoApi.listar({ pagina, porPagina, busqueda: terminoBusqueda, estado });
      if (id !== reqId.current) return;
      if (data.success) {
        setEventos(data.eventos);
        setResumen(data.resumen);
        setTotalEventos(data.total);
        setPaginaActual(data.pagina_actual);
        setTotalPaginas(data.total_paginas);
        setLoaded(true);
      } else setError(data.message || 'Error al cargar eventos');
    } catch { if (id === reqId.current) setError('Error de conexión al cargar eventos'); }
    finally { if (id === reqId.current) setLoading(false); }
  };

  const limpiarFiltros = () => { setBusqueda(''); setFiltro('todos'); };

  // ── Handlers de modales ────────────────────────────────────────────────────
  const openEventoModal  = (mode, event = null) => { setModalMode(mode); setSelectedEvent(event); setSelectedFile(null); setFileName(''); setModalEvento(true); };
  const closeEventoModal = () => { setModalEvento(false); setSelectedEvent(null); setSelectedFile(null); setFileName(''); };
  const openImagen       = (evento) => { setSelectedImagen(Config.getCertificatesImageUrl(evento.imagen_certificado)); setModalImagen(true); };
  const openCamposModal  = (evento) => { setEventoParaCampos(evento); setModalCampos(true); };
  const closeCamposModal = () => { setModalCampos(false); setEventoParaCampos(null); };

  const handleFileChange = (event) => {
    const file = event.target.files[0];
    if (!file) return;
    if (!['image/jpeg', 'image/jpg', 'image/png'].includes(file.type)) { toast.error('Solo se permiten archivos PNG y JPG'); event.target.value = ''; return; }
    if (file.size > 15 * 1024 * 1024) { toast.error('El archivo es demasiado grande. Máximo 15MB'); event.target.value = ''; return; }
    setSelectedFile(file); setFileName(file.name);
  };

  const handleCambiarPagina = (p) => { if (p >= 1 && p <= totalPaginas) { setPaginaActual(p); cargarEventos(p); } };

  // ── Duplicar y trasladar la configuración de campos ───────────────────────
  const handleDuplicar = async ({ nombre, copiarCampos }) => {
    try {
      const data = await eventoApi.duplicar(eventoDuplicar.id, { nombre, copiarCampos });
      if (data.success) {
        await cargarEventos();
        toast.success(data.message || 'Evento duplicado correctamente');
        return true;
      }
      toast.error(data.message || 'No se pudo duplicar el evento');
    } catch { toast.error('No se pudo duplicar el evento'); }
    return false;
  };

  const handleExportar = async (evento) => {
    try {
      const data = await eventoApi.exportarCampos(evento.id);
      if (!data.success) { toast.error(data.message || 'No se pudo exportar'); return; }
      descargarJson(`campos-${aNombreDeArchivo(evento.nombre_evento)}.json`, data.config);
      toast.success('Configuración de campos exportada');
    } catch { toast.error('No se pudo exportar la configuración'); }
  };

  const handleImportar = async (fuente) => {
    try {
      const data = fuente.config
        ? await eventoApi.importarCampos(eventoImportar.id, fuente.config)
        : await eventoApi.copiarCampos(fuente.origenId, eventoImportar.id);
      if (data.success) {
        await cargarEventos();
        toast.success(data.message || 'Campos aplicados correctamente');
        if (data.proporcion_distinta) {
          toast.warning('Las imágenes tienen proporciones distintas. Revisa las posiciones en "Editar campos".');
        }
        return true;
      }
      toast.error(data.message || 'No se pudieron importar los campos');
    } catch { toast.error('No se pudieron importar los campos'); }
    return false;
  };

  const handleDeleteImage = async () => {
    const evento = confirmImagen;
    setConfirmImagen(null);
    try {
      const data = await eventoApi.quitarImagen(evento.id);
      if (data.success) {
        await cargarEventos();
        // Si el modal de edición sigue abierto, que deje de mostrar la imagen quitada
        setSelectedEvent((prev) => (prev && prev.id === evento.id ? { ...prev, imagen_certificado: null } : prev));
        toast.success(data.message || 'Imagen eliminada correctamente');
      } else { toast.error(data.message || 'Error al eliminar imagen'); await cargarEventos(); }
    } catch { toast.error('Error al eliminar imagen'); }
  };

  const handleSaveEvent = async (e) => {
    e.preventDefault();
    const nombre_evento = new FormData(e.target).get('nombre_evento');
    try {
      const data = await eventoApi.guardar({
        id: modalMode === 'edit' ? selectedEvent.id : null,
        nombre: nombre_evento,
        imagen: selectedFile,
      });
      if (data.success) {
        await cargarEventos();
        toast.success(data.message || 'Evento guardado correctamente');
        closeEventoModal();
        // Si se subió una imagen nueva, sugerir configurar campos
        if (selectedFile && modalMode === 'add') {
          toast.info('¡Imagen subida! Ahora configura las posiciones de los campos en el certificado.');
        }
        if (data.imagen_cambiada) {
          toast.warning('La imagen cambió — recuerda reconfigurar las posiciones de los campos.');
        }
      } else toast.error(data.message || 'Error al guardar evento');
    } catch { toast.error('Error al guardar evento'); }
  };

  const handleDeleteEvent = async () => {
    const evento = confirmEliminar;
    setConfirmEliminar(null);
    try {
      const data = await eventoApi.eliminar(evento.id);
      if (data.success) toast.success(data.message || 'Evento eliminado correctamente');
      else toast.error(data.message || 'Error al eliminar evento');
      await cargarEventos(); // también si falló: la lista pudo cambiar (otro admin, otra pestaña)
    } catch { toast.error('Error al eliminar evento'); }
  };

  const generarBotonesPaginacion = () => {
    const botones = [];
    const max = 5;
    let ini = Math.max(1, paginaActual - Math.floor(max / 2));
    let fin = Math.min(totalPaginas, ini + max - 1);
    if (fin - ini + 1 < max) ini = Math.max(1, fin - max + 1);
    if (paginaActual > 1) botones.push(<button key="prev" onClick={() => handleCambiarPagina(paginaActual - 1)} className="px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-l-md hover:bg-gray-50 cursor-pointer">Anterior</button>);
    for (let i = ini; i <= fin; i++) botones.push(<button key={i} onClick={() => handleCambiarPagina(i)} className={`px-3 py-2 text-sm font-medium border cursor-pointer ${i === paginaActual ? 'bg-[#cf152d] text-white border-[#cf152d]' : 'text-gray-500 bg-white border-gray-300 hover:bg-gray-50'}`}>{i}</button>);
    if (paginaActual < totalPaginas) botones.push(<button key="next" onClick={() => handleCambiarPagina(paginaActual + 1)} className="px-3 py-2 text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-r-md hover:bg-gray-50 cursor-pointer">Siguiente</button>);
    return botones;
  };

  if (error) return (
    <div className="bg-gray-50 flex items-center justify-center min-h-screen">
      <div className="bg-white p-8 rounded-lg shadow-lg text-center">
        <svg className="mx-auto h-12 w-12 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
        <h3 className="mt-2 text-lg font-medium text-gray-900">Error</h3>
        <p className="mt-1 text-sm text-gray-500">{error}</p>
        <button onClick={() => { setError(null); cargarEventos(1); }} className="mt-4 bg-[#cf152d] text-white px-4 py-2 rounded-lg hover:bg-[#cf152d]/90 transition-colors cursor-pointer">Reintentar</button>
      </div>
    </div>
  );

  const filtrando = !!busqueda || filtro !== 'todos';

  return (
    <div className="bg-gray-50">
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {/* Encabezado */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Eventos</h1>
            {filtrando && (
              <p className="mt-1 text-sm text-gray-500" aria-live="polite">
                {totalEventos} {totalEventos === 1 ? 'resultado' : 'resultados'}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => openEventoModal('add')}
            className="flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#cf152d] px-4 text-sm font-medium text-white shadow-sm transition-colors hover:bg-[#b01226] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cf152d]"
          >
            <Plus size={18} aria-hidden="true" />
            Agregar evento
          </button>
        </div>

        <div className="mt-6"><EventsStats resumen={resumen} /></div>

        {/* Búsqueda y filtro */}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
            <input
              type="search"
              name="buscar-evento"
              autoComplete="off"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              aria-label="Buscar eventos"
              placeholder="Buscar evento…"
              className="h-10 w-full rounded-lg border border-gray-300 bg-white pl-9 pr-9 text-sm transition-colors focus:border-[#cf152d] focus:ring-2 focus:ring-[#cf152d]/20 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {busqueda && (
              <button type="button" onClick={() => setBusqueda('')} aria-label="Limpiar búsqueda" className="absolute right-1.5 top-1/2 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-600">
                <X className="size-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div role="group" aria-label="Filtrar por estado" className="flex self-start rounded-lg bg-gray-100 p-1">
            {FILTROS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setFiltro(id)}
                aria-pressed={filtro === id}
                className={`h-8 cursor-pointer rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#cf152d] ${
                  filtro === id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Tarjetas */}
        <section className="mt-4" aria-label="Lista de eventos">
          <EventsGrid
            eventos={eventos}
            loading={loading && !loaded}
            refreshing={loading && loaded}
            busqueda={busqueda}
            filtrando={filtrando}
            onClear={limpiarFiltros}
            onAdd={() => openEventoModal('add')}
            onEdit={(ev) => openEventoModal('edit', ev)}
            onDuplicar={setEventoDuplicar}
            onImportar={setEventoImportar}
            onExportar={handleExportar}
            onVerImagen={openImagen}
            onCampos={openCamposModal}
            onQuitarImagen={setConfirmImagen}
            onEliminar={setConfirmEliminar}
          />

          {totalPaginas > 1 && (
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-gray-600">Mostrando <span className="font-medium">{((paginaActual - 1) * porPagina) + 1}</span> a <span className="font-medium">{Math.min(paginaActual * porPagina, totalEventos)}</span> de <span className="font-medium">{totalEventos}</span></p>
              <div className="flex space-x-1">{generarBotonesPaginacion()}</div>
            </div>
          )}
        </section>
      </main>

      {/* ── Duplicar / importar campos ── */}
      <DuplicateEventModal isOpen={!!eventoDuplicar} evento={eventoDuplicar} onClose={() => setEventoDuplicar(null)} onSubmit={handleDuplicar} />
      <TransferFieldsModal isOpen={!!eventoImportar} evento={eventoImportar} onClose={() => setEventoImportar(null)} onApply={handleImportar} />

      {/* ── Confirmaciones ── */}
      <ConfirmDialog
        isOpen={!!confirmEliminar}
        icon={<Trash2 size={22} aria-hidden="true" />}
        title="¿Eliminar evento?"
        description={confirmEliminar ? `Se eliminará "${confirmEliminar.nombre_evento}", su imagen y la posición de sus campos. Esta acción no se puede deshacer.` : ''}
        confirmLabel="Eliminar evento"
        onConfirm={handleDeleteEvent}
        onCancel={() => setConfirmEliminar(null)}
      />
      <ConfirmDialog
        isOpen={!!confirmImagen}
        icon={<ImageMinus size={22} aria-hidden="true" />}
        title="¿Quitar la imagen?"
        description="También se borrarán las posiciones de los campos y tendrás que configurarlas de nuevo con la imagen nueva."
        confirmLabel="Quitar imagen"
        onConfirm={handleDeleteImage}
        onCancel={() => setConfirmImagen(null)}
      />

      {/* ── Modal agregar / editar evento ── */}
      <Modal
        isOpen={modalEvento}
        onClose={closeEventoModal}
        title={modalMode === 'add' ? 'Agregar Evento' : 'Editar Evento'}
        icon={<Calendar className="w-6 h-6 text-white" />}
        iconBg="bg-[#cf152d]"
      >
        <form onSubmit={handleSaveEvent} className="space-y-4">
          <div>
            <label htmlFor="nombre-evento" className="block text-sm font-medium text-gray-700 mb-2">Nombre del Evento</label>
            <input
              id="nombre-evento"
              type="text"
              name="nombre_evento"
              autoComplete="off"
              defaultValue={selectedEvent?.nombre_evento || ''}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#cf152d]/20 focus:border-[#cf152d] transition-all duration-200"
              placeholder="Ej: JETS 2026"
              required
            />
          </div>
          <div>
            <label htmlFor="imagen-evento" className="block text-sm font-medium text-gray-700 mb-2">Imagen del Certificado</label>
            <input
              id="imagen-evento"
              type="file"
              accept=".jpg,.jpeg,.png"
              onChange={handleFileChange}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#cf152d]/20 focus:border-[#cf152d] transition-all duration-200"
            />
            {fileName && (
              <div className="flex items-center space-x-2 p-2 bg-green-50 rounded-lg mt-2">
                <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
                <span className="text-sm text-green-700">{fileName}</span>
              </div>
            )}
            {selectedEvent?.imagen_certificado && !fileName && (
              <div className="flex items-center justify-between gap-3 p-2 bg-blue-50 rounded-lg mt-2">
                <span className="text-sm text-blue-700 truncate">Imagen actual: {selectedEvent.imagen_certificado}</span>
                <button
                  type="button"
                  onClick={() => setConfirmImagen(selectedEvent)}
                  className="shrink-0 text-red-600 hover:text-red-800 text-sm font-medium cursor-pointer"
                >
                  Quitar
                </button>
              </div>
            )}
            {selectedEvent?.imagen_certificado && fileName && (
              <div className="flex items-center space-x-2 p-2 bg-amber-50 border border-amber-200 rounded-lg mt-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                <span className="text-xs text-amber-700">
                  Al cambiar la imagen, las posiciones de campos configuradas se eliminarán y deberás reconfigurarlas.
                </span>
              </div>
            )}
            <p className="mt-1 text-sm text-gray-500">Solo PNG y JPG. Máximo 15MB.</p>
          </div>
          <div className="flex space-x-3 pt-2">
            <button type="button" onClick={closeEventoModal} className="flex-1 px-4 py-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer">Cancelar</button>
            <button type="submit" className="flex-1 px-4 py-3 bg-[#cf152d] text-white rounded-lg hover:bg-[#cf152d]/90 transition-colors cursor-pointer">
              {modalMode === 'add' ? 'Agregar' : 'Guardar'}
            </button>
          </div>
        </form>
      </Modal>

      {/* ── Modal ver imagen ── */}
      <Modal
        isOpen={modalImagen}
        onClose={() => setModalImagen(false)}
        title="Vista Previa de Imagen"
        icon={<ImageIcon className="w-6 h-6 text-blue-600" />}
        iconBg="bg-blue-100"
        maxWidth="max-w-4xl"
      >
        <div className="w-full h-96 bg-gray-100 rounded-lg overflow-hidden flex items-center justify-center">
          <img
            src={selectedImagen}
            alt="Certificado"
            className="max-w-full max-h-full object-contain rounded-lg"
            onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
          />
          <div style={{ display: 'none' }} className="flex-col items-center justify-center p-4">
            <svg className="h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <p className="mt-2 text-sm text-gray-500">No se pudo cargar la imagen</p>
          </div>
        </div>
      </Modal>

      {/* ── Modal configurar posición de campos ── */}
      <ModalPosicionCampos
        isOpen={modalCampos}
        onClose={closeCamposModal}
        evento={eventoParaCampos}
        onGuardado={cargarEventos}
      />
    </div>
  );
};

export default EventsPanelComponent;
