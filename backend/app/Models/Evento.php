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

    /**
     * @param string $estado 'todos' | 'listos' (con imagen y campos) | 'pendientes' (falta imagen o campos)
     * @return array{0: array, 1: int} [filas, total]
     */
    public function paginar(int $pagina, int $porPagina, string $busqueda = '', string $estado = 'todos'): array
    {
        $params = [];
        $where = '';
        $busqueda = trim($busqueda);
        if ($busqueda !== '') {
            $where = 'WHERE e.nombre_evento LIKE :b';
            $params[':b'] = '%' . $busqueda . '%';
        }

        $having = match ($estado) {
            'listos'     => 'HAVING e.imagen_certificado IS NOT NULL AND COUNT(ec.id) > 0',
            'pendientes' => 'HAVING e.imagen_certificado IS NULL OR COUNT(ec.id) = 0',
            default      => '',
        };

        $base = "FROM eventos e
                 LEFT JOIN evento_campos ec ON e.id = ec.evento_id
                 $where
                 GROUP BY e.id, e.nombre_evento, e.imagen_certificado, e.imagen_width, e.imagen_height
                 $having";

        $total = (int) $this->scalar("SELECT COUNT(*) FROM (SELECT e.id $base) t", $params);

        $filas = $this->fetchAll(
            "SELECT e.id, e.nombre_evento, e.imagen_certificado, e.imagen_width, e.imagen_height,
                    COUNT(ec.id) AS campos_configurados,
                    (SELECT COUNT(*) FROM participaciones p WHERE p.evento_id = e.id) AS participantes
             $base
             ORDER BY e.nombre_evento ASC
             LIMIT :limit OFFSET :offset",
            $params + [':limit' => $porPagina, ':offset' => ($pagina - 1) * $porPagina]
        );
        return [$filas, $total];
    }

    /** Conteos globales (sin búsqueda ni filtro) para los indicadores del panel. */
    public function conteos(): array
    {
        $fila = $this->fetchOne(
            'SELECT COUNT(*) AS total, COALESCE(SUM(t.listo), 0) AS listos
             FROM (SELECT e.id, (e.imagen_certificado IS NOT NULL AND COUNT(ec.id) > 0) AS listo
                   FROM eventos e
                   LEFT JOIN evento_campos ec ON e.id = ec.evento_id
                   GROUP BY e.id, e.imagen_certificado) t'
        ) ?? ['total' => 0, 'listos' => 0];

        $total  = (int) $fila['total'];
        $listos = (int) $fila['listos'];
        return ['total' => $total, 'listos' => $listos, 'pendientes' => $total - $listos];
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

    /** Crea el evento copia (y, si se pide, copia las posiciones de los campos) en una sola transacción. */
    public function duplicar(int $origenId, string $nombre, ?string $imagen, ?int $ancho, ?int $alto, bool $copiarCampos): int
    {
        return $this->transaction(function () use ($origenId, $nombre, $imagen, $ancho, $alto, $copiarCampos) {
            $nuevoId = $this->crear($nombre, $imagen, $ancho, $alto);
            if ($copiarCampos && $imagen !== null) {
                $this->run(
                    'INSERT INTO evento_campos (evento_id, campo, x_pct, y_pct, font_size, font_style)
                     SELECT :nuevo, campo, x_pct, y_pct, font_size, font_style
                     FROM evento_campos WHERE evento_id = :origen',
                    [':nuevo' => $nuevoId, ':origen' => $origenId]
                );
            }
            return $nuevoId;
        });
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
