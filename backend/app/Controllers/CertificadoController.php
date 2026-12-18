<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Core\Controller;
use App\Core\HttpException;
use App\Core\Request;
use App\Models\EventoCampo;
use App\Models\Participacion;
use App\Services\CertificadoPdf;

/**
 * Lo que ve el estudiante: listar sus certificados (POST /certificados.php)
 * y descargar uno en PDF (GET /download.php).
 */
final class CertificadoController extends Controller
{
    public function index(Request $request): array
    {
        // Siempre los del usuario del token: un "usuario_id" en el body se ignora
        $certificados = (new Participacion())->certificadosDeUsuario($request->userId());

        $respuesta = ['success' => true, 'certificados' => $certificados, 'total' => count($certificados)];
        if ($certificados === []) {
            $respuesta['message'] = 'No se encuentra con certificados';
        }
        return $respuesta;
    }

    /** GET /download.php — el estudiante descarga SU certificado ("userId" en la URL se ignora). */
    public function descargar(Request $request): null
    {
        return $this->emitirPdf($request, $request->userId());
    }

    /** GET /admin_download.php — un administrador descarga el certificado de cualquier usuario. */
    public function descargarComoAdmin(Request $request): null
    {
        $userId = filter_var($request->query('userId'), FILTER_VALIDATE_INT);
        if ($userId === false || $userId <= 0) {
            throw new HttpException(400, 'ID de usuario inválido');
        }
        return $this->emitirPdf($request, $userId);
    }

    private function emitirPdf(Request $request, int $userId): null
    {
        $evento = $request->query('eventoId');
        $nro    = $request->query('certificateId');

        if ($evento === null || $nro === null) {
            throw new HttpException(400, 'Datos incompletos para generar el certificado');
        }

        $eventoId = filter_var($evento, FILTER_VALIDATE_INT);
        $nro      = is_string($nro) ? trim($nro) : '';

        if ($eventoId === false || $eventoId <= 0) {
            throw new HttpException(400, 'ID de evento inválido');
        }
        if ($nro === '' || strlen($nro) > 50) {
            throw new HttpException(400, 'Número de certificado inválido');
        }
        if (!preg_match('/^[A-Za-z0-9\-_]+$/', $nro)) {
            throw new HttpException(400, 'Formato de certificado inválido');
        }

        $datos = (new Participacion())->paraDescarga($userId, $eventoId, $nro);
        if ($datos === null) {
            throw new HttpException(404, 'Certificado no encontrado');
        }
        if ($datos['estado_pago'] !== 'pagado') {
            throw new HttpException(403, 'El certificado tiene pago pendiente. No se puede descargar.');
        }

        $campos = (new EventoCampo())->porEvento((int) $datos['evento_id']);
        if ($campos === []) {
            throw new HttpException(
                500,
                'Este evento no tiene campos de posición configurados. Configúralos desde el panel de administración.'
            );
        }

        $servicio = new CertificadoPdf();
        $pdf      = $servicio->generar($datos, $campos);
        $pdf->Output($servicio->nombreArchivo($datos['nombre_evento']), 'D');

        return null; // TCPDF ya envió el archivo
    }
}
