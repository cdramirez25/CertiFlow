<?php
declare(strict_types=1);

namespace App\Middleware;

use App\Core\HttpException;
use App\Core\Request;
use App\Services\TokenService;

/**
 * Base de los middlewares de autenticación: exige un token válido con un alcance
 * concreto y deja el id del usuario en la petición ($request->userId()).
 *
 * La identidad sale SIEMPRE del token firmado; lo que el cliente escriba en el body
 * o en la URL (usuario_id, admin_user_id...) se ignora.
 */
abstract class TokenMiddleware
{
    /** Alcance que debe tener el token (ver TokenService::SCOPE_*). */
    abstract protected function scope(): string;

    public function handle(Request $request): void
    {
        $token = $request->bearerToken();
        if ($token === null) {
            throw new HttpException(401, 'Sesión requerida');
        }
        $request->authenticateAs(TokenService::verify($token, $this->scope()));
    }
}
