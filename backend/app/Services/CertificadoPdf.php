<?php
declare(strict_types=1);

namespace App\Services;

use TCPDF;

/**
 * Genera el PDF del certificado con TCPDF: imagen de fondo + textos en las
 * posiciones (en %) configuradas en `evento_campos`.
 */
final class CertificadoPdf
{
    /**
     * @param array $datos   fila de Participacion::paraDescarga()
     * @param array $campos  filas de EventoCampo::porEvento()
     */
    public function generar(array $datos, array $campos): TCPDF
    {
        $imagen = ImageStorage::rutaSegura($datos['imagen_certificado'] ?? null);
        $pdf    = $this->crearDocumento((int) $datos['imagen_width'], (int) $datos['imagen_height']);

        $pdf->setPrintHeader(false);
        $pdf->setPrintFooter(false);
        $pdf->SetMargins(0, 0, 0);
        $pdf->SetAutoPageBreak(false, 0);
        $pdf->AddPage();

        $pageW = $pdf->getPageWidth();
        $pageH = $pdf->getPageHeight();

        if ($imagen !== null) {
            $pdf->Image($imagen, 0, 0, $pageW, $pageH, '', '', '', false, 300, '', false, false, 0, false, false, false);
        } else {
            $pdf->SetFillColor(255, 255, 255);
            $pdf->Rect(0, 0, $pageW, $pageH, 'F');
        }

        $nombre   = mb_strtoupper(trim($datos['nombre']), 'UTF-8');
        $apellido = mb_strtoupper(trim($datos['apellido']), 'UTF-8');
        $valores  = [
            'nombre_apellido' => $nombre . ' ' . $apellido,
            'apellido_nombre' => $apellido . ' ' . $nombre,
            'nro_certificado' => 'Nro* ' . $datos['nro_certificado'],
        ];

        foreach ($campos as $campo) {
            if (!isset($valores[$campo['campo']])) {
                continue;
            }
            $this->escribirCentrado($pdf, $valores[$campo['campo']], $campo, $pageW, $pageH);
        }

        return $pdf;
    }

    public function nombreArchivo(string $nombreEvento): string
    {
        return 'certificado_' . str_replace(' ', '_', strtolower($nombreEvento)) . '.pdf';
    }

    private function crearDocumento(int $anchoPx, int $altoPx): TCPDF
    {
        if ($anchoPx > 0 && $altoPx > 0) {
            // 96 DPI: 1 px = 25.4/96 mm. Orientación según la imagen.
            $mm = 25.4 / 96;
            return new TCPDF($anchoPx > $altoPx ? 'L' : 'P', 'mm', [$anchoPx * $mm, $altoPx * $mm], true, 'UTF-8', false);
        }
        return new TCPDF('P', 'mm', 'A4', true, 'UTF-8', false); // sin dimensiones: A4 vertical
    }

    /** El punto guardado (x%, y%) es el CENTRO del texto. */
    private function escribirCentrado(TCPDF $pdf, string $texto, array $campo, float $pageW, float $pageH): void
    {
        $fontSize  = max(6, (int) $campo['font_size']);
        $fontStyle = in_array($campo['font_style'], ['', 'B', 'I', 'BI'], true) ? $campo['font_style'] : 'B';

        $pdf->SetFont('helvetica', $fontStyle, $fontSize);

        $textWidth  = $pdf->GetStringWidth($texto);
        $textHeight = $fontSize * 0.3528; // pt -> mm

        $x = ((float) $campo['x_pct'] / 100) * $pageW - $textWidth / 2;
        $y = ((float) $campo['y_pct'] / 100) * $pageH - $textHeight / 2;

        // Que no se salga de la página
        $x = max(0, min($x, $pageW - $textWidth));
        $y = max(0, min($y, $pageH - $textHeight));

        $pdf->Text($x, $y, $texto);
    }
}
