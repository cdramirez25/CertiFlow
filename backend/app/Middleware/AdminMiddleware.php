<?php
declare(strict_types=1);

namespace App\Middleware;

use App\Core\HttpException;
use App\Core\Request;
use App\Models\Administrador;
use App\Services\TokenService;

/**
 * Exige un token de administrador (contraseña + código verificados) y además
 * comprueba en la base de datos que SIGA siendo administrador activo, así que
 * "quitar_admin" surte efecto de inmediato aunque el token no haya expirado.
 */
final class AdminMiddleware extends TokenMiddleware
{
    protected function scope(): string
    {
        return TokenService::SCOPE_ADMIN;
    }

    public function handle(Request $request): void
    {
        parent::handle($request);

        if (!(new Administrador())->esActivo($request->userId())) {
            throw new HttpException(403, 'Acceso denegado. Se requieren permisos de administrador');
        }
    }
}
