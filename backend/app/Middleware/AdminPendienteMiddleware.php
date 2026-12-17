<?php
declare(strict_types=1);

namespace App\Middleware;

use App\Services\TokenService;

/** Administrador con contraseña correcta que aún debe verificar su código. */
final class AdminPendienteMiddleware extends TokenMiddleware
{
    protected function scope(): string
    {
        return TokenService::SCOPE_ADMIN_PENDING;
    }
}
