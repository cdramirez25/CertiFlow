<?php
declare(strict_types=1);

namespace App\Services;

/**
 * Guarda y borra las imágenes de fondo de los certificados
 * (carpeta pública backend/public/certificates, servida por Apache).
 */
final class ImageStorage
{
    private const MAX_BYTES = 15 * 1024 * 1024;

    public static function directorio(): string
    {
        return dirname(__DIR__, 2) . '/public/certificates/';
    }

    /**
     * @return array{success: bool, message?: string, nombre?: string, width?: ?int, height?: ?int}
     */
    public static function guardar(array $archivo): array
    {
        if (!in_array($archivo['type'] ?? '', ['image/jpeg', 'image/jpg', 'image/png'], true)) {
            return ['success' => false, 'message' => 'Solo se permiten archivos PNG y JPG'];
        }
        if (($archivo['size'] ?? 0) > self::MAX_BYTES) {
            return ['success' => false, 'message' => 'El archivo es demasiado grande. Máximo 15MB'];
        }

        $info = @getimagesize($archivo['tmp_name']);
        if ($info === false || !in_array($info[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG], true)) {
            return ['success' => false, 'message' => 'El archivo no es una imagen PNG o JPG válida'];
        }

        // La extensión sale del tipo real de la imagen, no del nombre que manda el cliente.
        $extension = $info[2] === IMAGETYPE_PNG ? 'png' : 'jpg';
        $nombre    = uniqid() . '_' . time() . '.' . $extension;
        $dir       = self::directorio();
        if (!is_dir($dir)) {
            mkdir($dir, 0755, true);
        }

        if (!move_uploaded_file($archivo['tmp_name'], $dir . $nombre)) {
            return ['success' => false, 'message' => 'Error al subir el archivo'];
        }

        return ['success' => true, 'nombre' => $nombre, 'width' => $info[0], 'height' => $info[1]];
    }

    /**
     * Copia física de una imagen existente con un nombre nuevo y único.
     * Cada evento debe tener SU archivo: borrar el evento (o su imagen) borra el archivo,
     * así que dos eventos nunca pueden compartir el mismo.
     * @return string|null nombre del archivo nuevo, o null si el original no existe o no se pudo copiar
     */
    public static function copiar(?string $nombre): ?string
    {
        $origen = self::rutaSegura($nombre);
        if ($origen === null) {
            return null;
        }
        $extension = strtolower(pathinfo($origen, PATHINFO_EXTENSION)) === 'png' ? 'png' : 'jpg';
        $nuevo     = uniqid() . '_' . time() . '.' . $extension;
        return @copy($origen, self::directorio() . $nuevo) ? $nuevo : null;
    }

    public static function borrar(?string $nombre): void
    {
        if (!$nombre) {
            return;
        }
        $ruta = self::directorio() . basename($nombre);
        if (is_file($ruta)) {
            unlink($ruta);
        }
    }

    /** Ruta absoluta segura de una imagen existente, o null. */
    public static function rutaSegura(?string $nombre): ?string
    {
        if (!$nombre || !preg_match('/^[A-Za-z0-9\-_\.]+\.(jpg|jpeg|png)$/i', $nombre) || str_contains($nombre, '..')) {
            return null;
        }
        $real = realpath(self::directorio() . $nombre);
        $base = realpath(self::directorio());
        if ($real === false || $base === false || !str_starts_with($real, $base) || !is_readable($real)) {
            return null;
        }
        return $real;
    }
}
