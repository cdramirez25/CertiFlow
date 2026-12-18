<?php
declare(strict_types=1);

namespace App\Services;

/**
 * Hash de contraseñas y de códigos de administrador.
 *
 * ⚠️ Por compatibilidad con los datos existentes (database/init.sql) sigue siendo MD5.
 *    Todo el backend pasa por aquí, así que migrar a password_hash()/password_verify()
 *    es un cambio en este único archivo (más ampliar `contrasena` a VARCHAR(255)).
 */
final class PasswordHasher
{
    public static function hash(string $plain): string
    {
        return md5($plain);
    }

    public static function verify(string $plain, string $hash): bool
    {
        return hash_equals($hash, self::hash($plain));
    }
}
