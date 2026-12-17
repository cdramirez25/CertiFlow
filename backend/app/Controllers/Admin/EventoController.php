<?php
declare(strict_types=1);

namespace App\Controllers\Admin;

use App\Core\Controller;
use App\Core\Request;
use App\Models\Evento;
use App\Models\EventoCampo;
use App\Services\ImageStorage;

/**
 * Panel admin: eventos, imagen de fondo del certificado y posición de los campos.
 */
final class EventoController extends Controller
{
    private const CAMPOS_VALIDOS  = ['nombre_apellido', 'apellido_nombre', 'nro_certificado'];
    private const ESTILOS_VALIDOS = ['', 'B', 'I', 'BI'];

    public function index(Request $request): array
    {
        [$pagina, $porPagina] = $this->paginacion($request, 15);
        [$eventos, $total] = (new Evento())->paginar($pagina, $porPagina);

        return [
            'success'       => true,
            'eventos'       => $eventos,
            'total'         => $total,
            'pagina_actual' => $pagina,
            'por_pagina'    => $porPagina,
            'total_paginas' => ceil($total / $porPagina),
        ];
    }

    public function store(Request $request): array
    {
        $this->requerir($request, ['evento_data']);
        $nombre = trim((string) (((array) $request->input('evento_data'))['nombre_evento'] ?? ''));
        if ($nombre === '') {
            return $this->fail('El nombre del evento es requerido');
        }

        $imagen = $ancho = $alto = null;
        $archivo = $request->file('imagen');
        if ($archivo && $archivo['error'] === UPLOAD_ERR_OK) {
            $subida = ImageStorage::guardar($archivo);
            if (!$subida['success']) {
                return $subida;
            }
            [$imagen, $ancho, $alto] = [$subida['nombre'], $subida['width'], $subida['height']];
        }

        $id = (new Evento())->crear($nombre, $imagen, $ancho, $alto);
        return $this->ok('Evento agregado correctamente', ['id' => (string) $id]);
    }

    public function update(Request $request): array
    {
        $this->requerir($request, ['evento_data', 'evento_id']);
        $id     = (int) $request->input('evento_id');
        $nombre = trim((string) (((array) $request->input('evento_data'))['nombre_evento'] ?? ''));
        if ($nombre === '') {
            return $this->fail('El nombre del evento es requerido');
        }

        $modelo = new Evento();
        $actual = $modelo->find($id);
        if ($actual === null) {
            return $this->fail('El evento no existe');
        }

        $imagen = $actual['imagen_certificado'];
        $ancho  = $actual['imagen_width'];
        $alto   = $actual['imagen_height'];
        $cambio = false;

        $archivo = $request->file('imagen');
        if ($archivo && $archivo['error'] === UPLOAD_ERR_OK) {
            $subida = ImageStorage::guardar($archivo); // si falla, la imagen anterior se conserva
            if (!$subida['success']) {
                return $subida;
            }
            [$imagen, $ancho, $alto] = [$subida['nombre'], $subida['width'], $subida['height']];
            $cambio = true;
        }

        try {
            $modelo->actualizar($id, $nombre, $imagen, $ancho, $alto, $cambio);
        } catch (\Throwable $e) {
            if ($cambio) {
                ImageStorage::borrar($imagen); // no dejar la imagen nueva huérfana
            }
            throw $e;
        }
        if ($cambio) {
            ImageStorage::borrar($actual['imagen_certificado']);
        }

        return $this->ok(
            'Evento actualizado correctamente'
                . ($cambio ? '. Los campos de posición fueron eliminados porque la imagen cambió.' : ''),
            ['imagen_cambiada' => $cambio]
        );
    }

    public function destroy(Request $request): array
    {
        $this->requerir($request, ['evento_id']);
        $id = (int) $request->input('evento_id');

        $modelo = new Evento();
        if ($modelo->totalParticipaciones($id) > 0) {
            return $this->fail('No se puede eliminar el evento porque tiene participaciones asociadas');
        }

        $evento = $modelo->find($id);
        if ($evento === null || !$modelo->eliminar($id)) {
            return $this->fail('No se encontró el evento');
        }
        ImageStorage::borrar($evento['imagen_certificado']);
        return $this->ok('Evento eliminado correctamente');
    }

    public function quitarImagen(Request $request): array
    {
        $this->requerir($request, ['evento_id']);
        $id = (int) $request->input('evento_id');

        $modelo = new Evento();
        $evento = $modelo->find($id);
        if ($evento === null) {
            return $this->fail('No se encontró el evento');
        }
        if (!$evento['imagen_certificado']) {
            return $this->fail('El evento no tiene imagen asociada');
        }

        $modelo->quitarImagen($id);
        ImageStorage::borrar($evento['imagen_certificado']);
        return $this->ok('Imagen y campos de posición eliminados correctamente');
    }

    // ── Campos de posición ────────────────────────────────────────────────────

    public function campos(Request $request): array
    {
        $this->requerir($request, ['evento_id']);
        $id = (int) $request->input('evento_id');

        $evento = (new Evento())->find($id);
        if ($evento === null) {
            return $this->fail('El evento no existe');
        }
        return ['success' => true, 'evento' => $evento, 'campos' => (new EventoCampo())->porEvento($id)];
    }

    public function guardarCampos(Request $request): array
    {
        $this->requerir($request, ['evento_id', 'campos']);
        $id     = (int) $request->input('evento_id');
        $campos = $request->input('campos');
        if (!is_array($campos)) {
            return $this->fail('El campo "campos" debe ser un array');
        }

        $evento = (new Evento())->find($id);
        if ($evento === null) {
            return $this->fail('El evento no existe');
        }
        if (!$evento['imagen_width'] || !$evento['imagen_height']) {
            return $this->fail('El evento no tiene imagen con dimensiones registradas. Sube la imagen primero.');
        }

        // Validar todo antes de tocar la base de datos
        $limpios = [];
        foreach ($campos as $c) {
            $nombre = $c['campo'] ?? null;
            if (!in_array($nombre, self::CAMPOS_VALIDOS, true)) {
                return $this->fail('Campo inválido: ' . ($nombre ?? 'desconocido'));
            }
            $x = (float) ($c['x_pct'] ?? 0);
            $y = (float) ($c['y_pct'] ?? 0);
            if ($x < 0 || $x > 100 || $y < 0 || $y > 100) {
                return $this->fail("Posición fuera de rango (0-100%) para el campo: $nombre");
            }
            $limpios[] = [
                'campo'      => $nombre,
                'x_pct'      => $x,
                'y_pct'      => $y,
                'font_size'  => isset($c['font_size']) ? (int) $c['font_size'] : 20,
                'font_style' => in_array($c['font_style'] ?? null, self::ESTILOS_VALIDOS, true) ? $c['font_style'] : 'B',
            ];
        }

        (new EventoCampo())->guardarTodos($id, $limpios);
        return $this->ok('Campos guardados correctamente');
    }

    public function eliminarCampo(Request $request): array
    {
        $this->requerir($request, ['evento_id', 'campo']);
        $ok = (new EventoCampo())->eliminar((int) $request->input('evento_id'), (string) $request->input('campo'));
        return $ok ? $this->ok('Campo eliminado correctamente') : $this->fail('No se encontró el campo');
    }
}
