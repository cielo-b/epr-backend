# Deploying EPR

One server runs everything with Docker: PostgreSQL, the API, the church management app, the
public website, and Caddy, which gets and renews HTTPS certificates.

Personal data about church members is sensitive under Law No. 058/2021, and it should stay
in Rwanda: use a Rwandan host (for example AOS or another RURA-licensed data centre) unless
NCSA has authorised hosting elsewhere.

## First install

1. A Linux server with Docker, and two DNS names pointing at it: one for the app (and API),
   one for the website.
2. Check out the three repositories side by side, e.g. in `/srv/epr`:
   `epr-backend`, `epr-frontend`, `epr-website`.
3. `cd /srv/epr/epr-backend/deploy && cp .env.example .env`, then fill in `.env`
   (secrets: `openssl rand -base64 48`). Keep `.env` readable by root only.
4. Images: either `docker login ghcr.io` (a token that can read packages) and
   `docker compose pull`, or build here with `docker compose build`.
5. `docker compose up -d`. The API creates the database tables on first start.
6. Create the first administrator once, then remove `SUPERADMIN_CREATION_KEY` from `.env`
   and run `docker compose up -d api`:

   ```bash
   curl -X POST https://APP_DOMAIN/api/auth/create-superadmin -H 'Content-Type: application/json' \
     -d '{"email":"…","password":"…","firstName":"…","lastName":"…","superadminCreationKey":"…"}'
   ```
7. Backups: add `deploy/backup.sh` to cron (see the script) and copy `deploy/backups`
   to a second site.

## Updates

Pushing to the `production` branch of a repository runs its tests, builds its image, and
installs it on the server (`.github/workflows/deploy.yml` lists the secrets it needs).
Each deploy writes the installed commit to `API_TAG`, `WEB_TAG` or `SITE_TAG` in `.env`.
To roll back, set the previous commit there and run `docker compose up -d`.

## Database changes

The schema lives in `src/database/migrations`; the API runs new migrations when it starts.
After changing an entity:

```bash
pnpm build
DATABASE_URL=… pnpm migration:generate src/database/migrations/DescribeTheChange
pnpm build && pnpm migration:check   # no differences left
```

A database created before migrations existed (schema synchronised from the entities) needs
nothing: the first migration sees the tables and is recorded as already applied. Bring such a
database up to date with the current entities first, or `migration:check` will show the gap.
