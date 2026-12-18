# Backend — Sistema de Certificados

API REST en PHP 8.2 con arquitectura **MVC** (modelos, controladores y rutas), sin framework. Toda petición entra por un único *front controller* (`public/index.php`), que la enruta a un controlador; los controladores usan modelos (todo el SQL) y servicios (PDF, CSV, imágenes).

> La "vista" de una API es la respuesta JSON, que se construye en `Core/Response.php`. La interfaz que ve el usuario es el frontend (Astro + React).

## Estructura

```
backend/
├── .env                        ← Variables de entorno (opcional con Docker; ver .env.example)
├── composer.json               ← TCPDF + autoload PSR-4 (namespace App\)
├── public/                     ← Única carpeta que sirve Apache (DocumentRoot)
│   ├── index.php               ← Front controller: arranca el router
│   └── certificates/           ← Imágenes de fondo de los certificados (JPG/PNG)
├── routes/
│   └── api.php                 ← Tabla de rutas (URL → controlador::método)
├── app/
│   ├── Core/                   ← Infraestructura del "mini framework"
│   │   ├── Router.php          ← Enruta por URL+método y por `action`
│   │   ├── Request.php         ← Lee JSON, FormData, query y archivos
│   │   ├── Response.php        ← Respuesta JSON
│   │   ├── HttpException.php   ← Error con código HTTP
│   │   ├── Database.php        ← Conexión PDO única
│   │   ├── Env.php             ← Variables de entorno
│   │   ├── Controller.php      ← Base de controladores (validación, ok/fail)
│   │   └── Model.php           ← Base de modelos (consultas preparadas, transacciones)
│   ├── Middleware/             ← Autenticación por token (ver "Autenticación")
│   │   ├── TokenMiddleware.php         ← Base: valida el token y fija el usuario
│   │   ├── UsuarioMiddleware.php       ← Estudiante con sesión (certificados, descarga)
│   │   ├── AdminPendienteMiddleware.php← Admin con contraseña, falta el código
│   │   └── AdminMiddleware.php         ← Admin con código verificado y activo en la BD
│   ├── Controllers/
│   │   ├── AuthController.php          ← login
│   │   ├── CertificadoController.php   ← listar y descargar certificados
│   │   └── Admin/
│   │       ├── UsuarioController.php
│   │       ├── EventoController.php
│   │       └── ParticipacionController.php
│   ├── Models/                 ← Aquí vive TODO el SQL
│   │   ├── Usuario.php
│   │   ├── Administrador.php
│   │   ├── Evento.php
│   │   ├── EventoCampo.php
│   │   └── Participacion.php
│   └── Services/
│       ├── CertificadoPdf.php  ← Genera el PDF con TCPDF
│       ├── ImageStorage.php    ← Guarda, copia y borra imágenes de certificado
│       ├── CsvReader.php       ← Lee y valida CSV de cargas masivas
│       ├── TokenService.php    ← Emite y valida los tokens firmados (JWT HS256)
│       └── PasswordHasher.php  ← Hash de contraseñas (hoy MD5, un solo lugar para cambiarlo)
└── tests/
    └── smoke.sh                ← Prueba de humo de toda la API (140+ comprobaciones; crea datos `zz_*` y los borra)
```

### Flujo de una petición

```
Apache ─► public/index.php ─► Router ─► (Middleware) ─► Controller ─► Model (SQL)
                                                            │              
                                                            └─► Service (PDF / CSV / imágenes)
                                                            │
                                                          Response (JSON)
```

## Configuración

Variables (Docker las define en `docker-compose.yml`; fuera de Docker se leen de `backend/.env`; las de entorno tienen prioridad):

