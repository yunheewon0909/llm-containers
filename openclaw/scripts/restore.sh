#!/usr/bin/env bash
# Replaces all OpenClaw data with a backup. Current data is backed up first.
# Usage: scripts/restore.sh backups/openclaw-<date>.tgz
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
[ $# = 1 ] && [ -f "$1" ] || die "usage: scripts/restore.sh <backup.tgz>"
FILE="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"
tar -tzf "$FILE" | grep -qE '^\./(state|openclaw\.json)' || die "not an OpenClaw backup: $FILE"
[ -f .env ] || die "no .env: run scripts/setup.sh first, then restore"
if docker volume inspect "$VOLUME" >/dev/null 2>&1; then
  echo "Current data saved to: $(scripts/backup.sh)"
fi
docker compose down
docker compose create
in_volume "$IMAGE" -c 'find /data -mindepth 1 -delete && tar -C /data --no-same-owner -xzf -' < "$FILE"
docker compose up -d --wait --wait-timeout 180
echo "Restored $FILE"
