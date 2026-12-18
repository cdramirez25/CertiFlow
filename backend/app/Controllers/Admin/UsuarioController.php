<?php
declare(strict_types=1);

namespace App\Controllers\Admin;

use App\Core\Controller;
use App\Core\Request;
use App\Models\Administrador;
use App\Models\Evento;
use App\Models\Usuario;
use App\Services\CsvReader;
use App\Services\PasswordHasher;
use App\Services\TokenService;

/**
 * Panel admin: usuarios, permisos de administrador y carga masiva de usuarios.
 */
final class UsuarioController extends Controller
{
    private const TIPOS_ARCHIVO = [
        'text/csv',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ];

    public function verificarCodigo(Request $request): array
    {
        // El id sale del token "pendiente" (AdminPendienteMiddleware), no del body
        $adminId = $request->userId();
        $this->requerir($request, ['codigo']);

        $guardado = (new Administrador())->codigoActivo($adminId);
        if ($guardado === null) {
            return $this->fail('No tienes permisos de administrador');
        }
        if (PasswordHasher::verify((string) $request->input('codigo'), $guardado)) {
            return $this->ok('Código verificado correctamente', [
                'token'      => TokenService::issue($adminId, TokenService::SCOPE_ADMIN),
                'expires_in' => TokenService::ttl(TokenService::SCOPE_ADMIN),
            ]);
        }
        return $this->fail('Código de administrador incorrecto');
    }

    public function index(Request $request): array
    {
        [$pagina, $porPagina] = $this->paginacion($request, 20);
        $busqueda = trim((string) $request->input('busqueda', ''));

        $tipo = (string) $request->input('tipo', 'todos');
        if (!in_array($tipo, ['todos', 'administradores', 'usuarios'], true)) {
            $tipo = 'todos';
        }

        $modelo = new Usuario();
        [$usuarios, $total] = $modelo->paginar($pagina, $porPagina, $busqueda, $tipo);

        return [
            'success'       => true,
            'usuarios'      => $usuarios,
            'resumen'       => $modelo->conteos(),
            'total'         => $total,
            'pagina_actual' => $pagina,
            'por_pagina'    => $porPagina,
            'total_paginas' => ceil($total / $porPagina),
        ];
    }

    public function store(Request $request): array
    {
        $this->requerir($request, ['user_data']);
        $d = (array) $request->input('user_data');

        $nombre = trim((string) ($d['nombre'] ?? ''));
        $apellido = trim((string) ($d['apellido'] ?? ''));
        $usuario = trim((string) ($d['usuario'] ?? ''));
        $contrasena = (string) ($d['contrasena'] ?? '');
        if ($nombre === '' || $apellido === '' || $usuario === '' || $contrasena === '') {
            return $this->fail('Todos los campos son requeridos');
        }

        // Opcional: crearlo ya como administrador (es_admin + codigo_admin)
        $esAdmin     = filter_var($d['es_admin'] ?? false, FILTER_VALIDATE_BOOLEAN);
        $codigoAdmin = (string) ($d['codigo_admin'] ?? '');
        if ($esAdmin && $codigoAdmin === '') {
            return $this->fail('El código de administrador es requerido');
        }

        $modelo = new Usuario();
        if ($modelo->usuarioExiste($usuario)) {
            return $this->fail('El usuario ya existe');
        }

        $hash = PasswordHasher::hash($contrasena);
        try {
            if (!$esAdmin) {
                $modelo->crear($nombre, $apellido, $usuario, $hash);
                return $this->ok('Usuario agregado correctamente');
            }

            // Usuario + permiso de admin en una sola transacción: o se crean los dos o ninguno.
            $admins = new Administrador();
            $modelo->transaction(function () use ($modelo, $admins, $nombre, $apellido, $usuario, $hash, $codigoAdmin) {
                $id = $modelo->crear($nombre, $apellido, $usuario, $hash);
                $admins->crear($id, PasswordHasher::hash($codigoAdmin));
            });
            return $this->ok('Administrador agregado correctamente');
        } catch (\PDOException $e) {
            // Otra petición creó el mismo usuario entre la comprobación y el INSERT
            if ($this->esDuplicado($e)) {
                return $this->fail('El usuario ya existe');
            }
            throw $e;
        }
    }

    public function update(Request $request): array
    {
        $this->requerir($request, ['user_data', 'user_id']);
        $id = (int) $request->input('user_id');
        $d  = (array) $request->input('user_data');

        $modelo = new Usuario();
        if (!$modelo->existe($id)) {
            return $this->fail('El usuario no existe');
        }

        $nombre = trim((string) ($d['nombre'] ?? ''));
        $apellido = trim((string) ($d['apellido'] ?? ''));
        $usuario = trim((string) ($d['usuario'] ?? ''));
        if ($nombre === '' || $apellido === '' || $usuario === '') {
            return $this->fail('Nombre, apellido y usuario son requeridos');
        }
        if ($modelo->usuarioExiste($usuario, $id)) {
            return $this->fail('El nombre de usuario ya existe');
        }

        $contrasena = (string) ($d['contrasena'] ?? '');
        try {
            $modelo->actualizar($id, $nombre, $apellido, $usuario, $contrasena !== '' ? PasswordHasher::hash($contrasena) : null);
        } catch (\PDOException $e) {
            if ($this->esDuplicado($e)) {
                return $this->fail('El nombre de usuario ya existe');
            }
            throw $e;
        }
        return $this->ok('Usuario actualizado correctamente');
    }

