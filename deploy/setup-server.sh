#!/usr/bin/env bash
# One-time setup of the server for OstadNegar. Safe to run again.
# From the project folder in Git Bash:
#   ssh iran "bash -s" < deploy/setup-server.sh
#   then nginx and HTTPS: see the top of deploy/nginx-ostadnegar.conf
#   scp deploy/nginx-ostadnegar-headers.conf iran:/etc/nginx/snippets/ostadnegar-headers.conf
#   and the nightly backup: bash deploy/setup-backups.sh (after the first deploy)
#
# Leaves everything else on the server alone: its own Node, pm2 apps and nginx sites.
set -euo pipefail

APP=/opt/ostadnegar
NODE_VERSION=v22.18.0

echo "==> Swap (so nothing gets killed when memory runs short)"
if ! swapon --show | grep -q /swapfile; then
    [ -f /swapfile ] || fallocate -l 1G /swapfile
    chmod 600 /swapfile
    mkswap /swapfile >/dev/null
    swapon /swapfile
fi
grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
# Use swap only when really needed
echo 'vm.swappiness=10' > /etc/sysctl.d/99-swap.conf
sysctl -q -p /etc/sysctl.d/99-swap.conf
swapon --show

echo "==> Node $NODE_VERSION for OstadNegar only (the system Node is not changed)"
if [ "$("$APP/node/bin/node" -v 2>/dev/null || true)" != "$NODE_VERSION" ]; then
    tmp="$(mktemp -d)"
    file="node-$NODE_VERSION-linux-x64.tar.xz"
    curl -fsSL -o "$tmp/$file" "https://nodejs.org/dist/$NODE_VERSION/$file"
    curl -fsSL -o "$tmp/SHASUMS256.txt" "https://nodejs.org/dist/$NODE_VERSION/SHASUMS256.txt"
    (cd "$tmp" && grep " $file\$" SHASUMS256.txt | sha256sum -c -)
    rm -rf "$APP/node"
    mkdir -p "$APP/node"
    tar -xJf "$tmp/$file" -C "$APP/node" --strip-components=1
    rm -rf "$tmp"
fi
"$APP/node/bin/node" -v

echo "==> Folders and settings"
mkdir -p "$APP/releases" "$APP/shared/data"
if [ ! -f "$APP/shared/backend.env" ]; then
    cat > "$APP/shared/backend.env" <<'ENV'
# OstadNegar API settings on this server (kept between deploys)
PORT=4100
HOST=127.0.0.1
DATABASE_PATH=/opt/ostadnegar/shared/data/ostadnegar.db
NODE_ENV=production
APP_URL=https://ostadnegar.ir
TRIAL_DAYS=14
# Empty = Zarinpal test mode (no real money)
ZARINPAL_MERCHANT_ID=
ZARINPAL_SANDBOX=false
# Mobile numbers that may open the admin panel, separated by commas
ADMIN_PHONES=
ENV
    chmod 600 "$APP/shared/backend.env"
fi
ls -la "$APP"
