# PMIS on Portainer

PMIS (`pm.pagasa.co`) runs as the Portainer **Repository stack `pmis`** on the container server **web-int-01**, managed
from the central Portainer. Portainer builds the image from `Dockerfile` and starts `docker-compose.portainer.yml`.
The code, the `vendor` folder (no dev packages) and the built frontend are baked into the image; nothing is bind-mounted
except the uploaded files.

## Stack settings

| Setting | Value |
|---|---|
| Build method | Repository |
| Repository URL | `https://github.com/xdissidia/pm-is` (public: no credentials needed) |
| Reference | `refs/heads/production` |
| Compose path | `docker-compose.portainer.yml` |
| Environment | the stack env below (Advanced mode, paste) |

After a push to `production`: **Pull and redeploy** with *Re-pull image and redeploy* **off** (the image is built here, not pulled: with it on, compose tries Docker Hub, logs `pull access denied` and skips the build) (Portainer rebuilds the image either way), then run any new
migrations (below).

## Stack env

Required (the stack refuses to start without them):

| Variable | What |
|---|---|
| `APP_KEY` | Laravel key. Keep the existing one: sessions and encrypted values depend on it |
| `DB_PASSWORD` | Password of the DB user `pmis` |
| `SSO_CLIENT_SECRET` | Secret of SSO client `pmis` on `sso.pagasa.co` |
| `STORM_API_TOKEN` | API token PMIS uses to file and update tickets in STORM (the ETSD support app) |

Optional, with defaults: `PMIS_PORT` (8123), `APP_URL`/`ASSET_URL` (`https://pm.pagasa.co`), `DB_HOST` (`int-db`),
`DB_DATABASE` (`pmis_production`), `DB_USERNAME` (`pmis`), `LOG_LEVEL` (`info`), `MAIL_MAILER` (`log`),
`MAIL_FROM_ADDRESS`, `MAIL_FROM_NAME`, `SSO_URL`, `SSO_CLIENT_ID` (`pmis`), `STORM_URL`
(`https://support.etsd.pagasa.co`), `STORM_VERIFY_SSL` (`true`).

Keep `APP_NAME` at `pm.pagasa.co`: the session cookie name comes from it.

Never commit these values: this repository is public. Portainer writes the env to `stack.env` in its build checkout;
`.dockerignore` keeps it (and any `*.env`) out of the image. Check with
`docker run --rm --entrypoint sh pmis:latest -c 'ls -a /var/www/html'`.

## What the stack expects on the host

- External network `int-net` and the shared MariaDB `int-db` (stack `int-db`). Database `pmis_production`
  (utf8mb4_unicode_ci) and user `pmis`@`%` with ALL on it, created from the console:

  ```sql
  CREATE DATABASE pmis_production CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
  CREATE USER 'pmis'@'%' IDENTIFIED BY '<password>';
  GRANT ALL ON pmis_production.* TO 'pmis'@'%';
  ```

- `/srv/pmis/storage-app` (absolute path), mounted as `storage/app`: avatars and task attachments under `public/`,
  served at `/storage/...`. Files must be writable by the container's `www-data` (uid 33):
  `docker run --rm -v /srv/pmis/storage-app:/d alpine chown -R 33:33 /d`.

## Behaviour

- One container `pmis` (Apache + PHP 8.2). Queue is `sync`, cache and sessions are files inside the container (a
  redeploy signs everyone out). Logs go to stdout (`docker logs pmis`), json-file 10m × 3.
- Health: `GET /login` every minute.
- Real-time updates are off: there is no websockets server, broadcasts go to the log, and the frontend uses a no-op
  Echo when it is built without `VITE_PUSHER_APP_KEY`.
- Mail is log-only by default (`MAIL_MAILER=log`). To send real mail, set `MAIL_MAILER=smtp` and the `MAIL_HOST`,
  `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_ENCRYPTION` variables (add them to the compose file first).
- No scheduler runs. `app/Console/Kernel.php` defines prune jobs that never ran in production; starting them would
  delete old activities and notifications.
- `APP_DEBUG` is off and Clockwork is disabled.
- The app trusts all proxies (`TrustProxies`): HTTPS comes from the reverse proxy's `X-Forwarded-Proto`.

## Migrations and maintenance

```bash
docker exec pmis php artisan migrate --force
docker exec pmis php artisan optimize
docker exec pmis php artisan migrate:status
```

## Integrations

- **SSO** (`sso.pagasa.co`, client `pmis`, redirect `https://pm.pagasa.co/sso/callback`). The SSO button matches users
  by employee number; older accounts without one must be linked by an administrator.
- **STORM / ETSD support** (`support.etsd.pagasa.co`): PMIS files and updates tickets there with `STORM_API_TOKEN`
  (sync jobs). The support app calls PMIS's API (`/api/v1/users/lookup`, `/api/v1/tasks`, ...) with a Sanctum token
  stored in PMIS's `personal_access_tokens` table, so it moves with the database.
