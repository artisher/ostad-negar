#!/usr/bin/env bash
# Builds OstadNegar on this computer and puts it live on the server.
# Run from the project folder in Git Bash:   bash deploy/deploy.sh
#
# The server keeps its own settings (/opt/ostadnegar/shared/backend.env) and
# database (/opt/ostadnegar/shared/data); a deploy never touches them.
set -euo pipefail

SERVER="${SERVER:-iran}"
APP=/opt/ostadnegar
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
STAGE="$(mktemp -d)"
trap 'rm -rf "$STAGE"' EXIT

echo "==> Building the API"
(cd "$ROOT/backend" && npm run build)

echo "==> Building the website"
# The website passes /api on to the API at this address on the server
(cd "$ROOT/frontend" && BACKEND_URL=http://127.0.0.1:4100 npm run build)

echo "==> Packing"
mkdir -p "$STAGE/backend" "$STAGE/frontend/.next"
cp -r "$ROOT/backend/dist" "$ROOT/backend/package.json" "$ROOT/backend/package-lock.json" "$STAGE/backend/"
cp -r "$ROOT/frontend/.next/standalone/." "$STAGE/frontend/"
cp -r "$ROOT/frontend/.next/static" "$STAGE/frontend/.next/static"
[ -d "$ROOT/frontend/public" ] && cp -r "$ROOT/frontend/public" "$STAGE/frontend/public"
tar -czf "$STAGE.tgz" -C "$STAGE" .

echo "==> Uploading ($(du -h "$STAGE.tgz" | cut -f1))"
scp -q "$STAGE.tgz" "$SERVER:/tmp/ostadnegar-release.tgz"
scp -q "$ROOT/deploy/ecosystem.config.cjs" "$SERVER:$APP/ecosystem.config.cjs"
rm -f "$STAGE.tgz"

echo "==> Switching the server to the new version"
ssh "$SERVER" "bash -s" <<'REMOTE'
set -euo pipefail
APP=/opt/ostadnegar
export PATH="$APP/node/bin:$PATH"

release="$APP/releases/$(date +%Y%m%d-%H%M%S)"
mkdir -p "$release"
tar -xzf /tmp/ostadnegar-release.tgz -C "$release"
rm -f /tmp/ostadnegar-release.tgz

# Only the API needs packages (the website was built self-contained)
(cd "$release/backend" && npm ci --omit=dev --no-audit --no-fund --loglevel=error)
ln -sfn "$APP/shared/backend.env" "$release/backend/.env"

ln -sfn "$release" "$APP/current"
pm2 startOrReload "$APP/ecosystem.config.cjs" --update-env
pm2 save >/dev/null

# Keep the last 3 versions, to go back quickly if needed
ls -1dt "$APP"/releases/* | tail -n +4 | xargs -r rm -rf
echo "Live: $(basename "$release")"
REMOTE
