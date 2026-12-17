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
    │   └── admin-panel.astro       ← "/admin-panel" (protegida) → views/admin
    ├── views/                      ← Páginas completas (capa "pages" de FSD; "views" para no chocar con Astro)
    │   ├── login/                  ← Pantalla de login: compone sign-in + view-certificates
    │   └── admin/                  ← Panel de admin: header, navegación y los dos widgets
    ├── widgets/                    ← Bloques grandes que componen features
    │   ├── users-panel/            ← Gestión de usuarios (tabla, búsqueda, cargas masivas)
    │   └── events-panel/           ← Gestión de eventos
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
        └── ui/Modal.jsx            ← Modal base
```

Orden de capas (de arriba a abajo): `app` → `pages/views` → `widgets` → `features` → `entities` → `shared`. Cada slice expone su API pública en un `index.js`; desde fuera solo se importa eso.

**Por qué el panel de usuarios es un *widget* y no un feature:** abre el modal de participaciones, que es otro feature. Un feature no puede importar a otro, así que quien los junta es una capa superior.

### Autenticación en el frontend

1. `features/sign-in` llama a `entities/session` → el backend devuelve un **token firmado**.
2. `shared/lib/session.js` lo guarda: estudiante o admin sin verificar → `sessionStorage` (solo esa pestaña); admin verificado → `localStorage` (`adminSession`) y una cookie **sin token** para el guard de `admin-panel.astro`.
3. `shared/api/client.js` es el **único** sitio que hace `fetch`: agrega `Authorization: Bearer <token>` y, si el servidor responde 401 (o 403 en el panel), limpia la sesión y manda al login.
4. Ya no se envía `admin_user_id` ni `usuario_id`: el servidor saca la identidad del token.

El flujo de login completo está descrito en `docs/backend/README.md` (sección *Autenticación*).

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
Layout principal del panel de administración. Contiene el header con logo, la navbar de navegación entre secciones y el botón de cerrar sesión. Renderiza `UsersPanel` o `EventsPanel` (widgets) según la sección activa.

**Secciones disponibles:**
- `usuarios` → renderiza `UsersPanel`
- `eventos` → renderiza `EventsPanel`

Al cargar, verifica que exista una sesión de administrador con token en `localStorage` y que el usuario sea un administrador verificado. Si no, redirige a `/`.

---

### `src/widgets/users-panel/ui/UsersPanel.jsx`
Panel de gestión de usuarios. Permite al administrador:

- Listar todos los usuarios con paginación (20 por página) y búsqueda en tiempo real por nombre, apellido o usuario (se activa con botón **Buscar** o tecla Enter).
- Agregar, editar y eliminar usuarios individualmente.
- Carga masiva de usuarios desde un archivo CSV (botón **Subir Archivo**).
- Registrar participaciones en eventos de forma masiva (botón **Registrar en Eventos**):
  - Descarga un Excel de referencia con dos pestañas: **Usuarios** (con el campo `usuario` de cada estudiante) y **Eventos** (con sus IDs), para facilitar la preparación del CSV.
  - Sube un CSV con columnas `usuario`, `evento_id`, `nro_certificado`, `estado_pago` y muestra un panel de resultados con contadores de registradas, duplicados y errores por fila.
- Ver y gestionar las participaciones de cada usuario en eventos.
- Promover o remover permisos de administrador a un usuario.

---

### `src/widgets/events-panel/ui/EventsPanel.jsx`
Panel de gestión de eventos. Permite al administrador:

- Listar todos los eventos con paginación y búsqueda por nombre.
- Agregar, editar y eliminar eventos.
- Subir y reemplazar la imagen de fondo del certificado de cada evento.
- Acceder al editor visual de posición de campos (`ModalPosicionCampos`).
- Ver el indicador de si un evento ya tiene campos de posición configurados.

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