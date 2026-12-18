<?php
declare(strict_types=1);

use App\Controllers\Admin\EventoController;
use App\Controllers\Admin\ParticipacionController;
use App\Controllers\Admin\UsuarioController;
use App\Controllers\AuthController;
use App\Controllers\CertificadoController;
use App\Core\Router;
use App\Middleware\AdminMiddleware;
use App\Middleware\AdminPendienteMiddleware;
use App\Middleware\UsuarioMiddleware;

/** @var Router $router */

// Cada ruta responde en su URL original (el frontend no cambia) y en un alias /api/...
// ── Estudiantes ───────────────────────────────────────────────────────────────
$router->route('POST', ['/login.php', '/api/login'],               [AuthController::class, 'login']);
$router->route('POST', ['/certificados.php', '/api/certificados'], [CertificadoController::class, 'index'],      [UsuarioMiddleware::class]);
$router->route('GET',  ['/download.php', '/api/download'],         [CertificadoController::class, 'descargar'], [UsuarioMiddleware::class]);

// Descarga de un certificado por un administrador (GET con ?userId=&eventoId=&certificateId=)
$router->route('GET', ['/admin_download.php', '/api/admin/download'], [CertificadoController::class, 'descargarComoAdmin'], [AdminMiddleware::class]);

// ── Panel de administración: POST /admin.php  {"action": "...", ...}  + Authorization: Bearer <token> ──
$admin = ['/admin.php', '/api/admin'];
$guard = [AdminMiddleware::class];

// Segundo factor del login de admin: pide el token "pendiente" (contraseña ya validada) y entrega el token de admin
$router->action($admin, 'verificar_codigo_admin', [UsuarioController::class, 'verificarCodigo'], [AdminPendienteMiddleware::class]);
$router->actionFallback($admin, $guard);

// Usuarios y permisos
$router->action($admin, 'obtener_usuarios',                     [UsuarioController::class, 'index'],       $guard);
$router->action($admin, 'agregar_usuario',                      [UsuarioController::class, 'store'],       $guard);
$router->action($admin, 'editar_usuario',                       [UsuarioController::class, 'update'],      $guard);
$router->action($admin, 'eliminar_usuario',                     [UsuarioController::class, 'destroy'],     $guard);
$router->action($admin, 'dar_admin',                            [UsuarioController::class, 'darAdmin'],    $guard);
$router->action($admin, 'quitar_admin',                         [UsuarioController::class, 'quitarAdmin'], $guard);
$router->action($admin, 'subir_usuarios_archivo',               [UsuarioController::class, 'subirArchivo'], $guard);
$router->action($admin, 'obtener_usuarios_eventos_referencia',  [UsuarioController::class, 'referencia'],  $guard);

// Eventos y campos del certificado
$router->action($admin, 'obtener_eventos',        [EventoController::class, 'index'],         $guard);
$router->action($admin, 'agregar_evento',         [EventoController::class, 'store'],         $guard);
$router->action($admin, 'editar_evento',          [EventoController::class, 'update'],        $guard);
$router->action($admin, 'eliminar_evento',        [EventoController::class, 'destroy'],       $guard);
$router->action($admin, 'eliminar_imagen_evento', [EventoController::class, 'quitarImagen'],  $guard);
$router->action($admin, 'obtener_campos_evento',  [EventoController::class, 'campos'],        $guard);
$router->action($admin, 'guardar_campos_evento',  [EventoController::class, 'guardarCampos'], $guard);
$router->action($admin, 'eliminar_campo_evento',  [EventoController::class, 'eliminarCampo'], $guard);
$router->action($admin, 'duplicar_evento',        [EventoController::class, 'duplicar'],      $guard);
$router->action($admin, 'exportar_campos_evento', [EventoController::class, 'exportarCampos'], $guard);
$router->action($admin, 'importar_campos_evento', [EventoController::class, 'importarCampos'], $guard);
$router->action($admin, 'copiar_campos_evento',   [EventoController::class, 'copiarCampos'],  $guard);

// Participaciones
$router->action($admin, 'obtener_participaciones_usuario', [ParticipacionController::class, 'deUsuario'],     $guard);
$router->action($admin, 'agregar_participacion',           [ParticipacionController::class, 'store'],         $guard);
$router->action($admin, 'editar_participacion',            [ParticipacionController::class, 'update'],        $guard);
$router->action($admin, 'eliminar_participacion',          [ParticipacionController::class, 'destroy'],       $guard);
$router->action($admin, 'subir_participaciones_archivo',   [ParticipacionController::class, 'subirArchivo'],  $guard);