| Variable        | Por defecto             | Descripción                                                   |
|-----------------|-------------------------|---------------------------------------------------------------|
| `DB_HOST`       | `localhost`             | Host de MySQL (`db` dentro de Docker)                         |
| `DB_NAME`       | `certiflow`             | Nombre de la base de datos                                    |
| `DB_USER`       | `root`                  | Usuario                                                       |
| `DB_PASS`       | *(vacío)*               | Contraseña                                                    |
| `APP_BASE_PATH` | `/certiflow/backend/src`| Prefijo de URL que se ignora al enrutar (ver abajo)           |
| `APP_DEBUG`     | `false`                 | `true` añade el detalle del error a las respuestas 500        |
| `CORS_ORIGIN`   | `*`                     | Origen permitido por CORS                                     |
| `JWT_SECRET`    | *(obligatoria)*         | Clave que firma los tokens de sesión (mín. 32 caracteres). En Docker `docker-compose.yml` trae una **solo para desarrollo**; en producción define la tuya |

Genera una clave con `php -r "echo bin2hex(random_bytes(32));"`. Si cambias `JWT_SECRET`, todas las sesiones abiertas dejan de ser válidas.

## Autenticación

El servidor ya **no confía en ningún id que mande el cliente**. Al iniciar sesión entrega un token firmado (JWT, `TokenService`) y el cliente lo manda en cada petición:

```
Authorization: Bearer <token>
```

Si alguien cambia el id o el alcance dentro del token, la firma deja de coincidir y se rechaza (401).

| Alcance (`scope`) | Cómo se obtiene                                   | Dura   | Sirve para                                      |
|-------------------|---------------------------------------------------|--------|-------------------------------------------------|
| `user`            | `login.php` con un estudiante                     | 2 h    | `certificados.php`, `download.php` (solo los suyos) |
| `admin_pending`   | `login.php` con un administrador (falta el código)| 10 min | solo `verificar_codigo_admin`                   |
| `admin`           | `verificar_codigo_admin` con el código correcto   | 8 h    | `admin.php` y `admin_download.php`              |

- `certificados.php` y `download.php` sacan el id **del token**: un `usuario_id` en el body o un `userId` en la URL se ignoran. Nadie puede ver ni descargar certificados ajenos.
- `AdminMiddleware` además comprueba en la base de datos que el usuario **siga siendo administrador activo** en cada petición, así que `quitar_admin` surte efecto al instante.
- Respuestas: **401** sin token, token inválido o expirado; **403** token válido pero de otro alcance (p. ej. estudiante en el panel).

## Compatibilidad con el frontend

Las URL **no cambiaron**: el frontend sigue llamando a `…/login.php`, `…/certificados.php`, `…/download.php`, `…/admin.php` y a `…/certificates/<imagen>`, con los mismos cuerpos y respuestas. Cada ruta además responde en un alias limpio: `/api/login`, `/api/certificados`, `/api/download` y `/api/admin`.

Con Docker, Apache sirve `backend/public` en la raíz y también bajo `/certiflow/backend/src/` (alias), así que la URL por defecto del frontend (`http://localhost/certiflow/backend/src/`) funciona sin tocar nada.

---

## Endpoints

### `POST /login.php`
Autentica a un usuario con su nombre de usuario y contraseña. Devuelve los datos del usuario y si es administrador.

**Body (JSON):**
```json
{ "usuario": "nombre_de_usuario", "contrasena": "contraseña_en_texto_plano" }
```

**Respuesta exitosa:**
```json
{
  "success": true,
  "message": "Sesión iniciada correctamente",
  "token": "eyJhbGciOiJIUzI1NiIs…",
  "expires_in": 7200,
  "user": { "id": 1, "nombre": "Cristian David", "apellido": "Ramirez Callejas", "usuario": "636443", "is_admin": false }
}
```
Si falla: `{"success": false, "message": "...", "error_type": "user_not_found" | "wrong_password"}`.

---

### `POST /certificados.php`
Lista **los certificados del usuario con sesión iniciada** (nombre del evento, número de certificado, estado de pago e imagen de fondo). Requiere `Authorization: Bearer <token de estudiante>`; no recibe ningún id: el usuario sale del token.

**Body (JSON):** `{}`

**Respuesta exitosa:**
```json
{
  "success": true,
  "total": 1,
  "certificados": [
    {
      "nro_certificado": "CERT-001", "evento_id": 3, "estado_pago": "pagado",
      "nombre_evento": "Jets 2024", "imagen_certificado": "archivo.jpg",
      "nombre": "Cristian David", "apellido": "Ramirez Callejas"
    }
  ]
}
```

