<?php
declare(strict_types=1);

namespace App\Core;

/**
 * Encapsula la petición HTTP entrante.
 */
final class Request
{
    private ?array $body = null;
    private bool $bodyInvalid = false;
    private bool $bodyParsed = false;
    private ?int $userId = null;

    public function __construct(
        private string $method,
        private string $path,
        private array $query,
        private array $form,
        private array $files,
        private string $rawBody,
        private string $contentType = '',
        private string $authorization = ''
    ) {
    }

    public static function capture(): self
    {
        $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
        return new self(
            strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET'),
            rawurldecode($path),
            $_GET,
            $_POST,
            $_FILES,
            (string) file_get_contents('php://input'),
            strtolower($_SERVER['CONTENT_TYPE'] ?? ''),
            (string) ($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '')
        );
    }

    public function method(): string
    {
        return $this->method;
    }

    public function path(): string
    {
        return $this->path;
    }

    /** Token del header "Authorization: Bearer <token>" (null si no viene). */
    public function bearerToken(): ?string
    {
        if (preg_match('/^Bearer\s+(\S+)$/i', trim($this->authorization), $m)) {
            return $m[1];
        }
        return null;
    }

    /** Id del usuario autenticado por el token (lo fija el middleware, nunca el cliente). */
    public function userId(): int
    {
        if ($this->userId === null) {
            throw new HttpException(401, 'Sesión requerida');
        }
        return $this->userId;
    }

    public function authenticateAs(int $userId): void
    {
        $this->userId = $userId;
    }

    public function query(string $key, mixed $default = null): mixed
    {
        return $this->query[$key] ?? $default;
    }

    public function file(string $key): ?array
    {
        return $this->files[$key] ?? null;
    }

    /**
     * Cuerpo de la petición: FormData (multipart) o JSON.
     * Devuelve null si el JSON es inválido (ver hasInvalidBody()).
     */
    public function body(): ?array
    {
        if (!$this->bodyParsed) {
            $this->bodyParsed = true;
            if (!empty($this->form) && !str_contains($this->contentType, 'json')) {
                $this->body = $this->form;
            } else {
                $decoded = json_decode($this->rawBody, true);
                if (json_last_error() !== JSON_ERROR_NONE) {
                    $this->bodyInvalid = true;
                    $this->body = null;
                } else {
                    $this->body = is_array($decoded) ? $decoded : [];
                }
            }
        }
        return $this->body;
    }

    public function hasInvalidBody(): bool
    {
        $this->body();
        return $this->bodyInvalid;
    }

    public function input(string $key, mixed $default = null): mixed
    {
        return ($this->body() ?? [])[$key] ?? $default;
    }

    public function has(string $key): bool
    {
        return array_key_exists($key, $this->body() ?? []);
    }
}
