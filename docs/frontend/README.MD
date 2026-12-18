# Frontend — Sistema de Certificados

## Arquitectura: Feature-Sliced Design (FSD)

El frontend sigue **FSD**: el código se organiza en **capas** y cada capa solo puede importar de las que tiene **debajo** (nunca hacia arriba ni entre slices de la misma capa). Se importa por capa con el alias `@` (`@/shared/api`, `@/features/sign-in`…), no con `../../..`.

```
frontend/
├── .env                            ← Variables de entorno (URL base de la API)
├── jsconfig.json                   ← Alias "@" para el editor
├── astro.config.mjs                ← Alias "@" para Vite/Astro
└── src/
    ├── app/                        ← Configuración global
    │   └── styles/global.css       ← Estilos globales (importa Tailwind CSS)
    ├── pages/                      ← Rutas de Astro (obligatorio): solo montan una vista
    │   ├── index.astro             ← "/"  → views/login
    │   ├── admin-panel.astro       ← "/admin-panel" (protegida) → views/admin
    │   └── 404.astro               ← Cualquier URL que no exista (responde HTTP 404 real)
    ├── views/                      ← Páginas completas (capa "pages" de FSD; "views" para no chocar con Astro)
    │   ├── login/                  ← Pantalla de login: compone sign-in + view-certificates
    │   └── admin/                  ← Panel de admin: sidebar + sección activa (usuarios / eventos)
    ├── widgets/                    ← Bloques grandes que componen features
    │   ├── admin-sidebar/          ← Navegación lateral (colapsable en desktop, cajón en móvil)
    │   ├── users-panel/            ← Gestión de usuarios (KPIs, filtro, lista, cargas masivas)
    │   └── events-panel/           ← Gestión de eventos (tarjetas, duplicar, copiar campos, participantes)
    ├── features/                   ← Acciones del usuario
    │   ├── sign-in/                ← Formulario de login + modal del código de admin
    │   ├── view-certificates/      ← Mis certificados y descarga del PDF
    │   ├── edit-user/              ← Modal agregar/editar usuario
    │   ├── manage-participations/  ← Participaciones de un usuario (alta, edición, baja, descarga)
    │   └── position-fields/        ← Editor visual de la posición de los campos del certificado
    ├── entities/                   ← Entidades del negocio: su API (qué se pide al backend)
    │   ├── session/                ← login y verificación del código de admin
    │   ├── certificado/            ← listar y descargar MIS certificados
    │   ├── usuario/  evento/  participacion/
    └── shared/                     ← Sin lógica de negocio, reutilizable
        ├── api/                    ← Cliente HTTP único (agrega el token) + Config
        ├── config/api.js           ← URLs de la API
        ├── lib/session.js          ← Guarda/lee el token de sesión
        └── ui/                     ← Modal, ConfirmDialog, ActionsMenu, StatTile, UserAvatar
```

Orden de capas (de arriba a abajo): `app` → `pages/views` → `widgets` → `features` → `entities` → `shared`. Cada slice expone su API pública en un `index.js`; desde fuera solo se importa eso.

**Por qué el panel de usuarios es un *widget* y no un feature:** abre el modal de participaciones, que es otro feature. Un feature no puede importar a otro, así que quien los junta es una capa superior.

### Autenticación en el frontend

1. `features/sign-in` llama a `entities/session` → el backend devuelve un **token firmado**.
2. `shared/lib/session.js` lo guarda: estudiante o admin sin verificar → `sessionStorage` (solo esa pestaña); admin verificado → `localStorage` (`adminSession`) y una cookie **sin token** para el guard de `admin-panel.astro`.
3. `shared/api/client.js` es el **único** sitio que hace `fetch`: agrega `Authorization: Bearer <token>` y, si el servidor responde 401 (o 403 en el panel), limpia la sesión y manda al login.
4. Ya no se envía `admin_user_id` ni `usuario_id`: el servidor saca la identidad del token.

El flujo de login completo está descrito en `docs/backend/README.md` (sección *Autenticación*).

### Convenciones de la interfaz del panel

Las pantallas de Usuarios, Eventos y el modal de Participantes comparten las mismas reglas:

