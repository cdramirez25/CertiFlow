<?php
declare(strict_types=1);

namespace App\Models;

use App\Core\Model;

/**
 * Tabla `usuarios`: las personas a las que se les emite el certificado
 * (y que inician sesión para descargarlo).
 */
final class Usuario extends Model
{
    public function find(int $id): ?array
    {
        return $this->fetchOne('SELECT id, nombre, apellido, usuario FROM usuarios WHERE id = :id', [':id' => $id]);
    }

    public function existe(int $id): bool
    {
        return (int) $this->scalar('SELECT COUNT(*) FROM usuarios WHERE id = :id', [':id' => $id]) > 0;
    }

    public function idPorUsuario(string $usuario): ?int
    {
        $id = $this->scalar('SELECT id FROM usuarios WHERE usuario = :u', [':u' => $usuario]);
        return $id === null ? null : (int) $id;
    }

    public function usuarioExiste(string $usuario, ?int $excluirId = null): bool
    {
        if ($excluirId === null) {
            return (int) $this->scalar('SELECT COUNT(*) FROM usuarios WHERE usuario = :u', [':u' => $usuario]) > 0;
        }
        return (int) $this->scalar(
            'SELECT COUNT(*) FROM usuarios WHERE usuario = :u AND id != :id',
            [':u' => $usuario, ':id' => $excluirId]
        ) > 0;
    }

    /** Datos para el login (incluye el hash y si es admin activo). */
    public function paraLogin(string $usuario): ?array
    {
        return $this->fetchOne(
            'SELECT u.id, u.nombre, u.apellido, u.usuario, u.contrasena,
                    CASE WHEN a.id IS NOT NULL THEN 1 ELSE 0 END AS is_admin
             FROM usuarios u
             LEFT JOIN administradores a ON u.id = a.usuario_id AND a.activo = 1
             WHERE u.usuario = :usuario',
            [':usuario' => $usuario]
        );
    }

    /**
     * @param string $tipo 'todos' | 'administradores' | 'usuarios'
     * @return array{0: array, 1: int} [filas, total]
     */
    public function paginar(int $pagina, int $porPagina, string $busqueda = '', string $tipo = 'todos'): array
    {
        $offset = ($pagina - 1) * $porPagina;
        $busqueda = trim($busqueda);

        $condiciones = [];
        $params = [];
        if ($busqueda !== '') {
            $condiciones[] = '(u.nombre LIKE :b1 OR u.apellido LIKE :b2 OR u.usuario LIKE :b3)';
            $like   = '%' . $busqueda . '%';
            $params = [':b1' => $like, ':b2' => $like, ':b3' => $like];
        }
        if ($tipo === 'administradores') {
            $condiciones[] = 'a.id IS NOT NULL';
        } elseif ($tipo === 'usuarios') {
            $condiciones[] = 'a.id IS NULL';
        }
        $where = $condiciones ? 'WHERE ' . implode(' AND ', $condiciones) : '';

        $join = 'FROM usuarios u LEFT JOIN administradores a ON u.id = a.usuario_id AND a.activo = 1';

        $total = (int) $this->scalar("SELECT COUNT(*) $join $where", $params);

        $filas = $this->fetchAll(
            "SELECT u.id, u.nombre, u.apellido, u.usuario,
                    CASE WHEN a.id IS NOT NULL THEN 1 ELSE 0 END AS es_admin
             $join
             $where
             ORDER BY u.apellido, u.nombre ASC
             LIMIT :limit OFFSET :offset",
            $params + [':limit' => $porPagina, ':offset' => $offset]
        );

        return [$filas, $total];
    }

    /** Conteos globales (no dependen de la búsqueda ni del filtro) para los indicadores del panel. */
    public function conteos(): array
    {
        $fila = $this->fetchOne(
            'SELECT COUNT(*) AS total, COUNT(a.id) AS administradores
             FROM usuarios u
             LEFT JOIN administradores a ON u.id = a.usuario_id AND a.activo = 1'
        ) ?? ['total' => 0, 'administradores' => 0];

        $total = (int) $fila['total'];
        $admins = (int) $fila['administradores'];
        return ['total' => $total, 'administradores' => $admins, 'usuarios' => $total - $admins];
    }

    /** Inserta el usuario y devuelve su id. */
    public function crear(string $nombre, string $apellido, string $usuario, string $hash): int
    {
        $this->run(
            'INSERT INTO usuarios (nombre, apellido, usuario, contrasena)
             VALUES (:nombre, :apellido, :usuario, :contrasena)',
            [':nombre' => $nombre, ':apellido' => $apellido, ':usuario' => $usuario, ':contrasena' => $hash]
        );
        return (int) $this->db->lastInsertId();
    }

    public function actualizar(int $id, string $nombre, string $apellido, string $usuario, ?string $hash = null): void
    {
        $params = [':nombre' => $nombre, ':apellido' => $apellido, ':usuario' => $usuario, ':id' => $id];
        if ($hash !== null) {
            $params[':contrasena'] = $hash;
            $this->run(
                'UPDATE usuarios SET nombre = :nombre, apellido = :apellido, usuario = :usuario,
                 contrasena = :contrasena WHERE id = :id',
                $params
            );
            return;
        }
        $this->run(
            'UPDATE usuarios SET nombre = :nombre, apellido = :apellido, usuario = :usuario WHERE id = :id',
            $params
        );
    }

    /** Elimina al usuario junto con sus participaciones y su rol de admin. */
    public function eliminar(int $id): void
    {
        $this->transaction(function () use ($id) {
            $this->run('DELETE FROM administradores WHERE usuario_id = :id', [':id' => $id]);
            $this->run('DELETE FROM participaciones WHERE usuario_id = :id', [':id' => $id]);
            $this->run('DELETE FROM usuarios WHERE id = :id', [':id' => $id]);
        });
    }

    /** Usuarios que no son admin (para la plantilla de carga masiva). */
    public function noAdministradores(): array
    {
        return $this->fetchAll(
            'SELECT u.usuario, u.nombre, u.apellido
             FROM usuarios u
             LEFT JOIN administradores a ON u.id = a.usuario_id AND a.activo = 1
             WHERE a.id IS NULL
             ORDER BY u.apellido, u.nombre ASC'
        );
    }
}
