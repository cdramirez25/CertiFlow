# ─── Imagen base: PHP 8.2 con Apache incluido ───────────────────────────────
FROM php:8.2-apache

# ─── Extensiones PHP que necesita el proyecto ────────────────────────────────
RUN apt-get update && apt-get install -y \
    pkg-config \
    libpng-dev \
    libjpeg62-turbo-dev \
    libfreetype6-dev \
    libonig-dev \
    zip \
    unzip \
    git \
    && docker-php-ext-configure gd \
        --with-freetype=/usr/include/ \
        --with-jpeg=/usr/include/ \
    && docker-php-ext-install pdo pdo_mysql gd mbstring \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

# ─── Composer ────────────────────────────────────────────────────────────────
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

# ─── Apache: sirve backend/public y reenvía todo al front controller ────────
RUN a2enmod rewrite headers
COPY docker/apache.conf /etc/apache2/sites-available/000-default.conf

# ─── PHP: límites de subida (imágenes de hasta 15 MB) ────────────────────────
COPY docker/php.ini /usr/local/etc/php/conf.d/certiflow.ini

# ─── Arranque: instala vendor/ si falta y deja escribible public/certificates ─
COPY docker/entrypoint.sh /usr/local/bin/certiflow-entrypoint
RUN chmod +x /usr/local/bin/certiflow-entrypoint

WORKDIR /var/www/html

# NOTA: el código NO se copia a la imagen; viene del volumen ./backend (docker-compose.yml),
# así los cambios locales se reflejan al instante.
ENTRYPOINT ["certiflow-entrypoint"]
CMD ["apache2-foreground"]