---

### `GET /download.php?eventoId=3&certificateId=CERT-001`
Genera y descarga **tu** certificado en PDF con TCPDF: imagen de fondo del evento + nombre y número de certificado en las posiciones configuradas desde el panel. Solo si el estado de pago es `pagado`. Requiere el token de estudiante; el dueño es el usuario del token.

### `GET /admin_download.php?userId=1&eventoId=3&certificateId=CERT-001`
Lo mismo, pero para que un **administrador** descargue el certificado de cualquier usuario (lo usa el modal de participaciones del panel). Requiere el token de admin.

- Posiciones guardadas en % de la imagen; el punto marcado es el **centro** del texto.
- El tamaño y la orientación del PDF salen de las dimensiones reales de la imagen del evento (si no hay, A4 vertical).
- Campos soportados: `nombre_apellido`, `apellido_nombre`, `nro_certificado`.
- Errores (JSON): 400 parámetros inválidos, 403 pago pendiente, 404 certificado no encontrado, 500 evento sin campos configurados.

---

### `POST /admin.php` — panel de administración
Un único endpoint; el campo `action` elige la operación. Todas exigen el token de administrador (`AdminMiddleware`), salvo `verificar_codigo_admin`, que usa el token "pendiente" y entrega el de administrador (`token` en la respuesta). El body ya **no** lleva `admin_user_id`.

Las acciones se registran en `routes/api.php` y cada una apunta a un método de controlador:

| `action`                              | Controlador → método                      | Descripción                                                        |
|---------------------------------------|-------------------------------------------|--------------------------------------------------------------------|
| `verificar_codigo_admin`              | UsuarioController → verificarCodigo       | Verifica el código secreto del administrador (sin middleware)      |
| `obtener_usuarios`                    | UsuarioController → index                 | Lista paginada con búsqueda y filtro `tipo` (todos, administradores, usuarios) + `resumen` |
| `agregar_usuario`                     | UsuarioController → store                 | Crea un usuario (opcional: ya como administrador, ver abajo)       |
| `editar_usuario`                      | UsuarioController → update                | Edita nombre, apellido, usuario y/o contraseña                     |
| `eliminar_usuario`                    | UsuarioController → destroy               | Elimina un usuario con sus participaciones y permisos              |
| `dar_admin`                           | UsuarioController → darAdmin              | Promueve a administrador con un código                             |
| `quitar_admin`                        | UsuarioController → quitarAdmin           | Quita los privilegios de administrador                             |
| `subir_usuarios_archivo`              | UsuarioController → subirArchivo          | Carga masiva de usuarios desde CSV                                 |
| `obtener_usuarios_eventos_referencia` | UsuarioController → referencia            | Usuarios (no admin) y eventos para armar el CSV de participaciones |
| `obtener_eventos`                     | EventoController → index                  | Lista paginada con búsqueda y filtro `estado` (todos, listos, pendientes) + `resumen`; cada evento incluye `campos_configurados` y `participantes` |
| `agregar_evento`                      | EventoController → store                  | Crea un evento y opcionalmente sube su imagen                      |
| `editar_evento`                       | EventoController → update                 | Edita un evento y/o reemplaza su imagen                            |
| `eliminar_evento`                     | EventoController → destroy                | Elimina un evento (solo si no tiene participaciones)               |
| `eliminar_imagen_evento`              | EventoController → quitarImagen           | Elimina la imagen y los campos de posición                         |
| `obtener_campos_evento`               | EventoController → campos                 | Campos de posición de un evento                                    |
| `guardar_campos_evento`               | EventoController → guardarCampos          | Guarda/actualiza posiciones (upsert, todo en una transacción)      |
| `eliminar_campo_evento`               | EventoController → eliminarCampo          | Elimina un campo de posición                                       |
| `duplicar_evento`                     | EventoController → duplicar               | Copia el evento con una **copia física** de la imagen (cada evento tiene su archivo); `nombre` y `copiar_campos` opcionales. No copia participantes |
| `copiar_campos_evento`                | EventoController → copiarCampos           | Copia los campos de un evento a otro (reemplaza los del destino) |
| `obtener_participaciones_usuario`     | ParticipacionController → deUsuario       | Participaciones de un usuario                                      |
| `obtener_participantes_evento`        | ParticipacionController → deEvento        | Participantes de un evento: paginado, con `busqueda` (nombre, usuario o nº de certificado) y filtro `estado_pago` (todos, pagado, pendiente) + `resumen` del evento |
| `agregar_participacion`               | ParticipacionController → store           | Asigna un usuario a un evento con su nº de certificado             |
| `editar_participacion`                | ParticipacionController → update          | Edita nº de certificado o estado de pago                           |
| `eliminar_participacion`              | ParticipacionController → destroy         | Elimina una participación                                          |
| `subir_participaciones_archivo`       | ParticipacionController → subirArchivo    | Carga masiva de participaciones desde CSV                          |