- **Búsqueda en vivo** con *debounce* de 300 ms y un `reqId` que descarta respuestas viejas si se escribe rápido (la respuesta de una búsqueda anterior nunca pisa a la actual).
- **Filtros, conteos y paginación en el servidor:** el filtro por tipo/estado viaja al backend, así que el total, las páginas y los indicadores siempre coinciden con lo que se ve.
- **Esqueleto animado (`animate-pulse`) en cada carga:** primera vez, búsqueda, filtro y cambio de página. Tiene tantas filas o tarjetas como la lista anterior para que el contenido no salte. Respeta `prefers-reduced-motion`.
- **Indicadores (KPI)** con `StatTile`: totales globales, no dependen de la búsqueda.
- **Confirmaciones** con `ConfirmDialog` para toda acción destructiva; las acciones deshabilitadas explican el motivo con un tooltip (`hint`).
- **Tema:** claro, color de marca `#cf152d` (hover `#b01226`). Accesibilidad: etiquetas en iconos, `focus-visible`, `aria-pressed` en filtros, `role="status"` en los esqueletos.

---

## Descripción de archivos

### `.env`
Contiene la URL base de la API del backend. **No debe subirse al repositorio.**

```env
VITE_API_BASE_URL=https://tu-dominio.com/backend/src/
```

---

### `package.json`
Define las dependencias y scripts del proyecto. Stack principal:

| Paquete              | Versión   | Uso                                                    |
|----------------------|-----------|--------------------------------------------------------|
| `astro`              | ^7.3.5    | Framework principal (SSR + páginas)                    |
| `@astrojs/react`     | ^7.0.0    | Integración de React en Astro                          |
| `react`              | ^19.3.0   | Librería de UI                                         |
| `tailwindcss`        | ^4.3.3    | Estilos utilitarios                                    |
| `@tailwindcss/vite`  | ^4.3.3    | Plugin de Tailwind para Vite                           |
| `lucide-react`       | ^1.49.0   | Íconos                                                 |
| `sonner`             | ^2.0.8    | Notificaciones toast                                   |
| `xlsx`               | ^0.18.5   | Generación de archivos Excel (.xlsx) en el navegador   |

**Scripts disponibles:**
```bash
pnpm dev         # Servidor de desarrollo
pnpm build       # Build de producción
pnpm preview     # Vista previa del build
```

---

### `src/app/styles/global.css`
Punto de entrada de estilos. Únicamente importa Tailwind CSS v4.

---

### `src/shared/config/api.js`
Objeto de configuración centralizado que expone la URL base de la API y los endpoints disponibles. Lee `VITE_API_BASE_URL` desde el `.env` y, si no existe, usa `http://localhost/certiflow/backend/src/` como fallback.

**Métodos disponibles:**
- `Config.getLoginUrl()` → URL del endpoint de login
- `Config.getCertificadosUrl()` → URL del endpoint de certificados
- `Config.getDownloadUrl()` → URL del endpoint de descarga PDF
- `Config.getAdminUrl()` → URL del endpoint de administración
- `Config.getAdminDownloadUrl()` → URL de la descarga de certificados para administradores
- `Config.getCertificatesImageUrl(filename)` → URL de una imagen de certificado

---

### `src/pages/index.astro`
Página raíz del sitio (`/`). Renderiza `LoginView` (`views/login`) en modo `client:only="react"`. No realiza ninguna verificación de sesión en el servidor.

---

### `src/pages/admin-panel.astro`
Página protegida (`/admin-panel`). Antes de renderizar, verifica en el servidor que la cookie `adminSession` exista y que el usuario sea un administrador verificado. Si no cumple las condiciones, redirige a `/`.

---

### `src/views/login/` + `src/features/sign-in/` + `src/features/view-certificates/`
Pantalla inicial del sistema (`LoginView` compone dos features):

1. **Login:** Permite al usuario autenticarse con usuario y contraseña. Si el usuario es administrador, solicita además un código secreto de verificación. Al terminar guarda el token (ver *Autenticación en el frontend*).
2. **Descarga de certificados** (`CertificatesModal`): Una vez autenticado, pide **sus** certificados al servidor y muestra la lista de certificados del usuario con su estado de pago. Los certificados con estado `pagado` permiten descargar el PDF.

---

### `src/views/admin/ui/AdminView.jsx`
Layout del panel de administración. Compone `AdminSidebar` (navegación), `MobileMenuButton` (botón flotante en móvil) y la sección activa. Contiene el estado de la vista: sección activa, sidebar contraído (se recuerda en `localStorage`), cajón móvil abierto y confirmación de cierre de sesión.

