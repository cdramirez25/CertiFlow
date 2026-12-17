<?php
declare(strict_types=1);

namespace App\Core;

/**
 * Respuesta JSON. Hace de "vista" de la API: toda la salida pasa por aquí.
 */
final class Response
{
    public function __construct(private mixed $data, private int $status = 200)
    {
    }

    public static function json(mixed $data, int $status = 200): self
    {
        return new self($data, $status);
    }

    public static function error(int $status, string $message): self
    {
        return new self(['success' => false, 'message' => $message], $status);
    }

    public function send(): void
    {
        http_response_code($this->status);
        header('Content-Type: application/json');
        echo json_encode($this->data);
    }
}
