<?php
declare(strict_types=1);

namespace App\Models;

use App\Core\Model;

/**
 * Tabla `evento_campos`: posición (en %) de cada texto sobre la imagen del certificado.
 */
final class EventoCampo extends Model
{
    public function porEvento(int $eventoId): array
    {
        return $this->fetchAll(
            'SELECT id, campo, x_pct, y_pct, font_size, font_style FROM evento_campos WHERE evento_id = :id',
            [':id' => $eventoId]
        );
    }

    /** Guarda (inserta o actualiza) todos los campos en una sola transacción. */
    public function guardarTodos(int $eventoId, array $campos): void
    {
        $this->transaction(function () use ($eventoId, $campos) {
            foreach ($campos as $c) {
                $this->insertar($eventoId, $c);
            }
        });
    }

    /** Deja al evento con EXACTAMENTE estos campos (borra los anteriores), todo en una transacción. */
    public function reemplazarTodos(int $eventoId, array $campos): void
    {
        $this->transaction(function () use ($eventoId, $campos) {
            $this->run('DELETE FROM evento_campos WHERE evento_id = :id', [':id' => $eventoId]);
            foreach ($campos as $c) {
                $this->insertar($eventoId, $c);
            }
        });
    }

    private function insertar(int $eventoId, array $c): void
    {
        $this->run(
            'INSERT INTO evento_campos (evento_id, campo, x_pct, y_pct, font_size, font_style)
             VALUES (:evento_id, :campo, :x, :y, :size, :style)
             ON DUPLICATE KEY UPDATE
               x_pct = VALUES(x_pct), y_pct = VALUES(y_pct),
               font_size = VALUES(font_size), font_style = VALUES(font_style)',
            [
                ':evento_id' => $eventoId,
                ':campo'     => $c['campo'],
                ':x'         => $c['x_pct'],
                ':y'         => $c['y_pct'],
                ':size'      => $c['font_size'],
                ':style'     => $c['font_style'],
            ]
        );
    }

    public function eliminar(int $eventoId, string $campo): bool
    {
        return $this->run(
            'DELETE FROM evento_campos WHERE evento_id = :id AND campo = :campo',
            [':id' => $eventoId, ':campo' => $campo]
        )->rowCount() > 0;
    }
}
