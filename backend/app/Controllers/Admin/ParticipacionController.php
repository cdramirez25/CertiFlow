<?php
declare(strict_types=1);

namespace App\Controllers\Admin;

use App\Core\Controller;
use App\Core\Request;
use App\Models\Evento;
use App\Models\Participacion;
use App\Models\Usuario;
use App\Services\CsvReader;

/**
 * Panel admin: participaciones (usuario + evento + nº de certificado + estado de pago).
 */
final class ParticipacionController extends Controller
{
    private const ESTADOS = ['pagado', 'pendiente'];

    public function deUsuario(Request $request): array
    {
        $this->requerir($request, ['user_id']);
        $lista = (new Participacion())->deUsuario((int) $request->input('user_id'));
        return ['success' => true, 'participaciones' => $lista, 'total' => count($lista)];
    }

    public function deEvento(Request $request): array
    {
        $this->requerir($request, ['evento_id']);
        $eventoId = (int) $request->input('evento_id');
        $evento = (new Evento())->find($eventoId);
        if ($evento === null) {
            return $this->fail('El evento no existe');
        }

        [$pagina, $porPagina] = $this->paginacion($request, 10);
        $busqueda = trim((string) $request->input('busqueda', ''));
        $estado = (string) $request->input('estado_pago', 'todos');
        if (!in_array($estado, ['todos', ...self::ESTADOS], true)) {
            $estado = 'todos';
        }
        $modelo = new Participacion();
        [$filas, $total] = $modelo->deEvento($eventoId, $pagina, $porPagina, $busqueda, $estado);

        return [
            'success'       => true,
            'evento'        => ['id' => (int) $evento['id'], 'nombre_evento' => $evento['nombre_evento']],
            'participantes' => $filas,
            'resumen'       => $modelo->resumenDeEvento($eventoId),
            'total'         => $total,
            'pagina_actual' => $pagina,
            'por_pagina'    => $porPagina,
            'total_paginas' => (int) ceil($total / $porPagina),
        ];
    }

    public function store(Request $request): array
    {
        $this->requerir($request, ['user_id', 'evento_id', 'nro_certificado', 'estado_pago']);
        $userId   = (int) $request->input('user_id');
        $eventoId = (int) $request->input('evento_id');
        $nro      = trim((string) $request->input('nro_certificado'));
        $estado   = (string) $request->input('estado_pago');

        if ($nro === '') {
            return $this->fail('El número de certificado es requerido');
        }
        if (!in_array($estado, self::ESTADOS, true)) {
            return $this->fail("estado_pago debe ser 'pagado' o 'pendiente'");
        }
        if (!(new Usuario())->existe($userId)) {
            return $this->fail('El usuario no existe');
        }
        if (!(new Evento())->existe($eventoId)) {
            return $this->fail('El evento no existe');
        }

        $modelo = new Participacion();
        if ($modelo->nroCertificadoExiste($nro, $eventoId)) {
            return $this->fail('El número de certificado ya existe en este evento');
        }
        if ($modelo->yaParticipa($userId, $eventoId)) {
            return $this->fail('El usuario ya participa en este evento');
        }

        try {
            $modelo->crear($userId, $eventoId, $nro, $estado);
        } catch (\PDOException $e) {
            if ($this->esDuplicado($e)) {
                return $this->fail('El usuario ya participa en este evento');
            }
            throw $e;
        }
        return $this->ok('Participación agregada correctamente');
    }

    public function update(Request $request): array
    {
        $this->requerir($request, ['participacion_id', 'nro_certificado', 'estado_pago']);
        $id     = (int) $request->input('participacion_id');
        $nro    = trim((string) $request->input('nro_certificado'));
        $estado = (string) $request->input('estado_pago');

        if ($nro === '') {
            return $this->fail('El número de certificado es requerido');
        }
        if (!in_array($estado, self::ESTADOS, true)) {
            return $this->fail("estado_pago debe ser 'pagado' o 'pendiente'");
        }

        $modelo   = new Participacion();
        $eventoId = $modelo->eventoDe($id);
        if ($eventoId === null) {
            return $this->fail('La participación no existe');
        }
        if ($modelo->nroCertificadoExiste($nro, $eventoId, $id)) {
            return $this->fail('El número de certificado ya existe en este evento');
        }

        $modelo->actualizar($id, $nro, $estado);
        return $this->ok('Participación actualizada correctamente');
    }