**Ejemplo (JSON):**
```json
{
  "action": "agregar_usuario",
  "user_data": { "nombre": "Ana", "apellido": "García", "usuario": "agarcia", "contrasena": "123456" }
}
```
**Paginación:** `por_pagina` tiene un tope de 100 en todas las listas.

**Duplicados por peticiones simultáneas:** si dos peticiones intentan crear el mismo registro a la vez, la base de datos rechaza la segunda (clave única). Los controladores lo traducen a un mensaje normal (`El usuario ya existe`, `El usuario ya participa en este evento`…) y, como red de seguridad, el Router responde `409` en cualquier otra ruta. Nunca llega como un 500.

**Crear un administrador de una vez:** `user_data` acepta además `es_admin: true` y `codigo_admin`. El usuario y su permiso se crean en una sola transacción (o se crean los dos o ninguno). Sin `codigo_admin` se rechaza y no se crea nada. Un usuario ya existente sigue promoviéndose con `dar_admin`. La carga masiva (`subir_usuarios_archivo`) siempre crea usuarios normales.
```json
{
  "action": "agregar_usuario",
  "user_data": { "nombre": "Ana", "apellido": "García", "usuario": "agarcia", "contrasena": "123456", "es_admin": true, "codigo_admin": "4821" }
}
```
Las acciones con archivos (`agregar_evento`, `editar_evento`, `subir_*_archivo`) se envían como `multipart/form-data` (`FormData`).

**CSV de usuarios:** `nombre, apellido, usuario, contrasena` (solo `.csv`; Excel aún no está soportado).

**CSV de participaciones:**
```
usuario, evento_id, nro_certificado, estado_pago
636443, 3, CERT-001, pagado
636444, 3, CERT-002, pendiente
```
Cada fila se valida por separado: los errores se acumulan sin detener la carga y la respuesta trae `exitosos`, `duplicados` y `errores`.


### Duplicar un evento y copiar campos

- **`duplicar_evento`** (`evento_id`, `nombre?`, `copiar_campos?` — por defecto `true`): crea un evento nuevo con el nombre indicado (o `Copia de <nombre>`, máx. 200 caracteres) y **una copia física de la imagen** con un nombre de archivo nuevo. Cada evento es dueño de su archivo, porque borrar un evento o quitarle la imagen borra el archivo; compartirlo dejaría al otro evento sin imagen. Evento, imagen y campos se crean en una sola transacción y, si falla, la imagen copiada se borra para no dejar archivos huérfanos. Los participantes no se copian. Responde `{ id, imagen_copiada }`.
- **`copiar_campos_evento`** (`origen_id`, `destino_id`): reemplaza los campos del destino con los del origen (en una transacción). El destino debe tener imagen y el origen campos configurados. Como las posiciones son porcentajes sirven con cualquier tamaño de imagen; si las proporciones difieren en más de un 2 %, la respuesta trae `proporcion_distinta: true` para que el administrador revise las posiciones.
- Los campos que se guardan o copian se validan igual: solo `nombre_apellido`, `apellido_nombre` y `nro_certificado`, posición entre 0 y 100 %, tamaño de fuente entre 1 y 200, máximo 10 campos.

