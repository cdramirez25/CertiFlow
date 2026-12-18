<?php
declare(strict_types=1);

namespace App\Core;

/**
 * Lee la configuración desde variables de entorno reales (Docker) y, si existe,
 * desde el archivo backend/.env. Las variables reales tienen prioridad.
 */
final class Env
{
    private static array $file = [];

    public static function load(string $path): void
    {
        if (!is_readable($path)) {
            return;
        }
        $parsed = parse_ini_file($path, false, INI_SCANNER_RAW);
        if (is_array($parsed)) {
            self::$file = array_map(static fn($v) => trim((string) $v, " \t\"'"), $parsed);
        }
    }

    public static function get(string $key, ?string $default = null): ?string
    {
        $real = getenv($key);
        if ($real !== false) {
            return $real;
        }
        return self::$file[$key] ?? $default;
    }

    public static function bool(string $key, bool $default = false): bool
    {
        $v = self::get($key);
        return $v === null ? $default : in_array(strtolower($v), ['1', 'true', 'yes', 'on'], true);
    }
}