**Secciones disponibles:**
- `usuarios` → `UsersPanel`
- `eventos` → `EventsPanel`

Al cargar, verifica que exista una sesión de administrador con token y que el usuario sea un administrador verificado; si no, redirige a `/`. Cerrar sesión pide confirmación.

---

### `src/widgets/admin-sidebar/`
- **`AdminSidebar.jsx`** — Desktop (≥ `lg`): fijo a la izquierda y se contrae a solo iconos con animación de ancho. Móvil (< `lg`): cajón que se desliza desde la izquierda sobre un fondo oscuro; se cierra con Escape o al tocar fuera, bloquea el scroll del fondo y mueve el foco al cajón. Es un componente controlado.
- **`MobileMenuButton.jsx`** — Botón que abre el cajón en móvil.

---

### `src/pages/404.astro`
Página para cualquier URL inexistente. Astro la devuelve con estado HTTP 404 real y `noindex`. Es animada solo con CSS/SVG (sin librerías): los dígitos caen con rebote, el escudo aparece, dibuja su visto y emite aros, hay certificados flotando de fondo con paralaje al mover el mouse y muestra la ruta que se intentó abrir. Respeta `prefers-reduced-motion` (sin animaciones queda todo visible).

---

### `src/widgets/users-panel/`
Gestión de usuarios (`UsersPanel.jsx` es el contenedor; el resto son piezas de presentación):

- **`UsersStats.jsx`** — Tres indicadores: Total, Administradores y Usuarios (conteos del servidor).
- **`UsersList.jsx`** — Tabla desde `md` y tarjetas en pantallas pequeñas. Botón de editar siempre visible y menú "⋯" (`ActionsMenu`) con *Ver participaciones*, *Dar/Quitar administrador* y *Eliminar usuario*. Esqueleto mientras carga y estado vacío con acción.
- **`UserRoleBadge.jsx`** — Insignia Administrador / Usuario.

`UsersPanel` permite al administrador:

- Listar usuarios (20 por página) con búsqueda en vivo por nombre, apellido o usuario y filtro **Todos / Administradores / Usuarios**.
- Agregar, editar y eliminar usuarios. Al agregar se puede **crear ya como administrador** (interruptor + código) en una sola operación; un usuario existente se promueve con *Dar administrador*.
- Carga masiva de usuarios desde un CSV (**Subir archivo**).
- Registrar participaciones de forma masiva (**Registrar en eventos**): descarga un Excel de referencia con las pestañas *Usuarios* y *Eventos* y sube un CSV con `usuario`, `evento_id`, `nro_certificado`, `estado_pago`; muestra contadores de registradas, duplicados y errores por fila.
- Ver y gestionar las participaciones de cada usuario.

---

### `src/widgets/events-panel/`
Gestión de eventos (`EventsPanel.jsx` es el contenedor):

- **`EventsStats.jsx`** — Total, Listos y Por configurar (en móvil "Pendientes").
- **`EventsGrid.jsx`** — Cuadrícula de tarjetas, esqueleto y estado vacío.
- **`EventCard.jsx`** — Miniatura del certificado (al tocarla se abre la imagen), **estado** (*Listo · N campos*, *Falta la imagen*, *Faltan los campos*), contador de participantes (abre el modal de participantes) y la acción principal según el estado: *Subir imagen*, *Configurar campos* o *Editar campos*. Menú "⋯": *Editar evento*, *Ver participantes*, *Duplicar evento*, *Ver imagen*, *Quitar imagen*, *Copiar campos de otro evento…* y *Eliminar evento* (deshabilitado si el evento tiene participantes).
- **`DuplicateEventModal.jsx`** — Duplica un evento: nombre editable (por defecto "Copia de …") y opción de copiar también la posición de los campos. **La imagen se copia como archivo nuevo**: cada evento tiene el suyo, así que quitar o cambiar la imagen de uno no afecta al otro. Los participantes no se copian.
- **`TransferFieldsModal.jsx`** — Copia la posición de los campos de otro evento (selector con los eventos que ya tienen campos). Avisa si va a reemplazar los campos actuales y, si las imágenes tienen distinta proporción, que se revisen las posiciones.
- **`EventParticipantsModal.jsx`** — Participantes del evento (solo lectura): resumen Total / Pagados / Pendientes, búsqueda en vivo (nombre, usuario o nº de certificado), filtro **Todos / Pagados / Pendientes**, paginación (6 por página) y esqueleto de carga.