    public function destroy(Request $request): array
    {
        $this->requerir($request, ['participacion_id']);
        $id = (int) $request->input('participacion_id');

        $modelo = new Participacion();
        if (!$modelo->existe($id)) {
            return $this->fail('La participación no existe');
        }
        $modelo->eliminar($id);
        return $this->ok('Participación eliminada correctamente');
    }

    public function subirArchivo(Request $request): array
    {
        $archivo = $request->file('archivo');
        if (!$archivo || $archivo['error'] !== UPLOAD_ERR_OK) {
            return $this->fail('Error al subir el archivo');
        }
        $extension = strtolower(pathinfo($archivo['name'], PATHINFO_EXTENSION));
        if ($extension !== 'csv' && !in_array($archivo['type'], ['text/csv', 'application/vnd.ms-excel', 'text/plain'], true)) {
            return $this->fail('Solo se permiten archivos CSV');
        }
        if ($archivo['size'] > 5 * 1024 * 1024) {
            return $this->fail('El archivo es demasiado grande. Máximo 5MB');
        }

        $csv = CsvReader::leer($archivo['tmp_name'], ['usuario', 'evento_id', 'nro_certificado', 'estado_pago']);
        if (!$csv['success']) {
            return $csv;
        }

        $usuarios = new Usuario();
        $eventos  = new Evento();
        $modelo   = new Participacion();
        $exitosos = 0;
        $duplicados = 0;
        $errores = [];

        foreach ($csv['filas'] as $f) {
            $fila     = $f['_fila'];
            $usuario  = $f['usuario'];
            $nro      = $f['nro_certificado'];
            $estado   = strtolower($f['estado_pago']);
            $eventoRaw = $f['evento_id'];

            if ($usuario === '' || $eventoRaw === '' || $nro === '' || $estado === '') {
                $errores[] = "Fila $fila: Todos los campos son requeridos";
                continue;
            }
            if (!in_array($estado, self::ESTADOS, true)) {
                $errores[] = "Fila $fila: estado_pago debe ser 'pagado' o 'pendiente' (recibido: '$estado')";
                continue;
            }
            if (!is_numeric($eventoRaw) || (int) $eventoRaw <= 0) {
                $errores[] = "Fila $fila: evento_id '$eventoRaw' no es válido";
                continue;
            }
            $eventoId = (int) $eventoRaw;

            $usuarioId = $usuarios->idPorUsuario($usuario);
            if ($usuarioId === null) {
                $errores[] = "Fila $fila: El usuario '$usuario' no existe en el sistema";
                continue;
            }
            if (!$eventos->existe($eventoId)) {
                $errores[] = "Fila $fila: El evento con ID '$eventoId' no existe";
                continue;
            }
            if ($modelo->yaParticipa($usuarioId, $eventoId)) {
                $duplicados++;
                $errores[] = "Fila $fila: '$usuario' ya está registrado en el evento ID $eventoId (omitido)";
                continue;
            }

            try {
                $modelo->crear($usuarioId, $eventoId, $nro, $estado);
                $exitosos++;
            } catch (\PDOException $e) {
                if ($this->esDuplicado($e)) {
                    $duplicados++;
                    $errores[] = "Fila $fila: '$usuario' ya está registrado en el evento ID $eventoId (omitido)";
                    continue;
                }
                error_log('[CertiFlow] carga masiva participaciones: ' . $e->getMessage());
                $errores[] = "Fila $fila: Error al insertar la participación";
            }
        }

        return [
            'success'    => true,
            'exitosos'   => $exitosos,
            'duplicados' => $duplicados,
            'errores'    => $errores,
            'message'    => "$exitosos participación(es) registrada(s). $duplicados duplicado(s) omitido(s). " . count($errores) . ' error(es).',
        ];
    }
}
