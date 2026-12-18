<?php
declare(strict_types=1);

namespace App\Services;

use App\Core\Env;
use App\Core\HttpException;

/**
 * Tokens firmados (JWT HS256, sin librerías externas).
 *
 * Un token dice "este es el usuario N con este alcance (scope)" y lleva una firma
 * que solo el servidor puede generar (usa JWT_SECRET). Si alguien cambia el id o el
 * alcance, la firma deja de coincidir y el token se rechaza.
 *
 * Alcances (scope):
 *  - user           estudiante con sesión iniciada: puede ver y descargar SUS certificados.
 *  - admin_pending  administrador con contraseña correcta pero sin código: solo puede verificar el código.
 *  - admin          administrador con código verificado: puede usar el panel.
 */
final class TokenService
{
    public const SCOPE_USER          = 'user';
    public const SCOPE_ADMIN_PENDING = 'admin_pending';
    public const SCOPE_ADMIN         = 'admin';

    /** Vida de cada tipo de token, en segundos. */
    private const TTL = [
        self::SCOPE_USER          => 2 * 3600,
        self::SCOPE_ADMIN_PENDING => 10 * 60,
        self::SCOPE_ADMIN         => 8 * 3600,
    ];

    public static function ttl(string $scope): int
    {
        return self::TTL[$scope];
    }

    public static function issue(int $userId, string $scope): string
    {
        $now = time();
        $header  = self::encode(json_encode(['alg' => 'HS256', 'typ' => 'JWT'], JSON_THROW_ON_ERROR));
        $payload = self::encode(json_encode([
            'sub'   => $userId,
            'scope' => $scope,
            'iat'   => $now,
            'exp'   => $now + self::TTL[$scope],
        ], JSON_THROW_ON_ERROR));

        return $header . '.' . $payload . '.' . self::sign($header . '.' . $payload);
    }

    /**
     * Valida firma, expiración y alcance. Devuelve el id de usuario (sub).
     *
     * @throws HttpException 401 si el token falta, es inválido, expiró o no tiene el alcance pedido.
     */
    public static function verify(string $token, string $scope): int
    {
        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            throw new HttpException(401, 'Sesión inválida');
        }
        [$header, $payload, $signature] = $parts;

        // Firma: comparación en tiempo constante
        if (!hash_equals(self::sign($header . '.' . $payload), $signature)) {
            throw new HttpException(401, 'Sesión inválida');
        }

        $head = json_decode(self::decode($header), true);
        if (!is_array($head) || ($head['alg'] ?? null) !== 'HS256') {
            throw new HttpException(401, 'Sesión inválida');
        }

        $data = json_decode(self::decode($payload), true);
        if (!is_array($data) || !isset($data['sub'], $data['exp'], $data['scope'])) {
            throw new HttpException(401, 'Sesión inválida');
        }
        if ((int) $data['exp'] < time()) {
            throw new HttpException(401, 'La sesión expiró. Inicia sesión nuevamente');
        }
        if ($data['scope'] !== $scope) {
            throw new HttpException(403, 'No tienes permisos para esta acción');
        }

        return (int) $data['sub'];
    }

    private static function sign(string $data): string
    {
        return self::encode(hash_hmac('sha256', $data, self::secret(), true));
    }

    private static function secret(): string
    {
        $secret = Env::get('JWT_SECRET', '');
        if ($secret === null || strlen($secret) < 32) {
            throw new \RuntimeException('JWT_SECRET no está configurado (mínimo 32 caracteres)');
        }
        return $secret;
    }

    private static function encode(string $raw): string
    {
        return rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
    }

    private static function decode(string $b64): string
    {
        return (string) base64_decode(strtr($b64, '-_', '+/'), true);
    }
}
