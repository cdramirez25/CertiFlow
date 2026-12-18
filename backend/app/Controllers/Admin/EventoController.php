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
    private const NOMBRE_MAX      = 200;
    private const CAMPOS_MAX      = 10;
    private const FORMATO_CAMPOS  = 'certiflow-campos';

    public function index(Request $request): array
    {
        [$pagina, $porPagina] = $this->paginacion($request, 15);
        $busqueda = trim((string) $request->input('busqueda', ''));
        $estado = (string) $request->input('estado', 'todos');
        if (!in_array($estado, ['todos', 'listos', 'pendientes'], true)) {
            $estado = 'todos';
        }

        $modelo = new Evento();
        [$eventos, $total] = $modelo->paginar($pagina, $porPagina, $busqueda, $estado);

        return [
            'success'       => true,
            'eventos'       => $eventos,
            'resumen'       => $modelo->conteos(),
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
        [$error, $limpios] = $this->limpiarCampos($campos);
        if ($error !== null) {
            return $this->fail($error);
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

    // ── Duplicar un evento y mover la configuración de campos entre eventos ──────────────

    /** Duplica un evento: mismo nombre (con prefijo) y una COPIA física de la imagen. */
    public function duplicar(Request $request): array
    {
        $this->requerir($request, ['evento_id']);
        $modelo = new Evento();
        $origen = $modelo->find((int) $request->input('evento_id'));
        if ($origen === null) {
            return $this->fail('El evento no existe');
        }

        $enviado = $request->input('nombre', '');
        $nombre  = is_string($enviado) ? trim($enviado) : '';
        if ($nombre === '') {
            $nombre = mb_substr('Copia de ' . $origen['nombre_evento'], 0, self::NOMBRE_MAX);
        } elseif (mb_strlen($nombre) > self::NOMBRE_MAX) {
            return $this->fail('El nombre no puede superar los ' . self::NOMBRE_MAX . ' caracteres');
        }
        $copiarCampos = filter_var($request->input('copiar_campos', true), FILTER_VALIDATE_BOOLEAN);

        $copia = null;
        if ($origen['imagen_certificado']) {
            $copia = ImageStorage::copiar($origen['imagen_certificado']);
            if ($copia === null) {
                return $this->fail('No se encontró el archivo de imagen del evento original en el servidor');
            }
        }

        try {
            $id = $modelo->duplicar(
                (int) $origen['id'], $nombre, $copia,
                $origen['imagen_width'] !== null ? (int) $origen['imagen_width'] : null,
                $origen['imagen_height'] !== null ? (int) $origen['imagen_height'] : null,
                $copiarCampos
            );
        } catch (\Throwable $e) {
            ImageStorage::borrar($copia); // no dejar la imagen copiada huérfana
            throw $e;
        }

        return $this->ok('Evento duplicado correctamente', ['id' => (string) $id, 'imagen_copiada' => $copia !== null]);
    }

    /** Configuración de campos de un evento en un formato portable (para guardarla como archivo). */
    public function exportarCampos(Request $request): array
    {
        $this->requerir($request, ['evento_id']);
        $id = (int) $request->input('evento_id');
        $evento = (new Evento())->find($id);
        if ($evento === null) {
            return $this->fail('El evento no existe');
        }
        $campos = (new EventoCampo())->porEvento($id);
        if ($campos === []) {
            return $this->fail('El evento no tiene campos configurados');
        }

        return [
            'success' => true,
            'config'  => [
                'formato' => self::FORMATO_CAMPOS,
                'version' => 1,
                'evento'  => $evento['nombre_evento'],
                'imagen'  => ['width' => (int) $evento['imagen_width'], 'height' => (int) $evento['imagen_height']],
                'campos'  => array_map(static fn(array $c) => [
                    'campo'      => $c['campo'],
                    'x_pct'      => (float) $c['x_pct'],
                    'y_pct'      => (float) $c['y_pct'],
                    'font_size'  => (int) $c['font_size'],
                    'font_style' => (string) $c['font_style'],
                ], $campos),
            ],
        ];
    }

    /** Reemplaza los campos de un evento con los de un archivo exportado. */
    public function importarCampos(Request $request): array
    {
        $this->requerir($request, ['evento_id', 'config']);
        $config = $request->input('config');
        if (!is_array($config) || ($config['formato'] ?? null) !== self::FORMATO_CAMPOS || !is_array($config['campos'] ?? null)) {
            return $this->fail('El archivo no es una configuración de campos de CertiFlow');
        }
        $origen = isset($config['imagen']['width'], $config['imagen']['height'])
            ? ['width' => (int) $config['imagen']['width'], 'height' => (int) $config['imagen']['height']]
            : null;

        return $this->aplicarCampos((int) $request->input('evento_id'), $config['campos'], $origen);
    }

    /** Copia los campos de un evento a otro (reemplaza los que tenga el destino). */
    public function copiarCampos(Request $request): array
    {
        $this->requerir($request, ['origen_id', 'destino_id']);
        $origenId  = (int) $request->input('origen_id');
        $destinoId = (int) $request->input('destino_id');
        if ($origenId === $destinoId) {
            return $this->fail('El evento de origen y el de destino son el mismo');
        }

        $origen = (new Evento())->find($origenId);
        if ($origen === null) {
            return $this->fail('El evento de origen no existe');
        }
        $campos = (new EventoCampo())->porEvento($origenId);
        if ($campos === []) {
            return $this->fail('El evento de origen no tiene campos configurados');
        }

        return $this->aplicarCampos($destinoId, $campos, [
            'width'  => (int) $origen['imagen_width'],
            'height' => (int) $origen['imagen_height'],
        ]);
    }

    /**
     * Valida y reemplaza los campos del destino. Las posiciones son porcentajes, así que sirven con
     * cualquier tamaño de imagen; si las proporciones difieren se avisa (pueden verse desplazadas).
     * @param array{width: int, height: int}|null $dimsOrigen
     */
    private function aplicarCampos(int $destinoId, array $campos, ?array $dimsOrigen): array
    {
        $destino = (new Evento())->find($destinoId);
        if ($destino === null) {
            return $this->fail('El evento de destino no existe');
        }
        if (!$destino['imagen_width'] || !$destino['imagen_height']) {
            return $this->fail('El evento de destino no tiene imagen. Sube la imagen primero.');
        }

        [$error, $limpios] = $this->limpiarCampos($campos);
        if ($error !== null) {
            return $this->fail($error);
        }
        if ($limpios === []) {
            return $this->fail('No hay campos para aplicar');
        }

        (new EventoCampo())->reemplazarTodos($destinoId, $limpios);

        $distinta = false;
        if ($dimsOrigen && $dimsOrigen['width'] > 0 && $dimsOrigen['height'] > 0) {
            $rOrigen  = $dimsOrigen['width'] / $dimsOrigen['height'];
            $rDestino = (int) $destino['imagen_width'] / (int) $destino['imagen_height'];
            $distinta = abs($rOrigen - $rDestino) / $rDestino > 0.02;
        }
        return $this->ok('Campos aplicados correctamente', [
            'campos'             => count($limpios),
            'proporcion_distinta' => $distinta,
        ]);
    }

    /**
     * Valida y normaliza una lista de campos. Si un campo se repite gana el último.
     * @return array{0: ?string, 1: array} [mensaje de error | null, campos limpios]
     */
    private function limpiarCampos(array $campos): array
    {
        if (count($campos) > self::CAMPOS_MAX) {
            return ['Demasiados campos', []];
        }
        $limpios = [];
        foreach ($campos as $c) {
            $c = is_array($c) ? $c : [];
            $nombre = $c['campo'] ?? null;
            if (!in_array($nombre, self::CAMPOS_VALIDOS, true)) {
                return ['Campo inválido: ' . (is_scalar($nombre) ? $nombre : 'desconocido'), []];
            }
            $x = (float) ($c['x_pct'] ?? 0);
            $y = (float) ($c['y_pct'] ?? 0);
            if ($x < 0 || $x > 100 || $y < 0 || $y > 100) {
                return ["Posición fuera de rango (0-100%) para el campo: $nombre", []];
            }
            $limpios[$nombre] = [
                'campo'      => $nombre,
                'x_pct'      => $x,
                'y_pct'      => $y,
                'font_size'  => isset($c['font_size']) ? max(1, min(200, (int) $c['font_size'])) : 20,
                'font_style' => in_array($c['font_style'] ?? null, self::ESTILOS_VALIDOS, true) ? $c['font_style'] : 'B',
            ];
        }
        return [null, array_values($limpios)];
    }
}