    public function destroy(Request $request): array
    {
        $this->requerir($request, ['user_id']);
        $id = (int) $request->input('user_id');

        $modelo = new Usuario();
        if (!$modelo->existe($id)) {
            return $this->fail('El usuario no existe');
        }
        $modelo->eliminar($id);
        return $this->ok('Usuario, participaciones y permisos de administrador eliminados correctamente');
    }

    public function darAdmin(Request $request): array
    {
        $this->requerir($request, ['user_id', 'codigo']);
        $id     = (int) $request->input('user_id');
        $codigo = (string) $request->input('codigo');

        if (!(new Usuario())->existe($id)) {
            return $this->fail('El usuario no existe');
        }
        $admins = new Administrador();
        if ($admins->esActivo($id)) {
            return $this->fail('El usuario ya es administrador');
        }
        if ($codigo === '') {
            return $this->fail('El código de administrador es requerido');
        }

        // Se guarda hasheado: es como lo compara verificarCodigo() (y como viene en init.sql).
        try {
            $admins->crear($id, PasswordHasher::hash($codigo));
        } catch (\PDOException $e) {
            if ($this->esDuplicado($e)) {
                return $this->fail('El usuario ya es administrador');
            }
            throw $e;
        }
        return $this->ok('Usuario promovido a administrador correctamente');
    }

    public function quitarAdmin(Request $request): array
    {
        $this->requerir($request, ['user_id']);
        $id = (int) $request->input('user_id');

        if (!(new Usuario())->existe($id)) {
            return $this->fail('El usuario no existe');
        }
        $admins = new Administrador();
        if (!$admins->esActivo($id)) {
            return $this->fail('El usuario no es administrador');
        }
        $admins->eliminar($id);
        return $this->ok('Privilegios de administrador removidos correctamente');
    }

    public function subirArchivo(Request $request): array
    {
        $archivo = $request->file('archivo');
        if (!$archivo || $archivo['error'] !== UPLOAD_ERR_OK) {
            return $this->fail('Error al subir el archivo');
        }
        if (!in_array($archivo['type'], self::TIPOS_ARCHIVO, true)) {
            return $this->fail('Solo se permiten archivos CSV y Excel (.xls, .xlsx)');
        }
        if ($archivo['size'] > 5 * 1024 * 1024) {
            return $this->fail('El archivo es demasiado grande. Máximo 5MB');
        }
        if (strtolower(pathinfo($archivo['name'], PATHINFO_EXTENSION)) !== 'csv') {
            return $this->fail('Soporte para Excel será implementado próximamente. Por favor use archivos CSV.');
        }

        $csv = CsvReader::leer($archivo['tmp_name'], ['nombre', 'apellido', 'usuario', 'contrasena']);
        if (!$csv['success']) {
            return $csv;
        }

        $modelo = new Usuario();
        $exitosos = 0;
        $duplicados = 0;
        $errores = [];

        foreach ($csv['filas'] as $f) {
            $fila = $f['_fila'];
            if ($f['nombre'] === '' || $f['apellido'] === '' || $f['usuario'] === '' || $f['contrasena'] === '') {
                $errores[] = "Fila $fila: Todos los campos son requeridos";
                continue;
            }
            if (strlen($f['nombre']) > 100 || strlen($f['apellido']) > 100) {
                $errores[] = "Fila $fila: Nombre y apellido no pueden exceder 100 caracteres";
                continue;
            }
            if (strlen($f['usuario']) > 50) {
                $errores[] = "Fila $fila: Usuario no puede exceder 50 caracteres";
                continue;
            }
            if ($modelo->usuarioExiste($f['usuario'])) {
                $duplicados++;
                continue;
            }
            try {
                $modelo->crear($f['nombre'], $f['apellido'], $f['usuario'], PasswordHasher::hash($f['contrasena']));
                $exitosos++;
            } catch (\PDOException $e) {
                if ($this->esDuplicado($e)) {
                    $duplicados++;
                    continue;
                }
                error_log('[CertiFlow] carga masiva usuarios: ' . $e->getMessage());
                $errores[] = "Fila $fila: Error al insertar el usuario";
            }
        }

        $msg = 'Proceso completado. ';
        if ($exitosos > 0)   { $msg .= "$exitosos usuarios agregados. "; }
        if ($duplicados > 0) { $msg .= "$duplicados duplicados omitidos. "; }
        if ($errores)        { $msg .= count($errores) . ' errores encontrados.'; }

        return [
            'success'    => true,
            'message'    => $msg,
            'exitosos'   => $exitosos,
            'duplicados' => $duplicados,
            'errores'    => $errores,
        ];
    }

    /** Datos de referencia para armar el CSV de participaciones. */
    public function referencia(Request $request): array
    {
        return [
            'success'  => true,
            'usuarios' => (new Usuario())->noAdministradores(),
            'eventos'  => (new Evento())->todosParaReferencia(),
        ];
    }
}
