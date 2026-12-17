<?php
declare(strict_types=1);

namespace App\Models;

use App\Core\Model;

/**
 * Tabla `eventos`.
 */
final class Evento extends Model
{
    public function find(int $id): ?array
    {
        return $this->fetchOne(
            'SELECT id, nombre_evento, imagen_certificado, imagen_width, imagen_height FROM eventos WHERE id = :id',
            [':id' => $id]
        );
    }

    public function existe(int $id): bool
    {
        return (int) $this->scalar('SELECT COUNT(*) FROM eventos WHERE id = :id', [':id' => $id]) > 0;
    }

    /** @return array{0: array, 1: int} [filas, total] */
    public function paginar(int $pagina, int $porPagina): array
    {
        $total = (int) $this->scalar('SELECT COUNT(*) FROM eventos');
        $filas = $this->fetchAll(
            'SELECT e.id, e.nombre_evento, e.imagen_certificado, e.imagen_width, e.imagen_height,
                    COUNT(ec.id) AS campos_configurados
             FROM eventos e
             LEFT JOIN evento_campos ec ON e.id = ec.evento_id
             GROUP BY e.id, e.nombre_evento, e.imagen_certificado, e.imagen_width, e.imagen_height
             ORDER BY e.nombre_evento ASC
             LIMIT :limit OFFSET :offset',
            [':limit' => $porPagina, ':offset' => ($pagina - 1) * $porPagina]
        );
        return [$filas, $total];
    }

    public function todosParaReferencia(): array
    {
        return $this->fetchAll('SELECT id, nombre_evento FROM eventos ORDER BY nombre_evento ASC');
    }

    public function crear(string $nombre, ?string $imagen, ?int $ancho, ?int $alto): int
    {
        $this->run(
            'INSERT INTO eventos (nombre_evento, imagen_certificado, imagen_width, imagen_height)
             VALUES (:nombre, :imagen, :ancho, :alto)',
            [':nombre' => $nombre, ':imagen' => $imagen, ':ancho' => $ancho, ':alto' => $alto]
        );
        return (int) $this->db->lastInsertId();
    }

    public function actualizar(int $id, string $nombre, ?string $imagen, ?int $ancho, ?int $alto, bool $borrarCampos): void
    {
        $this->transaction(function () use ($id, $nombre, $imagen, $ancho, $alto, $borrarCampos) {
            if ($borrarCampos) {
                $this->run('DELETE FROM evento_campos WHERE evento_id = :id', [':id' => $id]);
            }
            $this->run(
                'UPDATE eventos SET nombre_evento = :nombre, imagen_certificado = :imagen,
                 imagen_width = :ancho, imagen_height = :alto WHERE id = :id',
                [':nombre' => $nombre, ':imagen' => $imagen, ':ancho' => $ancho, ':alto' => $alto, ':id' => $id]
            );
        });
    }

    public function eliminar(int $id): bool
    {
        return $this->run('DELETE FROM eventos WHERE id = :id', [':id' => $id])->rowCount() > 0;
    }

    public function quitarImagen(int $id): void
    {
        $this->transaction(function () use ($id) {
            $this->run(
                'UPDATE eventos SET imagen_certificado = NULL, imagen_width = NULL, imagen_height = NULL WHERE id = :id',
                [':id' => $id]
            );
            $this->run('DELETE FROM evento_campos WHERE evento_id = :id', [':id' => $id]);
        });
    }

    public function totalParticipaciones(int $id): int
    {
        return (int) $this->scalar('SELECT COUNT(*) FROM participaciones WHERE evento_id = :id', [':id' => $id]);
    }
}
