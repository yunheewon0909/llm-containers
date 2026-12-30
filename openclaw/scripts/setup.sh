#!/usr/bin/env bash
# Prepares this Mac, then starts OpenClaw. Safe to run again: it never
# overwrites .env or existing data.
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

if [ ! -f .env ]; then
  (umask 077; sed -e "s|^OPENCLAW_GATEWAY_TOKEN=.*|OPENCLAW_GATEWAY_TOKEN=$(openssl rand -hex 32)|" \
      -e "s|^CRAFT_BRIDGE_TOKEN=.*|CRAFT_BRIDGE_TOKEN=$(openssl rand -hex 32)|" \
      -e "s|^OPENCLAW_SHARED_DIR=.*|OPENCLAW_SHARED_DIR=$HOME/OpenClaw-Shared|" .env.example > .env)
  echo "Created .env"
fi
chmod 600 .env
mkdir -p "$(sed -n 's/^OPENCLAW_SHARED_DIR=//p' .env)"
docker network inspect local-ai-network >/dev/null 2>&1 || docker network create local-ai-network >/dev/null
docker compose up -d --wait --wait-timeout 180
