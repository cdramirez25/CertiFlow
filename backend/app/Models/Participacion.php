<?php
declare(strict_types=1);

namespace App\Models;

use App\Core\Model;

/**
 * Tabla `participaciones`: une a un usuario con un evento y guarda su certificado.
 */
final class Participacion extends Model
{
    public function existe(int $id): bool
    {
        return (int) $this->scalar('SELECT COUNT(*) FROM participaciones WHERE id = :id', [':id' => $id]) > 0;
    }

    /** Vista del panel de administración. */
    public function deUsuario(int $usuarioId): array
    {
        return $this->fetchAll(
            'SELECT p.id, p.evento_id, p.nro_certificado, p.estado_pago, e.nombre_evento
             FROM participaciones p
             INNER JOIN eventos e ON p.evento_id = e.id
             WHERE p.usuario_id = :id
             ORDER BY e.nombre_evento ASC',
            [':id' => $usuarioId]
        );
    }

    /**
     * Participantes de un evento, con búsqueda por nombre, apellido, usuario o nº de certificado
     * y filtro por estado de pago (todos | pagado | pendiente).
     * @return array{0: array, 1: int} [filas, total que coincide con la búsqueda]
     */
    public function deEvento(int $eventoId, int $pagina, int $porPagina, string $busqueda = '', string $estadoPago = 'todos'): array
    {
        $params = [':e' => $eventoId];
        $where  = 'WHERE p.evento_id = :e';
        $busqueda = trim($busqueda);
        if ($busqueda !== '') {
            $where .= ' AND (u.nombre LIKE :b1 OR u.apellido LIKE :b2 OR u.usuario LIKE :b3 OR p.nro_certificado LIKE :b4)';
            $like   = '%' . $busqueda . '%';
            $params += [':b1' => $like, ':b2' => $like, ':b3' => $like, ':b4' => $like];
        }
        if ($estadoPago === 'pagado' || $estadoPago === 'pendiente') {
            $where .= ' AND p.estado_pago = :estado';
            $params[':estado'] = $estadoPago;
        }
        $from = 'FROM participaciones p INNER JOIN usuarios u ON p.usuario_id = u.id';

        $total = (int) $this->scalar("SELECT COUNT(*) $from $where", $params);
        $filas = $this->fetchAll(
            "SELECT p.id, p.usuario_id, u.nombre, u.apellido, u.usuario, p.nro_certificado, p.estado_pago
             $from $where
             ORDER BY u.apellido ASC, u.nombre ASC, p.id ASC
             LIMIT :limit OFFSET :offset",
            $params + [':limit' => $porPagina, ':offset' => ($pagina - 1) * $porPagina]
        );
        return [$filas, $total];
    }

    /** Totales del evento (no dependen de la búsqueda): participantes, pagados y pendientes. */
    public function resumenDeEvento(int $eventoId): array
    {
        $f = $this->fetchOne(
            "SELECT COUNT(*) AS total,
                    COALESCE(SUM(estado_pago = 'pagado'), 0) AS pagados
             FROM participaciones WHERE evento_id = :e",
            [':e' => $eventoId]
        ) ?? ['total' => 0, 'pagados' => 0];
        $total = (int) $f['total'];
        $pagados = (int) $f['pagados'];
        return ['total' => $total, 'pagados' => $pagados, 'pendientes' => $total - $pagados];
    }

    /** Vista del estudiante (pantalla "mis certificados"). */
    public function certificadosDeUsuario(int $usuarioId): array
    {
        return $this->fetchAll(
            'SELECT p.nro_certificado, p.evento_id, p.estado_pago,
                    e.nombre_evento, e.imagen_certificado, u.nombre, u.apellido
             FROM participaciones p
             INNER JOIN eventos e ON p.evento_id = e.id
             INNER JOIN usuarios u ON p.usuario_id = u.id
             WHERE p.usuario_id = :id
             ORDER BY e.nombre_evento ASC',
            [':id' => $usuarioId]
        );
    }

    /** Datos para generar el PDF: el certificado debe pertenecer al usuario. */
    public function paraDescarga(int $usuarioId, int $eventoId, string $nroCertificado): ?array
    {
        return $this->fetchOne(
            'SELECT u.nombre, u.apellido, p.nro_certificado, p.estado_pago,
                    e.id AS evento_id, e.nombre_evento, e.imagen_certificado,
                    e.imagen_width, e.imagen_height
             FROM usuarios u
             INNER JOIN participaciones p ON u.id = p.usuario_id
             INNER JOIN eventos e ON p.evento_id = e.id
             WHERE u.id = :u AND p.evento_id = :e AND p.nro_certificado = :n',
            [':u' => $usuarioId, ':e' => $eventoId, ':n' => $nroCertificado]
        );
    }

    public function nroCertificadoExiste(string $nro, int $eventoId, ?int $excluirId = null): bool
    {
        $sql    = 'SELECT COUNT(*) FROM participaciones WHERE nro_certificado = :n AND evento_id = :e';
        $params = [':n' => $nro, ':e' => $eventoId];
        if ($excluirId !== null) {
            $sql .= ' AND id != :id';
            $params[':id'] = $excluirId;
        }
        return (int) $this->scalar($sql, $params) > 0;
    }

    public function yaParticipa(int $usuarioId, int $eventoId): bool
    {
        return (int) $this->scalar(
            'SELECT COUNT(*) FROM participaciones WHERE usuario_id = :u AND evento_id = :e',
            [':u' => $usuarioId, ':e' => $eventoId]
        ) > 0;
    }

    public function eventoDe(int $participacionId): ?int
    {
        $id = $this->scalar('SELECT evento_id FROM participaciones WHERE id = :id', [':id' => $participacionId]);
        return $id === null ? null : (int) $id;
    }

    public function crear(int $usuarioId, int $eventoId, string $nro, string $estado): void
    {
        $this->run(
            'INSERT INTO participaciones (usuario_id, evento_id, nro_certificado, estado_pago)
             VALUES (:u, :e, :n, :s)',
            [':u' => $usuarioId, ':e' => $eventoId, ':n' => $nro, ':s' => $estado]
        );
    }

    public function actualizar(int $id, string $nro, string $estado): void
    {
        $this->run(
            'UPDATE participaciones SET nro_certificado = :n, estado_pago = :s WHERE id = :id',
            [':n' => $nro, ':s' => $estado, ':id' => $id]
        );
    }

    public function eliminar(int $id): void
    {
        $this->run('DELETE FROM participaciones WHERE id = :id', [':id' => $id]);
    }
}
