#!/usr/bin/env bash
# Turns on the nightly database backup on the server. Run once, after a deploy
# that includes backend/dist/backup.js:   bash deploy/setup-backups.sh
#
# Every night at 03:00 Tehran time (23:30 UTC) the server writes
# /opt/ostadnegar/shared/backups/ostadnegar-<date>.db.gz and keeps 30 days.
# deploy/pull-backups.ps1 copies them to this computer, so a copy also lives
# outside the server.
set -euo pipefail

SERVER="${SERVER:-iran}"

ssh "$SERVER" "bash -s" <<'REMOTE'
set -euo pipefail
APP=/opt/ostadnegar
mkdir -p "$APP/shared/backups"
# Only root may read the copies: they hold every teacher's data
chmod 700 "$APP/shared/backups"

cat > /etc/cron.d/ostadnegar-backup <<CRON
# OstadNegar: nightly database backup (03:00 Tehran time)
30 23 * * * root cd $APP/current/backend && BACKUP_DIR=$APP/shared/backups $APP/node/bin/node dist/backup.js >> $APP/shared/backups.log 2>&1
CRON
chmod 644 /etc/cron.d/ostadnegar-backup

# One backup now, to check it works
cd "$APP/current/backend"
BACKUP_DIR="$APP/shared/backups" "$APP/node/bin/node" dist/backup.js | tee -a "$APP/shared/backups.log"
ls -la "$APP/shared/backups"
REMOTE