### Participantes de un evento

`obtener_participantes_evento` (`evento_id`, `busqueda?`, `estado_pago?` = `todos` | `pagado` | `pendiente`, `pagina?`, `por_pagina?`) devuelve la página de participantes (`id`, `usuario_id`, `nombre`, `apellido`, `usuario`, `nro_certificado`, `estado_pago`), el `total` que coincide con la búsqueda y el filtro, y un `resumen` del evento (`total`, `pagados`, `pendientes`) que **no** depende de la búsqueda ni del filtro. Un valor inválido de `estado_pago` se trata como `todos`.

### Respuestas de error
Los errores de la API devuelven `{"success": false, "message": "..."}` con su código HTTP: 400 datos inválidos, 401 sin token o token inválido/expirado, 403 token de otro alcance o ya no es administrador, 404 ruta inexistente, 405 método no permitido, 500 error interno. Los errores de validación de negocio (p. ej. "El usuario ya existe") responden 200 con `success: false`, igual que antes.

---

## Cómo añadir una funcionalidad

1. **Modelo** (`app/Models/…`): un método con la consulta SQL.
2. **Controlador** (`app/Controllers/…`): un método que reciba `Request`, valide y devuelva un `array` (se convierte en JSON) o lance `HttpException`.
3. **Ruta** (`routes/api.php`): `$router->route('POST', '/ruta', [Controlador::class, 'metodo']);` o, para el panel, `$router->action($admin, 'nueva_accion', [...], $guard);` (el middleware decide quién puede entrar).

---

## Tablas de base de datos utilizadas

| Tabla             | Descripción                                                                    |
|-------------------|--------------------------------------------------------------------------------|
| `usuarios`        | Personas a las que se les emite el certificado (también inician sesión)        |
| `administradores` | Usuarios con permisos de administrador y su código secreto                     |
| `eventos`         | Eventos con su imagen de certificado y dimensiones                             |
| `participaciones` | Relación usuario–evento, con número de certificado y estado de pago            |
| `evento_campos`   | Posiciones (en %) y estilos de texto configurados por evento para el PDF       |

---

## Seguridad

- Los errores de PHP no se muestran al cliente (se registran en el log). Los errores de base de datos devuelven un mensaje genérico; con `APP_DEBUG=true` incluyen el detalle.
- Todo el SQL son consultas preparadas, concentradas en `app/Models/`.
- Las imágenes subidas se validan por su contenido real (`getimagesize`), la extensión sale del tipo real y la carpeta `public/certificates/` no ejecuta PHP.
- Las rutas de imágenes en el PDF se validan con `realpath()` contra path traversal; los números de certificado aceptan solo letras, números, guiones y guiones bajos.
- Cabeceras `X-Content-Type-Options` y `X-Frame-Options` en todas las respuestas.

### ⚠️ Pendiente de endurecer

- **Contraseñas y códigos de admin en MD5** (sin sal). Migrar a `password_hash()`/`password_verify()` es un cambio en `Services/PasswordHasher.php` (más ampliar `contrasena` a `VARCHAR(255)` y migrar los usuarios existentes; se puede rehashear en el login).
- **Sin límite de intentos** en `login.php` ni en `verificar_codigo_admin` (fuerza bruta). Conviene un rate limit antes de publicar.
- **Los tokens no se pueden revocar** antes de expirar (sin lista en base de datos). Para el panel se mitiga porque `AdminMiddleware` revalida el rol en cada petición.
- **CORS abierto** (`*`) por defecto; en producción define `CORS_ORIGIN` con la URL del frontend.
- **TCPDF 6.x** tiene un aviso de seguridad abierto (SSRF al cargar recursos remotos, corregido solo en 7.x). CertiFlow no carga URLs ni HTML de usuarios, por eso se ignora explícitamente en `composer.json`; migrar a TCPDF 7 requiere adaptar `Services/CertificadoPdf.php`.
