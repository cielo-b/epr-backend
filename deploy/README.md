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
4. `docker compose up -d --build`: this builds the three images here and starts everything.
   The API creates the database tables on first start.
5. Create the first administrator once, then remove `SUPERADMIN_CREATION_KEY` from `.env`
   and run `docker compose up -d api`:

   ```bash
   curl -X POST https://APP_DOMAIN/api/auth/create-superadmin -H 'Content-Type: application/json' \
     -d '{"email":"…","password":"…","firstName":"…","lastName":"…","superadminCreationKey":"…"}'
   ```
6. Backups: add `deploy/backup.sh` to cron (see the script) and copy `deploy/backups`
   to a second site.

## Updates

Pull the new code in each repository, then rebuild and restart:

```bash
cd /srv/epr && git -C epr-backend pull && git -C epr-frontend pull && git -C epr-website pull
cd epr-backend/deploy && docker compose up -d --build
```

To roll back, check out the previous commit in the repository concerned and run the same
`docker compose up -d --build`.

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
