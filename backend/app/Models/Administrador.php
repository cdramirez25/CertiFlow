<?php
declare(strict_types=1);

namespace App\Models;

use App\Core\Model;

/**
 * Tabla `administradores`: un usuario es admin si tiene una fila activa aquí.
 */
final class Administrador extends Model
{
    public function esActivo(int $usuarioId): bool
    {
        return (int) $this->scalar(
            'SELECT COUNT(*) FROM administradores WHERE usuario_id = :id AND activo = 1',
            [':id' => $usuarioId]
        ) > 0;
    }

    /** Código guardado del admin activo, o null si no es admin. */
    public function codigoActivo(int $usuarioId): ?string
    {
        $codigo = $this->scalar(
            'SELECT codigo FROM administradores WHERE usuario_id = :id AND activo = 1',
            [':id' => $usuarioId]
        );
        return $codigo === null ? null : (string) $codigo;
    }

    public function crear(int $usuarioId, string $codigo): void
    {
        $this->run(
            'INSERT INTO administradores (usuario_id, codigo, activo) VALUES (:id, :codigo, 1)',
            [':id' => $usuarioId, ':codigo' => $codigo]
        );
    }

    public function eliminar(int $usuarioId): void
    {
        $this->run('DELETE FROM administradores WHERE usuario_id = :id', [':id' => $usuarioId]);
    }
}
