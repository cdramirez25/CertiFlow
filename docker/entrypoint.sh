#!/bin/sh
set -e

cd /var/www/html

# Instala las dependencias de PHP la primera vez (el código viene del volumen montado)
if [ ! -f vendor/autoload.php ]; then
    echo "[certiflow] vendor/ no existe: ejecutando composer install..."
    composer install --no-interaction --prefer-dist --no-progress
fi

# Carpeta de imágenes de fondo: debe poder escribirla Apache
mkdir -p public/certificates
chown -R www-data:www-data public/certificates 2>/dev/null || true

exec "$@"
