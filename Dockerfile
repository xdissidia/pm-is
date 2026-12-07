# PMIS image for the Portainer stack (docker-compose.portainer.yml).
# Classic-builder safe (agent builds run with DOCKER_BUILDKIT=0): no "# syntax", RUN --mount, COPY --chmod or heredocs.
# Code, vendor (no dev packages) and built assets are baked in; secrets come only from the stack env at runtime.

FROM composer:2 AS vendor
WORKDIR /app
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --no-scripts --no-autoloader --prefer-dist --ignore-platform-reqs

FROM node:22-slim AS assets
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
COPY --from=vendor /app/vendor ./vendor
# Real-time updates are off (no websockets server); an empty key makes the frontend use a no-op Echo.
ARG VITE_APP_NAME=pm.pagasa.co
ARG VITE_PUSHER_APP_KEY=
ARG VITE_PUSHER_HOST=
ARG VITE_PUSHER_PORT=
ARG VITE_PUSHER_SCHEME=https
ARG VITE_PUSHER_APP_CLUSTER=mt1
ENV VITE_APP_NAME=$VITE_APP_NAME VITE_PUSHER_APP_KEY=$VITE_PUSHER_APP_KEY VITE_PUSHER_HOST=$VITE_PUSHER_HOST \
    VITE_PUSHER_PORT=$VITE_PUSHER_PORT VITE_PUSHER_SCHEME=$VITE_PUSHER_SCHEME VITE_PUSHER_APP_CLUSTER=$VITE_PUSHER_APP_CLUSTER
RUN npm run build

FROM php:8.2-apache

# install-php-extensions adds the build deps, then keeps only the runtime libraries.
COPY --from=mlocati/php-extension-installer:2 /usr/bin/install-php-extensions /usr/local/bin/
RUN sed -i 's#http://deb.debian.org#https://deb.debian.org#g' /etc/apt/sources.list.d/debian.sources \
    && install-php-extensions gd intl ldap zip bcmath exif opcache pdo_mysql

RUN mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini" \
    && { echo 'upload_max_filesize=64M'; echo 'post_max_size=64M'; echo 'memory_limit=512M'; echo 'expose_php=Off'; \
         echo 'opcache.enable=1'; echo 'opcache.validate_timestamps=0'; } > "$PHP_INI_DIR/conf.d/pmis.ini" \
    && a2enmod rewrite headers \
    && echo 'ServerTokens Prod' > /etc/apache2/conf-enabled/zz-pmis-security.conf \
    && echo 'ServerSignature Off' >> /etc/apache2/conf-enabled/zz-pmis-security.conf

COPY docker/apache/pmis.conf /etc/apache2/sites-available/000-default.conf

WORKDIR /var/www/html
COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer
COPY . .
COPY --from=vendor /app/vendor ./vendor
COPY --from=assets /app/public/build ./public/build

RUN mkdir -p storage/app/public storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
    && composer dump-autoload --no-dev --optimize --no-interaction \
    && rm -f /usr/local/bin/composer \
    && rm -f public/storage && ln -s /var/www/html/storage/app/public public/storage \
    && chown -R www-data:www-data storage bootstrap/cache

EXPOSE 80
CMD ["apache2-foreground"]
