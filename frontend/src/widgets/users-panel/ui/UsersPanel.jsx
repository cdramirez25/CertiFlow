import React, { useState, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { usuarioApi } from '@/entities/usuario';
import { participacionApi } from '@/entities/participacion';
import { Shield, Plus, UserMinus, Upload, FileText, Search, X, Users, Download, CheckCircle, AlertCircle } from 'lucide-react';
import * as XLSX from 'xlsx';
import { Modal, ConfirmDialog } from '@/shared/ui';
import { UserModal } from '@/features/edit-user';
import { ModalParticipaciones } from '@/features/manage-participations';
import UsersList from './UsersList.jsx';
import UsersStats from './UsersStats.jsx';

const AdminPanelComponent = () => {
  const [usuarios, setUsuarios] = useState([]);
  const [resumen, setResumen] = useState(null); // { total, administradores, usuarios } globales
  const [totalUsuarios, setTotalUsuarios] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false); // ya llegó la primera respuesta
  const [error, setError] = useState(null);
  const [filtro, setFiltro] = useState('todos');
  const [paginaActual, setPaginaActual] = useState(1);
  const [porPagina] = useState(20);
  const [totalPaginas, setTotalPaginas] = useState(0);
  const [busqueda, setBusqueda] = useState('');

  // Modales
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [userModalMode, setUserModalMode] = useState('add');
  const [selectedUser, setSelectedUser] = useState(null);
  const [modalParticipaciones, setModalParticipaciones] = useState(false);
  const [modalDarAdmin, setModalDarAdmin] = useState(false);
  const [modalSubirArchivo, setModalSubirArchivo] = useState(false);
  const [modalRegistroMasivo, setModalRegistroMasivo] = useState(false);
  const [confirmQuitar, setConfirmQuitar] = useState(null); // usuario al que se le quitará el admin

  // Subir archivo
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileName, setFileName] = useState('');
  const [uploading, setUploading] = useState(false);

  // Registro masivo a eventos
  const [rmFile, setRmFile]               = useState(null);
  const [rmFileName, setRmFileName]       = useState('');
  const [rmUploading, setRmUploading]     = useState(false);
  const [rmDescargando, setRmDescargando] = useState(false);
  const [rmResultado, setRmResultado]     = useState(null); // { exitosos, duplicados, errores[] }

  const reqId = useRef(0);
  const primeraBusqueda = useRef(true);
  const primerFiltro = useRef(true);

  useEffect(() => { cargarUsuarios(1, busqueda); }, []);

  // El filtro por tipo se resuelve en el servidor (así la paginación y los conteos coinciden)
  useEffect(() => {
    if (primerFiltro.current) { primerFiltro.current = false; return; }
    cargarUsuarios(1, busqueda, filtro);
  }, [filtro]);

  // Búsqueda en vivo: espera 300 ms después de la última tecla
  useEffect(() => {
    if (primeraBusqueda.current) { primeraBusqueda.current = false; return; }
    const t = setTimeout(() => cargarUsuarios(1, busqueda), 300);
    return () => clearTimeout(t);
  }, [busqueda]);

  const cargarUsuarios = async (pagina = paginaActual, terminoBusqueda = busqueda, tipo = filtro) => {
    const id = ++reqId.current; // descarta respuestas viejas si se escribe rápido
    try {
      setLoading(true);
      const data = await usuarioApi.listar({ pagina, porPagina, busqueda: terminoBusqueda, tipo });
      if (id !== reqId.current) return;
      if (data.success) { setUsuarios(data.usuarios); setResumen(data.resumen); setTotalUsuarios(data.total); setPaginaActual(data.pagina_actual); setTotalPaginas(data.total_paginas); setLoaded(true); }
      else setError(data.message || 'Error al cargar usuarios');
    } catch { if (id === reqId.current) setError('Error de conexión al cargar usuarios'); }
    finally { if (id === reqId.current) setLoading(false); }
  };

  const handleBusquedaChange = (e) => setBusqueda(e.target.value);
  const limpiarBusqueda = () => setBusqueda('');

  // ── Handlers de modales ───────────────────────────────────────────────────
  const openUserModal = (mode, user = null) => { setUserModalMode(mode); setSelectedUser(user); setUserModalOpen(true); };
  const closeUserModal = () => { setUserModalOpen(false); setSelectedUser(null); };
  const openParticipaciones = (user) => { setSelectedUser(user); setModalParticipaciones(true); };
  const closeParticipaciones = () => { setModalParticipaciones(false); setSelectedUser(null); };
  const openDarAdmin = (user) => { setSelectedUser(user); setModalDarAdmin(true); };
  const closeDarAdmin = () => { setModalDarAdmin(false); setSelectedUser(null); };
  const closeSubirArchivo = () => { setModalSubirArchivo(false); setSelectedFile(null); setFileName(''); };
  const closeRegistroMasivo = () => { setModalRegistroMasivo(false); setRmFile(null); setRmFileName(''); setRmResultado(null); };

  // ── Acciones ──────────────────────────────────────────────────────────────
  const handleSaveUser = async (formData) => {
    try {
      const data = userModalMode === 'add'
        ? await usuarioApi.agregar(formData)
        : await usuarioApi.editar(selectedUser.id, formData);
      if (data.success) { await cargarUsuarios(); toast.success(data.message || 'Usuario guardado correctamente'); }
      else { toast.error(data.message || 'Error al guardar usuario'); throw new Error(data.message); }
    } catch { toast.error('Error al guardar usuario'); throw new Error('Error al guardar usuario'); }
  };

  const handleDeleteUser = async (userId) => {
    try {
      const data = await usuarioApi.eliminar(userId);
      if (data.success) { await cargarUsuarios(); toast.success(data.message || 'Usuario eliminado correctamente'); }
      else { toast.error(data.message || 'Error al eliminar usuario'); throw new Error(data.message); }
    } catch { toast.error('Error al eliminar usuario'); throw new Error('Error al eliminar usuario'); }
  };

  const handleQuitarAdmin = async (usuario) => {
    setConfirmQuitar(null);
    try {
      const data = await usuarioApi.quitarAdmin(usuario.id);
      if (data.success) { await cargarUsuarios(); toast.success('Privilegios de administrador removidos correctamente'); }
      else { toast.error(data.message || 'Error al quitar admin'); throw new Error(data.message); }
    } catch { toast.error('Error al quitar admin al usuario'); }
  };

  const handleConfirmarDarAdmin = async (e) => {
    e.preventDefault();
    const codigo = new FormData(e.target).get('codigo');
    try {
      const data = await usuarioApi.darAdmin(selectedUser.id, codigo);
      if (data.success) { await cargarUsuarios(); closeDarAdmin(); toast.success('Usuario promovido a administrador correctamente'); }
      else { toast.error(data.message || 'Error al dar admin'); throw new Error(data.message); }
    } catch { toast.error('Error al dar admin al usuario'); }
  };

  const handleFileChange = (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const allowed = ['text/csv', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
    if (!allowed.includes(file.type)) { toast.error('Solo se permiten archivos CSV y Excel (.xls, .xlsx)'); event.target.value = ''; return; }
    if (file.size > 5 * 1024 * 1024) { toast.error('El archivo es demasiado grande. Máximo 5MB'); event.target.value = ''; return; }
    setSelectedFile(file); setFileName(file.name);
  };

  const handleUploadFile = async () => {
    if (!selectedFile) { toast.error('Por favor selecciona un archivo'); return; }
    try {
      setUploading(true);
      const data = await usuarioApi.subirArchivo(selectedFile);
      if (data.success) { await cargarUsuarios(); toast.success(data.message); closeSubirArchivo(); }
      else toast.error(data.message);
    } catch { toast.error('Error al subir archivo'); }
    finally { setUploading(false); }
  };

  const handleDescargarReferencia = async () => {
    try {
      setRmDescargando(true);
      const data = await usuarioApi.referencia();
      if (!data.success) { toast.error(data.message || 'Error al obtener datos'); return; }

      // Hoja 1: Usuarios
      const wsUsuarios = XLSX.utils.json_to_sheet(
        data.usuarios.map(u => ({ Usuario: u.usuario, Nombre: u.nombre, Apellido: u.apellido }))
      );
      wsUsuarios['!cols'] = [{ wch: 20 }, { wch: 25 }, { wch: 25 }];

      // Hoja 2: Eventos
      const wsEventos = XLSX.utils.json_to_sheet(
        data.eventos.map(e => ({ ID: e.id, Evento: e.nombre_evento }))
      );
      wsEventos['!cols'] = [{ wch: 8 }, { wch: 40 }];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, wsUsuarios, 'Usuarios');
      XLSX.utils.book_append_sheet(wb, wsEventos, 'Eventos');
      XLSX.writeFile(wb, 'referencia_participaciones.xlsx');
      toast.success('Archivo de referencia descargado');
    } catch { toast.error('Error al generar el archivo'); }
    finally { setRmDescargando(false); }
  };

  const handleSubirParticipaciones = async () => {
    if (!rmFile) { toast.error('Selecciona un archivo CSV'); return; }
    try {
      setRmUploading(true);
      setRmResultado(null);
      const data = await participacionApi.subirArchivo(rmFile);
      if (data.success) {
        setRmResultado({ exitosos: data.exitosos, duplicados: data.duplicados, errores: data.errores || [] });
        if (data.exitosos > 0) await cargarUsuarios(1, busqueda);
        if (data.errores?.length === 0) toast.success(data.message);
        else toast.warning(data.message);
      } else { toast.error(data.message || 'Error al procesar el archivo'); }
    } catch { toast.error('Error al subir el archivo'); }
    finally { setRmUploading(false); }
  };

  const handleCambiarPagina = (p) => { if (p >= 1 && p <= totalPaginas) { setPaginaActual(p); cargarUsuarios(p, busqueda); } };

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

  // ── Loading / Error ────────────────────────────────────────────────────────
  if (error) return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="bg-white p-8 rounded-lg shadow-lg text-center">
        <svg className="mx-auto h-12 w-12 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16.5c-.77.833.192 2.5 1.732 2.5z" /></svg>
        <h3 className="mt-2 text-lg font-medium text-gray-900">Error</h3>
        <p className="mt-1 text-sm text-gray-500">{error}</p>
        <button onClick={() => { setError(null); cargarUsuarios(1, busqueda); }} className="mt-4 bg-[#cf152d] text-white px-4 py-2 rounded-lg hover:bg-[#cf152d]/90 transition-colors cursor-pointer">Reintentar</button>
      </div>
    </div>
  );

  const chips = [
    { id: 'todos', label: 'Todos' },
    { id: 'administradores', label: 'Administradores' },
    { id: 'usuarios', label: 'Usuarios' },
  ];
  const btnSecundario = 'flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-gray-300 bg-white px-3.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cf152d]';

  return (
    <div className="bg-gray-50">
      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {/* Encabezado */}
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">Usuarios</h1>
            {(busqueda || filtro !== 'todos') && (
              <p className="mt-1 text-sm text-gray-500" aria-live="polite">
                {totalUsuarios} {totalUsuarios === 1 ? 'resultado' : 'resultados'}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setModalSubirArchivo(true)} className={btnSecundario}>
              <Upload size={16} aria-hidden="true" />Subir archivo
            </button>
            <button type="button" onClick={() => setModalRegistroMasivo(true)} className={btnSecundario}>
              <Users size={16} aria-hidden="true" />Registrar en eventos
            </button>
            <button
              type="button"
              onClick={() => openUserModal('add')}
              className="flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#cf152d] px-4 text-sm font-medium text-white shadow-sm transition-colors hover:bg-[#b01226] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cf152d]"
            >
              <Plus size={18} aria-hidden="true" />
              Agregar usuario
            </button>
          </div>
        </div>

        <div className="mt-6"><UsersStats resumen={resumen} /></div>

        {/* Lista */}
        <section className="mt-4 rounded-xl border border-gray-200 bg-white shadow-sm" aria-label="Lista de usuarios">
          <div className="flex flex-col gap-3 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
              <input
                type="search"
                name="buscar-usuario"
                autoComplete="off"
                value={busqueda}
                onChange={handleBusquedaChange}
                aria-label="Buscar usuarios"
                placeholder="Buscar por nombre o usuario…"
                className="h-10 w-full rounded-lg border border-gray-300 pl-9 pr-9 text-sm transition-colors focus:border-[#cf152d] focus:ring-2 focus:ring-[#cf152d]/20 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
              />
              {busqueda && (
                <button type="button" onClick={limpiarBusqueda} aria-label="Limpiar búsqueda" className="absolute right-1.5 top-1/2 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-600">
                  <X className="size-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div role="group" aria-label="Filtrar por tipo" className="flex rounded-lg bg-gray-100 p-1">
                {chips.map(({ id, label }) => (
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
          </div>

          <UsersList
            usuarios={usuarios}
            loading={loading && !loaded}
            refreshing={loading && loaded}
            busqueda={busqueda}
            onClearSearch={limpiarBusqueda}
            onAdd={() => openUserModal('add')}
            onEdit={(u) => openUserModal('edit', u)}
            onDelete={(u) => openUserModal('delete', u)}
            onParticipaciones={openParticipaciones}
            onDarAdmin={openDarAdmin}
            onQuitarAdmin={setConfirmQuitar}
          />

          {totalPaginas > 1 && (
            <div className="flex flex-col gap-3 border-t border-gray-200 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-gray-600">Mostrando <span className="font-medium">{((paginaActual - 1) * porPagina) + 1}</span> a <span className="font-medium">{Math.min(paginaActual * porPagina, totalUsuarios)}</span> de <span className="font-medium">{totalUsuarios}</span></p>
              <div className="flex space-x-1">{generarBotonesPaginacion()}</div>
            </div>
          )}
        </section>
      </main>

      <ConfirmDialog
        isOpen={!!confirmQuitar}
        icon={<UserMinus size={22} aria-hidden="true" />}
        title="¿Quitar administrador?"
        description={confirmQuitar ? `${confirmQuitar.nombre} ${confirmQuitar.apellido} dejará de acceder al panel de administración.` : ''}
        confirmLabel="Quitar administrador"
        onConfirm={() => handleQuitarAdmin(confirmQuitar)}
        onCancel={() => setConfirmQuitar(null)}
      />

      {/* ── UserModal (agregar / editar / eliminar) ── */}
      <UserModal isOpen={userModalOpen} onClose={closeUserModal} mode={userModalMode} user={selectedUser} onSave={handleSaveUser} onDelete={handleDeleteUser} />

      {/* ── Modal participaciones ── */}
      <ModalParticipaciones isOpen={modalParticipaciones} onClose={closeParticipaciones} user={selectedUser} />

      {/* ── Modal dar admin ── */}
      <Modal
        isOpen={modalDarAdmin}
        onClose={closeDarAdmin}
        title="Dar Administrador"
        icon={<Shield className="w-6 h-6 text-orange-600" />}
        iconBg="bg-orange-100"
      >
        <form onSubmit={handleConfirmarDarAdmin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Usuario</label>
            <input type="text" value={`${selectedUser?.nombre} ${selectedUser?.apellido} (${selectedUser?.usuario})`} disabled className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 text-gray-500" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Código de Administrador</label>
            <input type="text" name="codigo" className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#cf152d]/20 focus:border-[#cf152d] transition-all duration-200" placeholder="Ingresa el código de administrador" required />
            <p className="mt-1 text-sm text-gray-500">Este código será usado para acceder al panel de administración</p>
          </div>
          <div className="flex space-x-3 pt-2">
            <button type="button" onClick={closeDarAdmin} className="flex-1 px-4 py-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer">Cancelar</button>
            <button type="submit" className="flex-1 px-4 py-3 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors cursor-pointer">Dar Administrador</button>
          </div>
        </form>
      </Modal>

      {/* ── Modal subir archivo ── */}
      <Modal
        isOpen={modalSubirArchivo}
        onClose={closeSubirArchivo}
        title="Subir Usuarios desde Archivo"
        icon={<FileText className="w-6 h-6 text-green-600" />}
        iconBg="bg-green-100"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Seleccionar Archivo</label>
            <input type="file" accept=".csv,.xls,.xlsx" onChange={handleFileChange} className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#cf152d]/20 focus:border-[#cf152d] transition-all duration-200" />
            {fileName && (
              <div className="flex items-center space-x-2 p-2 bg-green-50 rounded-lg mt-2">
                <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" /></svg>
                <span className="text-sm text-green-700">{fileName}</span>
              </div>
            )}
          </div>
          <div className="bg-blue-50 p-4 rounded-lg text-sm text-blue-700 space-y-1">
            <p className="font-medium text-blue-900">Formato requerido:</p>
            <p>• Columnas: <strong>nombre, apellido, usuario, contrasena</strong></p>
            <p>• La primera fila debe ser el encabezado</p>
            <p>• Las contraseñas se encriptarán automáticamente</p>
            <p>• Usuarios duplicados serán omitidos</p>
          </div>
          <div className="flex space-x-3 pt-2">
            <button onClick={closeSubirArchivo} className="flex-1 px-4 py-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer">Cancelar</button>
            <button onClick={handleUploadFile} disabled={!selectedFile || uploading} className="flex-1 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2">
              {uploading ? (<><svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" /></svg><span>Procesando...</span></>) : (<><Upload size={16} /><span>Subir Archivo</span></>)}
            </button>
          </div>
        </div>
      </Modal>

      {/* ── Modal registro masivo a eventos ── */}
      <Modal
        isOpen={modalRegistroMasivo}
        onClose={closeRegistroMasivo}
        title="Registrar Usuarios en Eventos"
        icon={<Users className="w-6 h-6 text-blue-600" />}
        iconBg="bg-blue-100"
        maxWidth="max-w-2xl"
        scrollable
      >
        <div className="space-y-5">

          {/* Instrucciones */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-blue-800 space-y-1">
            <p className="font-semibold text-blue-900">Formato del archivo CSV requerido:</p>
            <p>El archivo debe tener exactamente estas 4 columnas en la primera fila:</p>
            <code className="block bg-white border border-blue-200 rounded px-3 py-1.5 text-xs text-blue-900 font-mono mt-1">
              usuario, evento_id, nro_certificado, estado_pago
            </code>
            <p className="mt-2">• <strong>usuario</strong>: nombre de usuario del estudiante (campo <em>usuario</em> en el sistema)</p>
            <p>• <strong>evento_id</strong>: ID numérico del evento</p>
            <p>• <strong>nro_certificado</strong>: número o código del certificado</p>
            <p>• <strong>estado_pago</strong>: debe ser exactamente <strong>pagado</strong> o <strong>pendiente</strong></p>
            <p className="mt-2 text-blue-700">Un mismo usuario puede aparecer en múltiples filas (una por evento). Los duplicados se omiten sin cancelar la carga.</p>
          </div>

          {/* Botón descargar referencia */}
          <div>
            <p className="text-sm font-medium text-gray-700 mb-2">Paso 1 — Descarga la referencia de usuarios y eventos</p>
            <button
              onClick={handleDescargarReferencia}
              disabled={rmDescargando}
              className="flex items-center space-x-2 px-4 py-2.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
            >
              {rmDescargando
                ? <><svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" /></svg><span>Generando...</span></>
                : <><Download size={16} /><span>Descargar Usuarios y Eventos (Excel)</span></>
              }
            </button>
            <p className="text-xs text-gray-500 mt-1">Genera un Excel con dos pestañas: <strong>Usuarios</strong> (con su campo usuario) y <strong>Eventos</strong> (con sus IDs).</p>
          </div>

          {/* Upload CSV */}
          <div>
            <p className="text-sm font-medium text-gray-700 mb-2">Paso 2 — Sube el archivo CSV con las participaciones</p>
            <input
              type="file"
              accept=".csv"
              onChange={(e) => {
                const f = e.target.files[0];
                if (!f) return;
                if (!f.name.endsWith('.csv')) { toast.error('Solo se permiten archivos CSV'); e.target.value = ''; return; }
                if (f.size > 5 * 1024 * 1024) { toast.error('Máximo 5MB'); e.target.value = ''; return; }
                setRmFile(f); setRmFileName(f.name); setRmResultado(null);
              }}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-200 focus:border-blue-500 transition-all duration-200 text-sm"
            />
            {rmFileName && (
              <div className="flex items-center space-x-2 p-2 bg-green-50 rounded-lg mt-2">
                <CheckCircle className="w-4 h-4 text-green-600 flex-shrink-0" />
                <span className="text-sm text-green-700">{rmFileName}</span>
              </div>
            )}
          </div>

          {/* Botones acción */}
          <div className="flex space-x-3">
            <button onClick={closeRegistroMasivo} className="flex-1 px-4 py-3 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer text-sm">Cancelar</button>
            <button
              onClick={handleSubirParticipaciones}
              disabled={!rmFile || rmUploading}
              className="flex-1 px-4 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2 text-sm"
            >
              {rmUploading
                ? <><svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" /></svg><span>Procesando...</span></>
                : <><Upload size={16} /><span>Registrar Participaciones</span></>
              }
            </button>
          </div>

          {/* Panel de resultados */}
          {rmResultado && (
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <div className="bg-gray-50 px-4 py-3 border-b border-gray-200">
                <h4 className="text-sm font-semibold text-gray-900">Resultado de la carga</h4>
              </div>
              <div className="p-4 space-y-3">
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-center">
                    <p className="text-2xl font-bold text-green-700">{rmResultado.exitosos}</p>
                    <p className="text-xs text-green-600 mt-0.5">Registradas</p>
                  </div>
                  <div className="bg-orange-50 border border-orange-200 rounded-lg p-3 text-center">
                    <p className="text-2xl font-bold text-orange-700">{rmResultado.duplicados}</p>
                    <p className="text-xs text-orange-600 mt-0.5">Duplicados</p>
                  </div>
                  <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-center">
                    <p className="text-2xl font-bold text-red-700">{rmResultado.errores.filter(e => !e.includes('omitido')).length}</p>
                    <p className="text-xs text-red-600 mt-0.5">Errores</p>
                  </div>
                </div>
                {rmResultado.errores.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-gray-700 mb-1.5 flex items-center gap-1"><AlertCircle className="w-3.5 h-3.5 text-orange-500" />Detalle de filas con problemas:</p>
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 max-h-40 overflow-y-auto space-y-1">
                      {rmResultado.errores.map((e, i) => (
                        <p key={i} className={`text-xs ${e.includes('omitido') ? 'text-orange-600' : 'text-red-600'}`}>• {e}</p>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

        </div>
      </Modal>
    </div>
  );
};

export default AdminPanelComponent;