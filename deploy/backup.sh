#!/bin/sh
# Nightly backup of the database and uploaded files. Run from deploy/, e.g. in cron:
#   15 2 * * * cd /srv/epr/epr-backend/deploy && ./backup.sh >> backup.log 2>&1
# Copy the backup folder off the server too (another Rwandan site keeps data in the country).
set -eu
DIR=${BACKUP_DIR:-./backups}
KEEP_DAYS=${KEEP_DAYS:-30}
STAMP=$(date +%Y%m%d-%H%M)
mkdir -p "$DIR"
umask 077

docker compose exec -T db pg_dump -U epr -d epr --format=custom > "$DIR/db-$STAMP.dump"
docker compose run --rm --no-deps -T --entrypoint tar api -czf - -C /app storage uploads private-uploads > "$DIR/files-$STAMP.tar.gz"

find "$DIR" -name 'db-*.dump' -mtime +"$KEEP_DAYS" -delete
find "$DIR" -name 'files-*.tar.gz' -mtime +"$KEEP_DAYS" -delete
echo "$(date -Iseconds) backup $STAMP done"
# Restore: docker compose exec -T db pg_restore -U epr -d epr --clean --if-exists < db-STAMP.dump
