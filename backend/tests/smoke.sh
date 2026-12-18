#!/usr/bin/env bash
# Prueba de humo de la API: recorre login, panel admin, certificados y descarga de PDF.
# Crea datos de prueba (prefijo "zz_smoke") y los borra al final.
#
# Uso:   backend/tests/smoke.sh [BASE_URL] [ADMIN_ID]
#   BASE_URL  por defecto http://localhost/certiflow/backend/src
#   ADMIN_ID  id de un administrador existente (por defecto 2, el de database/init.sql)
#
# Autenticación: el panel exige un token de admin. Si no defines ADMIN_TOKEN, el script
# genera uno dentro del contenedor "certiflow_backend" (usa su JWT_SECRET), así no necesita
# tu contraseña real. El flujo completo de login (contraseña -> código -> token) se prueba
# con un administrador de prueba que el propio script crea y borra.
set -u

BASE="${1:-http://localhost/certiflow/backend/src}"
ADMIN="${2:-2}"
IMG="$(cd "$(dirname "$0")/.." && pwd)/moldes/certificado.png"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

pass=0; fail=0
J='Content-Type: application/json'

AT="${ADMIN_TOKEN:-}"
if [ -z "$AT" ]; then
  AT=$(docker exec certiflow_backend php -r 'require "vendor/autoload.php"; echo App\Services\TokenService::issue((int) $argv[1], "admin");' "$ADMIN" 2>/dev/null)
fi
[ -n "$AT" ] || { echo "No se pudo obtener un token de admin (define ADMIN_TOKEN o levanta el contenedor certiflow_backend)"; exit 2; }
AUTH="Authorization: Bearer $AT"

