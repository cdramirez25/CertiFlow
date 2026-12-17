<?php
declare(strict_types=1);

namespace App\Services;

/**
 * Lee un CSV con cabecera y valida que tenga las columnas requeridas.
 */
final class CsvReader
{
    /**
     * @param string[] $columnasRequeridas
     * @return array{success: bool, message?: string, filas?: array<int, array<string, string>>}
     *         Cada fila es un array asociativo columna => valor (ya con trim).
     *         Las filas totalmente vacías se descartan.
     */
    public static function leer(string $ruta, array $columnasRequeridas): array
    {
        $handle = @fopen($ruta, 'r');
        if (!$handle) {
            return ['success' => false, 'message' => 'No se pudo abrir el archivo'];
        }

        $cabecera = fgetcsv($handle);
        if (!$cabecera) {
            fclose($handle);
            return ['success' => false, 'message' => 'El archivo está vacío'];
        }
        $cabecera = array_map(static fn($c) => strtolower(trim((string) $c)), $cabecera);

        foreach ($columnasRequeridas as $col) {
            if (!in_array($col, $cabecera, true)) {
                fclose($handle);
                return ['success' => false, 'message' => "Columna requerida no encontrada: $col"];
            }
        }

        $filas = [];
        $numero = 2; // la fila 1 es la cabecera
        while (($row = fgetcsv($handle)) !== false) {
            if (count(array_filter($row, static fn($v) => $v !== null && $v !== '')) === 0) {
                $numero++;
                continue;
            }
            $fila = ['_fila' => (string) $numero];
            foreach ($columnasRequeridas as $col) {
                $idx = array_search($col, $cabecera, true);
                $fila[$col] = isset($row[$idx]) ? trim($row[$idx]) : '';
            }
            $filas[] = $fila;
            $numero++;
        }
        fclose($handle);

        return ['success' => true, 'filas' => $filas];
    }
}
