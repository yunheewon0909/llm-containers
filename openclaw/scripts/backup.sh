#!/usr/bin/env bash
# Saves all OpenClaw data (settings, memory, conversations) to one file.
# The gateway is stopped for a moment so its databases are consistent.
# The file is private: it holds conversations and may hold credentials.
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
DIR="${1:-$PWD/backups}"
mkdir -p "$DIR"; chmod 700 "$DIR"
OUT="$DIR/openclaw-$(date +%Y%m%d-%H%M%S).tgz"
RUNNING="$(docker compose ps -q --status running openclaw)"
restart() { [ -z "$RUNNING" ] || docker compose start openclaw >/dev/null; }
trap restart EXIT
[ -z "$RUNNING" ] || docker compose stop openclaw >/dev/null
(umask 077; in_volume "$IMAGE" -c 'tar -C /data -czf - .' > "$OUT.part")
tar -tzf "$OUT.part" >/dev/null || die "backup is unreadable: $OUT.part"
mv "$OUT.part" "$OUT"
echo "$OUT"