# post_json '{"action":...}' -> imprime el body JSON
post() { LAST=$(curl -s -X POST "$BASE/admin.php" -H "$J" -H "$AUTH" -d "$1"); printf '%s' "$LAST"; }
# post_as <token> '{"action":...}' -> igual, con el token indicado
post_as() { LAST=$(curl -s -X POST "$BASE/admin.php" -H "$J" -H "Authorization: Bearer $1" -d "$2"); printf '%s' "$LAST"; }
# get_field <json> <campo.anidado>
field() { python3 -I -c "import sys,json
d=json.loads(sys.argv[1])
for k in sys.argv[2].split('.'):
    d=d[int(k)] if isinstance(d,list) else d.get(k)
print('' if d is None else d)" "$1" "$2" 2>/dev/null; }
LAST=""
check() { # check "descripción" "esperado" "obtenido"
  if [ "$2" = "$3" ]; then pass=$((pass+1)); printf '  ok   %s\n' "$1"
  else fail=$((fail+1)); printf '  FAIL %s (esperado: %s, obtenido: %s)\n' "$1" "$2" "$3"
       [ -n "$LAST" ] && printf '       última respuesta: %s\n' "$(printf '%s' "$LAST" | cut -c1-300)"; fi
}
code() { curl -s -o /dev/null -w '%{http_code}' "$@"; }

echo "== Contrato HTTP"
check "GET /login.php -> 405"            405 "$(code "$BASE/login.php")"
check "ruta inexistente -> 404"          404 "$(code "$BASE/nada")"
check "OPTIONS -> 200"                   200 "$(code -X OPTIONS "$BASE/admin.php")"
check "login sin JSON -> 400"            400 "$(code -X POST "$BASE/login.php" -H "$J" -d '{x')"
check "admin sin action -> 400"          400 "$(code -X POST "$BASE/admin.php" -H "$J" -d '{}')"
BODY="{\"action\":\"zzz\"}"
check "acción inválida -> 400"           400 "$(code -X POST "$BASE/admin.php" -H "$J" -H "$AUTH" -d "$BODY")"
BODY="{\"action\":\"obtener_eventos\"}"
check "alias /api/admin"                 200 "$(code -X POST "${BASE%/certiflow/backend/src}/api/admin" -H "$J" -H "$AUTH" -d "$BODY")"

echo "== Seguridad: sin token o con token falso"
check "admin sin token -> 401"           401 "$(code -X POST "$BASE/admin.php" -H "$J" -d '{"action":"obtener_usuarios"}')"
BODY="{\"action\":\"obtener_usuarios\",\"admin_user_id\":$ADMIN}"
check "admin_user_id en el body ya no sirve -> 401" 401 "$(code -X POST "$BASE/admin.php" -H "$J" -d "$BODY")"
check "token inventado -> 401"           401 "$(code -X POST "$BASE/admin.php" -H "$J" -H 'Authorization: Bearer abc.def.ghi' -d '{"action":"obtener_usuarios"}')"
# Token real con la firma alterada
BAD="${AT%?}X"; [ "$BAD" = "$AT" ] && BAD="${AT%?}Y"
check "token con firma alterada -> 401"  401 "$(code -X POST "$BASE/admin.php" -H "$J" -H "Authorization: Bearer $BAD" -d '{"action":"obtener_usuarios"}')"
# Token que dice ser admin pero firmado con otra clave (alg none / sin firma)
NONE=$(python3 -I -c "import base64,json,sys,time
b=lambda d:base64.urlsafe_b64encode(json.dumps(d).encode()).rstrip(b'=').decode()
print(b({'alg':'none','typ':'JWT'})+'.'+b({'sub':int(sys.argv[1]),'scope':'admin','exp':int(time.time())+3600})+'.')" "$ADMIN")
check "token sin firma (alg none) -> 401" 401 "$(code -X POST "$BASE/admin.php" -H "$J" -H "Authorization: Bearer $NONE" -d '{"action":"obtener_usuarios"}')"
check "certificados.php sin token -> 401" 401 "$(code -X POST "$BASE/certificados.php" -H "$J" -d '{"usuario_id":1}')"
check "download.php sin token -> 401"    401 "$(code "$BASE/download.php?userId=1&eventoId=1&certificateId=X")"
check "token de admin no abre certificados (otro alcance) -> 403" 403 "$(code -X POST "$BASE/certificados.php" -H "$J" -H "$AUTH" -d '{}')"

echo "== Usuarios"
r=$(post "{\"action\":\"agregar_usuario\",\"user_data\":{\"nombre\":\"Smoke\",\"apellido\":\"Test\",\"usuario\":\"zz_smoke\",\"contrasena\":\"Clave123\"}}")
check "agregar usuario"                  True "$(field "$r" success)"
r=$(post "{\"action\":\"agregar_usuario\",\"user_data\":{\"nombre\":\"x\",\"apellido\":\"y\",\"usuario\":\"zz_smoke\",\"contrasena\":\"z\"}}")
check "usuario duplicado rechazado"      False "$(field "$r" success)"
r=$(post "{\"action\":\"obtener_usuarios\",\"busqueda\":\"zz_smoke\"}")
check "buscar usuario (total 1)"         1 "$(field "$r" total)"
UID_T=$(field "$r" usuarios.0.id)
check "es_admin = 0"                     0 "$(field "$r" usuarios.0.es_admin)"

r=$(curl -s -X POST "$BASE/login.php" -H "$J" -d '{"usuario":"zz_smoke","contrasena":"Clave123"}')
check "login correcto"                   True "$(field "$r" success)"
check "login devuelve is_admin false"    False "$(field "$r" user.is_admin)"
check "login devuelve un token"          yes "$([ -n "$(field "$r" token)" ] && echo yes || echo no)"
r=$(curl -s -X POST "$BASE/login.php" -H "$J" -d '{"usuario":"zz_smoke","contrasena":"mala"}')
check "contraseña incorrecta"            wrong_password "$(field "$r" error_type)"
r=$(curl -s -X POST "$BASE/login.php" -H "$J" -d '{"usuario":"zz_no_existe","contrasena":"x"}')
check "usuario inexistente"              user_not_found "$(field "$r" error_type)"

r=$(post "{\"action\":\"editar_usuario\",\"user_id\":$UID_T,\"user_data\":{\"nombre\":\"Smoke2\",\"apellido\":\"Test\",\"usuario\":\"zz_smoke\",\"contrasena\":\"Nueva456\"}}")
check "editar usuario"                   True "$(field "$r" success)"
r=$(curl -s -X POST "$BASE/login.php" -H "$J" -d '{"usuario":"zz_smoke","contrasena":"Nueva456"}')
check "login con la contraseña nueva"    True "$(field "$r" success)"

echo "== Carrera: el mismo usuario creado a la vez"
RACE='{"action":"agregar_usuario","user_data":{"nombre":"R","apellido":"R","usuario":"zz_race1","contrasena":"x"}}'
for i in $(seq 20); do
  curl -s -w ' %{http_code}\n' -X POST "$BASE/admin.php" -H "$J" -H "$AUTH" -d "$RACE" > "$TMP/race_$i" &
done; wait
cat "$TMP"/race_* > "$TMP/race_all"
check "20 peticiones simultáneas: ninguna da 500" 0 "$(grep -c ' 500$' "$TMP/race_all")"
check "20 peticiones simultáneas: solo 1 lo crea" 1 "$(grep -c '"success":true' "$TMP/race_all")"
check "las otras responden 'El usuario ya existe'" 19 "$(grep -c 'El usuario ya existe' "$TMP/race_all")"
r=$(post '{"action":"obtener_usuarios","busqueda":"zz_race1"}')
check "queda una sola fila"              1 "$(field "$r" total)"
id=$(field "$r" usuarios.0.id); [ -n "$id" ] && post "{\"action\":\"eliminar_usuario\",\"user_id\":$id}" >/dev/null

echo "== Administradores (contraseña -> código -> token)"
r=$(post "{\"action\":\"dar_admin\",\"user_id\":$UID_T,\"codigo\":\"9999\"}")
check "dar admin"                        True "$(field "$r" success)"
r=$(curl -s -X POST "$BASE/login.php" -H "$J" -d '{"usuario":"zz_smoke","contrasena":"Nueva456"}')
check "login de admin: is_admin true"    True "$(field "$r" user.is_admin)"
PT=$(field "$r" token)
check "token pendiente NO abre el panel -> 403" 403 "$(code -X POST "$BASE/admin.php" -H "$J" -H "Authorization: Bearer $PT" -d '{"action":"obtener_usuarios"}')"
check "verificar código sin token -> 401" 401 "$(code -X POST "$BASE/admin.php" -H "$J" -d '{"action":"verificar_codigo_admin","codigo":"9999"}')"
r=$(post_as "$PT" '{"action":"verificar_codigo_admin","codigo":"0000"}')
check "código de admin incorrecto"       False "$(field "$r" success)"
check "código incorrecto no entrega token" "" "$(field "$r" token)"
r=$(post_as "$PT" '{"action":"verificar_codigo_admin","codigo":"9999","admin_user_id":1}')
check "código de admin correcto"         True "$(field "$r" success)"
NT=$(field "$r" token)
check "código correcto entrega token de admin" yes "$([ -n "$NT" ] && echo yes || echo no)"
r=$(post_as "$NT" '{"action":"obtener_usuarios","busqueda":"zz_smoke"}')
check "token de admin abre el panel"     True "$(field "$r" success)"
check "token de admin no sirve para verificar código otra vez -> 403" 403 "$(code -X POST "$BASE/admin.php" -H "$J" -H "Authorization: Bearer $NT" -d '{"action":"verificar_codigo_admin","codigo":"9999"}')"
r=$(post "{\"action\":\"quitar_admin\",\"user_id\":$UID_T}")
check "quitar admin"                     True "$(field "$r" success)"
check "tras quitar admin su token deja de servir -> 403" 403 "$(code -X POST "$BASE/admin.php" -H "$J" -H "Authorization: Bearer $NT" -d '{"action":"obtener_usuarios"}')"
r=$(curl -s -X POST "$BASE/login.php" -H "$J" -d '{"usuario":"zz_smoke","contrasena":"Nueva456"}')
UT=$(field "$r" token)
UAUTH="Authorization: Bearer $UT"
check "token de estudiante NO abre el panel -> 403" 403 "$(code -X POST "$BASE/admin.php" -H "$J" -H "$UAUTH" -d '{"action":"obtener_usuarios"}')"

echo "== Indicadores y filtro por tipo"
r=$(post '{"action":"obtener_usuarios"}')
ADM0=$(field "$r" resumen.administradores); TOT0=$(field "$r" resumen.total)
check "resumen: total = admins + usuarios" "$TOT0" "$(( ADM0 + $(field "$r" resumen.usuarios) ))"

echo "== Crear usuario ya como administrador"
r=$(post '{"action":"agregar_usuario","user_data":{"nombre":"Adm","apellido":"Smoke","usuario":"zz_adm1","contrasena":"Clave123","es_admin":true}}')
check "es_admin sin código se rechaza"   False "$(field "$r" success)"
r=$(post '{"action":"obtener_usuarios","busqueda":"zz_adm1"}')
check "y no deja el usuario a medias"    0 "$(field "$r" total)"
r=$(post '{"action":"agregar_usuario","user_data":{"nombre":"Adm","apellido":"Smoke","usuario":"zz_adm1","contrasena":"Clave123","es_admin":true,"codigo_admin":"5555"}}')
check "crear administrador con código"   True "$(field "$r" success)"
r=$(post '{"action":"obtener_usuarios","busqueda":"zz_adm1"}')
check "aparece como administrador"       1 "$(field "$r" usuarios.0.es_admin)"
r=$(curl -s -X POST "$BASE/login.php" -H "$J" -d '{"usuario":"zz_adm1","contrasena":"Clave123"}')
check "login: is_admin true"             True "$(field "$r" user.is_admin)"
r=$(post_as "$(field "$r" token)" '{"action":"verificar_codigo_admin","codigo":"5555"}')
check "su código entra al panel"         True "$(field "$r" success)"
r=$(post_as "$(field "$r" token)" '{"action":"obtener_usuarios","busqueda":"zz_adm1"}')
check "con su token de admin ve el panel" True "$(field "$r" success)"
r=$(post '{"action":"agregar_usuario","user_data":{"nombre":"Nor","apellido":"Smoke","usuario":"zz_norm1","contrasena":"Clave123","es_admin":false,"codigo_admin":"1234"}}')
check "es_admin false ignora el código"  True "$(field "$r" success)"
r=$(post '{"action":"obtener_usuarios","busqueda":"zz_norm1"}')
check "queda como usuario normal"        0 "$(field "$r" usuarios.0.es_admin)"
r=$(post '{"action":"obtener_usuarios"}')
check "resumen: administradores +1"      $((ADM0 + 1)) "$(field "$r" resumen.administradores)"
check "resumen: total +2 (admin y normal)" $((TOT0 + 2)) "$(field "$r" resumen.total)"
r=$(post '{"action":"obtener_usuarios","tipo":"administradores"}')
check "filtro administradores: total = resumen" "$(field "$r" resumen.administradores)" "$(field "$r" total)"
check "filtro administradores: solo admins" 1 "$(field "$r" usuarios.0.es_admin)"
r=$(post '{"action":"obtener_usuarios","tipo":"usuarios"}')
check "filtro usuarios: total = resumen"  "$(field "$r" resumen.usuarios)" "$(field "$r" total)"
check "filtro usuarios: solo no admins"   0 "$(field "$r" usuarios.0.es_admin)"
r=$(post '{"action":"obtener_usuarios","tipo":"administradores","busqueda":"zz_norm1"}')
check "filtro + búsqueda se combinan (admin que no coincide)" 0 "$(field "$r" total)"
r=$(post '{"action":"obtener_usuarios","tipo":"inventado"}')
check "tipo inválido se trata como todos" True "$(field "$r" success)"

echo "== Eventos y campos"
r=$(curl -s -X POST "$BASE/admin.php" -H "$AUTH" -F action=agregar_evento -F 'evento_data[nombre_evento]=zz_smoke evento' -F imagen=@"$IMG;type=image/png")
check "agregar evento con imagen"        True "$(field "$r" success)"
EID=$(field "$r" id)
r=$(post "{\"action\":\"obtener_campos_evento\",\"evento_id\":$EID}")
check "imagen con dimensiones (920)"     920 "$(field "$r" evento.imagen_width)"
IMGNAME=$(field "$r" evento.imagen_certificado)
check "imagen servida por Apache"        200 "$(code "$BASE/certificates/$IMGNAME")"
r=$(post "{\"action\":\"guardar_campos_evento\",\"evento_id\":$EID,\"campos\":[{\"campo\":\"nombre_apellido\",\"x_pct\":50,\"y_pct\":50,\"font_size\":22,\"font_style\":\"B\"},{\"campo\":\"nro_certificado\",\"x_pct\":80,\"y_pct\":90}]}")
check "guardar campos"                   True "$(field "$r" success)"
r=$(post "{\"action\":\"guardar_campos_evento\",\"evento_id\":$EID,\"campos\":[{\"campo\":\"otro\",\"x_pct\":1,\"y_pct\":1}]}")
check "campo inválido rechazado"         False "$(field "$r" success)"
r=$(post "{\"action\":\"guardar_campos_evento\",\"evento_id\":$EID,\"campos\":[{\"campo\":\"nombre_apellido\",\"x_pct\":150,\"y_pct\":1}]}")
check "posición fuera de rango"          False "$(field "$r" success)"
r=$(post "{\"action\":\"obtener_eventos\"}")
check "listar eventos"                   True "$(field "$r" success)"
r=$(curl -s -X POST "$BASE/admin.php" -H "$AUTH" -F action=agregar_evento -F 'evento_data[nombre_evento]=zz_smoke malo' -F imagen=@"$0;type=image/png")
check "archivo que no es imagen rechazado" False "$(field "$r" success)"

echo "== Eventos: indicadores, búsqueda y filtro por estado"
r=$(post '{"action":"obtener_eventos"}')
EV0=$(field "$r" resumen.total); LI0=$(field "$r" resumen.listos)
check "resumen: total = listos + pendientes" "$EV0" "$(( LI0 + $(field "$r" resumen.pendientes) ))"
r=$(post '{"action":"obtener_eventos","busqueda":"zz_smoke evento"}')
check "buscar evento por nombre"         1 "$(field "$r" total)"
check "cada evento trae participantes"   0 "$(field "$r" eventos.0.participantes)"
r=$(post '{"action":"obtener_eventos","busqueda":"zz_smoke evento","estado":"listos"}')
check "evento con imagen y campos cuenta como listo" 1 "$(field "$r" total)"
r=$(post '{"action":"obtener_eventos","busqueda":"zz_smoke evento","estado":"pendientes"}')
check "y no aparece en pendientes"       0 "$(field "$r" total)"
r=$(post '{"action":"obtener_eventos","estado":"inventado"}')
check "estado inválido se trata como todos" True "$(field "$r" success)"

echo "== Duplicar evento y copiar campos de otro evento"
r=$(post "{\"action\":\"obtener_campos_evento\",\"evento_id\":$EID}")
ORIG_IMG=$(field "$r" evento.imagen_certificado)
check "el evento original tiene imagen"  yes "$([ -n "$ORIG_IMG" ] && echo yes || echo no)"
r=$(post "{\"action\":\"duplicar_evento\",\"evento_id\":$EID}")
check "duplicar evento"                  True "$(field "$r" success)"
check "la imagen se copió"               True "$(field "$r" imagen_copiada)"
C1=$(field "$r" id)
r=$(post "{\"action\":\"obtener_campos_evento\",\"evento_id\":$C1}")
C1_IMG=$(field "$r" evento.imagen_certificado)
check "la copia tiene su propio archivo (nombre distinto)" yes "$([ -n "$C1_IMG" ] && [ "$C1_IMG" != "$ORIG_IMG" ] && echo yes || echo no)"
check "el archivo copiado se sirve (200)" 200 "$(code "$BASE/certificates/$C1_IMG")"
check "mismas dimensiones que el original" 920 "$(field "$r" evento.imagen_width)"
check "copia los 2 campos por defecto"    2 "$(python3 -I -c "import json,sys;print(len(json.loads(sys.argv[1])['campos']))" "$r")"
r=$(post '{"action":"obtener_eventos","busqueda":"Copia de zz_smoke evento"}')
check "nombre por defecto: Copia de <nombre>" 1 "$(field "$r" total)"

r=$(post "{\"action\":\"duplicar_evento\",\"evento_id\":$EID,\"nombre\":\"zz_smoke copia 2\",\"copiar_campos\":false}")
C2=$(field "$r" id)
check "duplicar con nombre propio y sin campos" True "$(field "$r" success)"
r=$(post "{\"action\":\"obtener_campos_evento\",\"evento_id\":$C2}")
check "sin campos copiados"              0 "$(python3 -I -c "import json,sys;print(len(json.loads(sys.argv[1])['campos']))" "$r")"
LARGO=$(python3 -I -c "print('x'*201)")
r=$(post "{\"action\":\"duplicar_evento\",\"evento_id\":$EID,\"nombre\":\"$LARGO\"}")
check "nombre de más de 200 caracteres se rechaza" False "$(field "$r" success)"
r=$(post '{"action":"duplicar_evento","evento_id":999999}')
check "duplicar un evento inexistente"   False "$(field "$r" success)"

r=$(post "{\"action\":\"copiar_campos_evento\",\"origen_id\":$EID,\"destino_id\":$C2}")
check "copiar campos de un evento a otro" True "$(field "$r" success)"
check "misma proporción: sin aviso"      False "$(field "$r" proporcion_distinta)"
r=$(post "{\"action\":\"obtener_campos_evento\",\"evento_id\":$C2}")
check "el destino ahora tiene 2 campos"  2 "$(python3 -I -c "import json,sys;print(len(json.loads(sys.argv[1])['campos']))" "$r")"
r=$(post "{\"action\":\"copiar_campos_evento\",\"origen_id\":$EID,\"destino_id\":$EID}")
check "origen y destino iguales se rechaza" False "$(field "$r" success)"
r=$(post "{\"action\":\"copiar_campos_evento\",\"origen_id\":$C2,\"destino_id\":999999}")
check "destino inexistente se rechaza"   False "$(field "$r" success)"

# Rechazos que no deben tocar los campos del destino
r=$(post "{\"action\":\"obtener_campos_evento\",\"evento_id\":$C2}")
check "los rechazos no tocaron los campos" 2 "$(python3 -I -c "import json,sys;print(len(json.loads(sys.argv[1])['campos']))" "$r")"

# Si el destino tiene otra proporción de imagen, copia igual pero avisa
python3 -I -c "
import struct, zlib, sys
w = h = 100
raw = b''.join(b'\\x00' + b'\\xff\\xff\\xff' * w for _ in range(h))
def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
sys.stdout.buffer.write(b'\\x89PNG\\r\\n\\x1a\\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b''))
" > "$TMP/cuadrada.png"
r=$(curl -s -X POST "$BASE/admin.php" -H "$AUTH" -F action=agregar_evento -F 'evento_data[nombre_evento]=zz_smoke cuadrado' -F imagen=@"$TMP/cuadrada.png;type=image/png")
C3=$(field "$r" id)
r=$(post "{\"action\":\"copiar_campos_evento\",\"origen_id\":$EID,\"destino_id\":$C3}")
check "copiar a otra proporción funciona"  True "$(field "$r" success)"
check "y avisa que la proporción es distinta" True "$(field "$r" proporcion_distinta)"
post "{\"action\":\"eliminar_evento\",\"evento_id\":$C3}" >/dev/null

# La copia es independiente: quitar su imagen NO borra la del original
post "{\"action\":\"eliminar_imagen_evento\",\"evento_id\":$C1}" >/dev/null
check "quitar la imagen de la copia no borra la del original" 200 "$(code "$BASE/certificates/$ORIG_IMG")"
check "y la de la copia sí se borró"     404 "$(code "$BASE/certificates/$C1_IMG")"
r=$(post "{\"action\":\"copiar_campos_evento\",\"origen_id\":$C2,\"destino_id\":$C1}")
check "copiar a un evento sin imagen se rechaza" False "$(field "$r" success)"

r=$(post "{\"action\":\"obtener_campos_evento\",\"evento_id\":$C2}")
C2_IMG=$(field "$r" evento.imagen_certificado)
for id in $C1 $C2; do post "{\"action\":\"eliminar_evento\",\"evento_id\":$id}" >/dev/null; done
check "borrar la copia borra su archivo, no el original" "404 200" "$(code "$BASE/certificates/$C2_IMG") $(code "$BASE/certificates/$ORIG_IMG")"

echo "== Participaciones, certificados y PDF"
r=$(post "{\"action\":\"agregar_participacion\",\"user_id\":$UID_T,\"evento_id\":$EID,\"nro_certificado\":\"ZZ-001\",\"estado_pago\":\"pendiente\"}")
check "agregar participación"            True "$(field "$r" success)"
r=$(post "{\"action\":\"agregar_participacion\",\"user_id\":$UID_T,\"evento_id\":$EID,\"nro_certificado\":\"ZZ-002\",\"estado_pago\":\"pagado\"}")
check "participación duplicada rechazada" False "$(field "$r" success)"
r=$(curl -s -X POST "$BASE/certificados.php" -H "$J" -H "$UAUTH" -d '{}')
check "certificados.php lista los míos (1)" 1 "$(field "$r" total)"
r=$(curl -s -X POST "$BASE/certificados.php" -H "$J" -H "$UAUTH" -d "{\"usuario_id\":$ADMIN}")
check "usuario_id ajeno en el body se ignora (sigue siendo mío)" 1 "$(field "$r" total)"
check "descarga con pago pendiente 403"  403 "$(code -H "$UAUTH" "$BASE/download.php?eventoId=$EID&certificateId=ZZ-001")"
r=$(post "{\"action\":\"obtener_participaciones_usuario\",\"user_id\":$UID_T}")
PID=$(field "$r" participaciones.0.id)
check "participación con id"             yes "$([ -n "$PID" ] && echo yes || echo no)"
r=$(post "{\"action\":\"editar_participacion\",\"participacion_id\":$PID,\"nro_certificado\":\"ZZ-001\",\"estado_pago\":\"pagado\"}")
check "editar participación a pagado"    True "$(field "$r" success)"
check "descarga: HTTP 200"               200 "$(code -H "$UAUTH" "$BASE/download.php?eventoId=$EID&certificateId=ZZ-001")"
curl -s -o "$TMP/c.pdf" -H "$UAUTH" "$BASE/download.php?userId=$ADMIN&eventoId=$EID&certificateId=ZZ-001"
check "descarga: es un PDF"              "%PDF" "$(head -c 4 "$TMP/c.pdf")"
check "admin descarga el certificado de un usuario (200)" 200 "$(code -H "$AUTH" "$BASE/admin_download.php?userId=$UID_T&eventoId=$EID&certificateId=ZZ-001")"
check "estudiante no puede usar la descarga de admin -> 403" 403 "$(code -H "$UAUTH" "$BASE/admin_download.php?userId=$UID_T&eventoId=$EID&certificateId=ZZ-001")"
check "admin_download sin token -> 401"  401 "$(code "$BASE/admin_download.php?userId=$UID_T&eventoId=$EID&certificateId=ZZ-001")"
check "descarga con nro inexistente -> 404" 404 "$(code -H "$UAUTH" "$BASE/download.php?eventoId=$EID&certificateId=OTRO")"
check "descarga sin parámetros -> 400"   400 "$(code -H "$UAUTH" "$BASE/download.php")"
r=$(post "{\"action\":\"eliminar_evento\",\"evento_id\":$EID}")
check "no se puede borrar evento con participaciones" False "$(field "$r" success)"

echo "== Cargas masivas (CSV)"
printf 'nombre,apellido,usuario,contrasena\nAna,Uno,zz_smoke_a,abc\nBeto,Dos,zz_smoke_b,abc\nAna,Uno,zz_smoke_a,abc\n,,,\n' > "$TMP/u.csv"
r=$(curl -s -X POST "$BASE/admin.php" -H "$AUTH" -F action=subir_usuarios_archivo -F archivo=@"$TMP/u.csv;type=text/csv")
check "CSV usuarios: 2 nuevos"           2 "$(field "$r" exitosos)"
check "CSV usuarios: 1 duplicado"        1 "$(field "$r" duplicados)"
printf 'usuario,evento_id,nro_certificado,estado_pago\nzz_smoke_a,%s,ZZ-A,pagado\nzz_smoke_b,%s,ZZ-B,pendiente\nzz_smoke_x,%s,ZZ-X,pagado\n' "$EID" "$EID" "$EID" > "$TMP/p.csv"
r=$(curl -s -X POST "$BASE/admin.php" -H "$AUTH" -F action=subir_participaciones_archivo -F archivo=@"$TMP/p.csv;type=text/csv")
check "CSV participaciones: 2 nuevas"    2 "$(field "$r" exitosos)"
check "CSV participaciones: 1 error (usuario inexistente)" 1 "$(python3 -I -c "import json,sys;print(len(json.loads(sys.argv[1])['errores']))" "$r")"
r=$(post '{"action":"obtener_usuarios","busqueda":"zz_smoke_a"}')
OTHER=$(field "$r" usuarios.0.id)
check "certificado de OTRA persona (ZZ-A, pagado) -> 404" 404 "$(code -H "$UAUTH" "$BASE/download.php?userId=$OTHER&eventoId=$EID&certificateId=ZZ-A")"
echo "== Participantes de un evento"
r=$(post "{\"action\":\"obtener_participantes_evento\",\"evento_id\":$EID}")
check "lista los 3 participantes"        3 "$(field "$r" total)"
check "resumen: 3 en total"              3 "$(field "$r" resumen.total)"
check "resumen: 2 pagados"               2 "$(field "$r" resumen.pagados)"
check "resumen: 1 pendiente"             1 "$(field "$r" resumen.pendientes)"
check "incluye el nombre del evento"     "zz_smoke evento" "$(field "$r" evento.nombre_evento)"
r=$(post "{\"action\":\"obtener_participantes_evento\",\"evento_id\":$EID,\"busqueda\":\"zz_smoke_a\"}")
check "buscar por usuario"               1 "$(field "$r" total)"
check "el resumen no depende de la búsqueda" 3 "$(field "$r" resumen.total)"
r=$(post "{\"action\":\"obtener_participantes_evento\",\"evento_id\":$EID,\"busqueda\":\"ZZ-B\"}")
check "buscar por número de certificado" 1 "$(field "$r" total)"
check "y devuelve el estado de pago"     pendiente "$(field "$r" participantes.0.estado_pago)"
r=$(post "{\"action\":\"obtener_participantes_evento\",\"evento_id\":$EID,\"estado_pago\":\"pagado\"}")
check "filtro pagados: 2"                2 "$(field "$r" total)"
r=$(post "{\"action\":\"obtener_participantes_evento\",\"evento_id\":$EID,\"estado_pago\":\"pendiente\"}")
check "filtro pendientes: 1"             1 "$(field "$r" total)"
check "el pendiente es ZZ-B"             ZZ-B "$(field "$r" participantes.0.nro_certificado)"
r=$(post "{\"action\":\"obtener_participantes_evento\",\"evento_id\":$EID,\"estado_pago\":\"pagado\",\"busqueda\":\"ZZ-B\"}")
check "filtro + búsqueda se combinan (pagado y ZZ-B = 0)" 0 "$(field "$r" total)"
r=$(post "{\"action\":\"obtener_participantes_evento\",\"evento_id\":$EID,\"estado_pago\":\"inventado\"}")
check "estado inválido se trata como todos" 3 "$(field "$r" total)"
r=$(post "{\"action\":\"obtener_participantes_evento\",\"evento_id\":$EID,\"estado_pago\":\"pagado\"}")
check "el resumen no depende del filtro"   3 "$(field "$r" resumen.total)"
r=$(post "{\"action\":\"obtener_participantes_evento\",\"evento_id\":$EID,\"busqueda\":\"nadie-con-este-nombre\"}")
check "búsqueda sin resultados"          0 "$(field "$r" total)"
r=$(post "{\"action\":\"obtener_participantes_evento\",\"evento_id\":$EID,\"por_pagina\":2}")
check "paginación: 2 páginas"            2 "$(field "$r" total_paginas)"
r=$(post "{\"action\":\"obtener_participantes_evento\",\"evento_id\":$EID,\"por_pagina\":2,\"pagina\":2}")
check "paginación: la segunda trae 1"    1 "$(python3 -I -c "import json,sys;print(len(json.loads(sys.argv[1])['participantes']))" "$r")"
r=$(post "{\"action\":\"obtener_participantes_evento\",\"evento_id\":$EID,\"por_pagina\":100000}")
check "por_pagina enorme se limita a 100" 100 "$(field "$r" por_pagina)"
r=$(post '{"action":"obtener_participantes_evento","evento_id":999999}')
check "evento inexistente"               False "$(field "$r" success)"
r=$(post '{"action":"obtener_participantes_evento"}')
check "falta evento_id"                  False "$(field "$r" success)"
PBODY="{\"action\":\"obtener_participantes_evento\",\"evento_id\":$EID}"
check "sin token -> 401"                 401 "$(code -X POST "$BASE/admin.php" -H "$J" -d "$PBODY")"
check "con token de estudiante -> 403"   403 "$(code -X POST "$BASE/admin.php" -H "$J" -H "$UAUTH" -d "$PBODY")"

r=$(post "{\"action\":\"obtener_usuarios_eventos_referencia\"}")
check "datos de referencia"              True "$(field "$r" success)"

echo "== Limpieza"
for u in zz_smoke_a zz_smoke_b zz_adm1 zz_norm1 zz_smoke; do
  r=$(post "{\"action\":\"obtener_usuarios\",\"busqueda\":\"$u\"}")
  id=$(field "$r" usuarios.0.id)
  [ -n "$id" ] && post "{\"action\":\"eliminar_usuario\",\"user_id\":$id}" >/dev/null
done
r=$(post "{\"action\":\"eliminar_imagen_evento\",\"evento_id\":$EID}")
check "quitar imagen del evento"         True "$(field "$r" success)"
check "la imagen se borró del disco"     404 "$(code "$BASE/certificates/$IMGNAME")"
r=$(post "{\"action\":\"eliminar_evento\",\"evento_id\":$EID}")
check "eliminar evento"                  True "$(field "$r" success)"

echo
echo "Resultado: $pass ok, $fail fallos"
[ "$fail" -eq 0 ]
