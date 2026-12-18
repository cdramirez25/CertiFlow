<?php
declare(strict_types=1);

/**
 * Front controller: TODAS las peticiones a la API entran por aquí.
 */

use App\Core\Env;
use App\Core\Request;
use App\Core\Router;

$root = dirname(__DIR__);

$autoload = $root . '/vendor/autoload.php';
if (!is_file($autoload)) {
    http_response_code(500);
    header('Content-Type: application/json');
    echo json_encode(['success' => false, 'message' => 'Faltan dependencias: ejecuta "composer install" en backend/']);
    exit;
}
require $autoload;

Env::load($root . '/.env');

// Nunca mostrar errores de PHP al cliente (se registran en el log)
error_reporting(E_ALL);
ini_set('display_errors', '0');
ini_set('log_errors', '1');

// Cabeceras comunes de la API
header('Access-Control-Allow-Origin: ' . Env::get('CORS_ORIGIN', '*'));
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');

$router = new Router();
require $root . '/routes/api.php';

$router->dispatch(Request::capture());
