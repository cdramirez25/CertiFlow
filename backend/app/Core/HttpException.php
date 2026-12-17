<?php
declare(strict_types=1);

namespace App\Core;

use RuntimeException;

/**
 * Error con código HTTP. El Router lo convierte en {"success": false, "message": ...}.
 */
final class HttpException extends RuntimeException
{
    public function __construct(private int $status, string $message)
    {
        parent::__construct($message);
    }

    public function status(): int
    {
        return $this->status;
    }
}
