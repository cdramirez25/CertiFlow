<?php
declare(strict_types=1);

namespace App\Core;

/**
 * Base de los controladores: utilidades comunes para leer y validar la petición.
 */
abstract class Controller
{
    protected const POR_PAGINA_MAX = 100;

    /** @param string[] $campos */
    protected function requerir(Request $request, array $campos): void
    {
        foreach ($campos as $campo) {
            if ($request->input($campo) === null) {
                throw new HttpException(400, "Campo requerido: $campo");
            }
        }
    }

    protected function ok(string $message, array $extra = []): array
    {
        return ['success' => true, 'message' => $message] + $extra;
    }

    protected function fail(string $message, array $extra = []): array
    {
        return ['success' => false, 'message' => $message] + $extra;
    }

    /** ¿Falló el INSERT/UPDATE por una clave única repetida (MySQL 1062)? Pasa si dos peticiones chocan a la vez. */
    protected function esDuplicado(\Throwable $e): bool
    {
        return $e instanceof \PDOException && (int) ($e->errorInfo[1] ?? 0) === 1062;
    }

    /** Página y tamaño de página seguros (nunca < 1). */
    protected function paginacion(Request $request, int $porPaginaDefecto): array
    {
        $pagina    = max(1, (int) $request->input('pagina', 1));
        $porPagina = (int) $request->input('por_pagina', $porPaginaDefecto);
        // Tope para que un cliente no pueda pedir toda la tabla de una sola vez
        return [$pagina, $porPagina >= 1 ? min($porPagina, self::POR_PAGINA_MAX) : $porPaginaDefecto];
    }
}