`EventsPanel` también contiene el modal de agregar/editar evento (nombre + imagen), la vista previa de la imagen, las confirmaciones (*Eliminar evento*, *Quitar la imagen*) y abre el editor visual de campos (`ModalPosicionCampos`). Lista 15 eventos por página con búsqueda en vivo por nombre y filtro por estado.

---

### `src/shared/ui/Modal.jsx`
Componente modal base completamente reutilizable. Todos los demás modales del sistema lo utilizan como esqueleto visual.

**Props disponibles:**

| Prop          | Tipo        | Default           | Descripción                                      |
|---------------|-------------|-------------------|--------------------------------------------------|
| `isOpen`      | `boolean`   | —                 | Controla visibilidad del modal                   |
| `onClose`     | `function`  | —                 | Callback al cerrar                               |
| `title`       | `string`    | —                 | Título del header                                |
| `icon`        | `ReactNode` | —                 | Ícono en el header                               |
| `iconBg`      | `string`    | `bg-[#cf152d]/10` | Clase Tailwind para fondo del ícono              |
| `maxWidth`    | `string`    | `max-w-md`        | Clase Tailwind de ancho máximo                   |
| `backdrop`    | `string`    | `bg-black/50`     | Clase Tailwind del overlay de fondo              |
| `zIndex`      | `string`    | `z-50`            | Clase Tailwind de z-index                        |
| `scrollable`  | `boolean`   | `false`           | Habilita scroll interno para contenido largo     |
| `titleAction` | `ReactNode` | —                 | Elemento extra junto al botón cerrar             |
| `children`    | `ReactNode` | —                 | Contenido del modal                              |

El botón de cerrar tiene `aria-label="Cerrar"`.

---

### Otros componentes de `src/shared/ui/`

| Componente      | Para qué sirve                                                                                          |
|-----------------|---------------------------------------------------------------------------------------------------------|
| `ConfirmDialog` | Diálogo sí/no (`title`, `description`, `icon`, `confirmLabel`, `cancelLabel`, `onConfirm`, `onCancel`). Escape o tocar el fondo cancelan. |
| `ActionsMenu`   | Menú "⋯" de una fila/tarjeta. `items: [{ label, icon, onClick, danger?, separatorBefore?, disabled?, hint? }]`. Se cierra con clic fuera o Escape y abre hacia arriba si no hay espacio. |
| `StatTile`      | Indicador compacto (icono, etiqueta, número). `short` es la etiqueta abreviada para móvil.              |
| `UserAvatar`    | Avatar con iniciales (los administradores con el tono de la marca).                                     |

---

### `src/features/edit-user/ui/UserModal.jsx`
Modal CRUD para usuarios. Soporta tres modos controlados por la prop `mode`:

- **`add`** — Formulario para crear un nuevo usuario (nombre, apellido, usuario, contraseña requerida)
- **`edit`** — Formulario para editar un usuario existente (contraseña opcional)
- **`delete`** — Pantalla de confirmación para eliminar un usuario

Incluye validación de campos en el cliente y toggle para mostrar/ocultar contraseña.

---

### `src/features/manage-participations/ui/ModalParticipaciones.jsx`
Modal para gestionar las participaciones de un usuario en eventos. Permite:

- Ver todas las participaciones del usuario (evento, número de certificado, estado de pago).
- Agregar una nueva participación a un evento.
- Editar el número de certificado y el estado de pago de una participación existente.
- Eliminar una participación.
- Descargar el certificado en PDF de participaciones con estado `pagado`.

---

### `src/features/position-fields/ui/ModalPosicionCampos.jsx`
Editor visual interactivo para configurar la posición de los campos de texto en el certificado. Muestra la imagen de fondo del evento y permite al administrador hacer clic o arrastrar para posicionar los campos. Las posiciones se guardan como porcentaje (x_pct, y_pct) relativo al tamaño real de la imagen, para que sean independientes de la resolución.

**Campos configurables:**
- `nombre_apellido` — Nombre completo (Nombre + Apellido)
- `apellido_nombre` — Nombre completo invertido (Apellido + Nombre)
- `nro_certificado` — Número de certificado

También permite configurar tamaño de fuente y estilo (`Normal`, `Negrita`, `Cursiva`, `Negrita+Cursiva`) para cada campo de forma independiente.