<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Controller;
use App\Core\HttpException;
use App\Core\Request;
use App\Models\Usuario;
use App\Services\PasswordHasher;
use App\Services\TokenService;

/**
 * POST /login.php — inicio de sesión de estudiantes y administradores.
 * Devuelve un token firmado que el cliente debe mandar en "Authorization: Bearer <token>".
 */
final class AuthController extends Controller
{
    public function login(Request $request): array
    {
        if ($request->hasInvalidBody()) {
            throw new HttpException(400, 'Datos JSON inválidos');
        }

        $usuario    = $request->input('usuario');
        $contrasena = $request->input('contrasena');
        if ($usuario === null || $contrasena === null) {
            throw new HttpException(400, 'Datos incompletos');
        }

        $usuario    = trim(strip_tags((string) $usuario));
        $contrasena = (string) $contrasena;

        if ($usuario === '' || strlen($usuario) > 50) {
            throw new HttpException(400, 'Usuario inválido');
        }
        if ($contrasena === '' || strlen($contrasena) > 100) {
            throw new HttpException(400, 'Contraseña inválida');
        }

        $row = (new Usuario())->paraLogin($usuario);
        if ($row === null) {
            return $this->fail('El usuario no existe', ['error_type' => 'user_not_found']);
        }
        if (!PasswordHasher::verify($contrasena, (string) $row['contrasena'])) {
            return $this->fail('Contraseña incorrecta', ['error_type' => 'wrong_password']);
        }

        // Admin: token "pendiente" (solo sirve para verificar el código). Estudiante: token normal.
        $esAdmin = (bool) $row['is_admin'];
        $scope   = $esAdmin ? TokenService::SCOPE_ADMIN_PENDING : TokenService::SCOPE_USER;

        return $this->ok('Sesión iniciada correctamente', [
            'token'      => TokenService::issue((int) $row['id'], $scope),
            'expires_in' => TokenService::ttl($scope),
            'user' => [
                'id'       => $row['id'],
                'nombre'   => $row['nombre'],
                'apellido' => $row['apellido'],
                'usuario'  => $row['usuario'],
                'is_admin' => $esAdmin,
            ],
        ]);
    }
}
