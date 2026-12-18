<?php
declare(strict_types=1);

namespace App\Middleware;

use App\Services\TokenService;

/** Estudiante con sesión iniciada (certificados.php y download.php). */
final class UsuarioMiddleware extends TokenMiddleware
{
    protected function scope(): string
    {
        return TokenService::SCOPE_USER;
    }
}
