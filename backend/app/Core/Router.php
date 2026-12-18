<?php
declare(strict_types=1);

namespace App\Core;

use PDOException;
use Throwable;

/**
 * Router mínimo.
 *
 *  - route():  una ruta = un método HTTP + una o varias URLs -> [Controlador::class, 'metodo']
 *  - action(): rutas "por acción" (POST /admin.php con {"action": "..."}), que es el
 *              contrato que usa el frontend del panel de administración.
 *
 * Un middleware es una clase con un método handle(Request): void que lanza
 * HttpException para cortar la petición.
 */
final class Router
{
    /** @var array<string, array<string, array>> [path][method] => definición */
    private array $routes = [];
    /** @var array<string, array> [path] => ['fallback' => [], 'actions' => [action => ['handler','middleware']]] */
    private array $actionRoutes = [];

    public function route(string $method, array|string $paths, array $handler, array $middleware = []): void
    {
        foreach ((array) $paths as $path) {
            $this->routes[$this->normalize($path)][strtoupper($method)] = [
                'handler'    => $handler,
                'middleware' => $middleware,
            ];
        }
    }

    /**
     * Registra una acción dentro de una ruta POST "por acción", con su propio middleware.
     */
    public function action(array|string $paths, string $action, array $handler, array $middleware = []): void
    {
        foreach ((array) $paths as $path) {
            $path = $this->normalize($path);
            $this->actionRoutes[$path]['actions'][$action] = [
                'handler'    => $handler,
                'middleware' => $middleware,
            ];
        }
    }

    /** Middleware que se aplica a las acciones desconocidas de una ruta "por acción". */
    public function actionFallback(array|string $paths, array $middleware): void
    {
        foreach ((array) $paths as $path) {
            $this->actionRoutes[$this->normalize($path)]['fallback'] = $middleware;
        }
    }

    public function dispatch(Request $request): void
    {
        try {
            $path   = $this->normalize($request->path());
            $method = $request->method();

            if ($method === 'OPTIONS') {
                http_response_code(200);
                return;
            }

            if (isset($this->actionRoutes[$path])) {
                $this->emit($this->dispatchAction($this->actionRoutes[$path], $request));
                return;
            }

            if (!isset($this->routes[$path])) {
                throw new HttpException(404, 'Ruta no encontrada');
            }
            if (!isset($this->routes[$path][$method])) {
                throw new HttpException(405, 'Método no permitido');
            }

            $route = $this->routes[$path][$method];
            $this->runMiddleware($route['middleware'], $request);
            $this->emit($this->call($route['handler'], $request));
        } catch (HttpException $e) {
            Response::error($e->status(), $e->getMessage())->send();
        } catch (PDOException $e) {
            if ((int) ($e->errorInfo[1] ?? 0) === 1062) { // clave única repetida (condición de carrera)
                Response::error(409, 'Ese registro ya existe')->send();
                return;
            }
            error_log('[CertiFlow] DB error: ' . $e->getMessage());
            $detail = Env::bool('APP_DEBUG') ? ': ' . $e->getMessage() : '';
            Response::error(500, 'Error en la base de datos' . $detail)->send();
        } catch (Throwable $e) {
            error_log('[CertiFlow] ' . $e::class . ': ' . $e->getMessage());
            $detail = Env::bool('APP_DEBUG') ? ': ' . $e->getMessage() : '';
            Response::error(500, 'Error interno del servidor' . $detail)->send();
        }
    }

    private function dispatchAction(array $group, Request $request): Response|array|null
    {
        if ($request->method() !== 'POST') {
            throw new HttpException(405, 'Método no permitido');
        }
        if ($request->hasInvalidBody()) {
            throw new HttpException(400, 'Datos inválidos');
        }

        $name = $request->input('action');
        if ($name === null || $name === '') {
            throw new HttpException(400, 'Acción requerida');
        }

        $def = $group['actions'][$name] ?? null;
        $this->runMiddleware($def['middleware'] ?? ($group['fallback'] ?? []), $request);
        if ($def === null) {
            throw new HttpException(400, 'Acción no válida');
        }

        return $this->call($def['handler'], $request);
    }

    private function runMiddleware(array $middleware, Request $request): void
    {
        foreach ($middleware as $class) {
            (new $class())->handle($request);
        }
    }

    private function call(array $handler, Request $request): Response|array|null
    {
        [$class, $method] = $handler;
        return (new $class())->$method($request);
    }

    private function emit(Response|array|null $result): void
    {
        if ($result === null) {
            return; // la acción ya escribió la salida (p. ej. descarga de PDF)
        }
        if (is_array($result)) {
            $result = Response::json($result);
        }
        $result->send();
    }

    /** Quita el prefijo base (p. ej. /certiflow/backend/src) y la barra final. */
    private function normalize(string $path): string
    {
        $base = rtrim((string) Env::get('APP_BASE_PATH', '/certiflow/backend/src'), '/');
        if ($base !== '' && str_starts_with($path, $base . '/')) {
            $path = substr($path, strlen($base));
        }
        $path = '/' . trim($path, '/');
        return $path;
    }
}
