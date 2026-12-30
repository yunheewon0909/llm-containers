# OpenClaw

A blank OpenClaw in a container. It starts with no model, agent settings,
channels, or tools; you choose them during onboarding. LM Studio and the Craft
apps stay on the Mac.

## Start

```bash
scripts/setup.sh
```

It creates `.env` with random tokens, the shared folder (`~/OpenClaw-Shared`),
and the Docker network, then starts the containers. After the first time,
`docker compose up -d` is enough.

Set it up:

```bash
docker compose exec openclaw node dist/index.js onboard
```

- Keep the gateway on port `18789` with bind `lan` and token sign-in.
- LM Studio's address is `http://127.0.0.1:1234`, not `host.docker.internal`.
- Do not install a background service. Docker does that job.

Then open `http://localhost:18790`. The sign-in token is
`OPENCLAW_GATEWAY_TOKEN` in `.env`.

## Go back to blank

This deletes all settings, memory, and conversations. Run `scripts/backup.sh`
first if you may want them again.

```bash
docker compose down -v
docker compose up -d
```

`docker compose down` without `-v` keeps everything.

## Backup and recovery

```bash
scripts/backup.sh
scripts/restore.sh backups/openclaw-<date>.tgz
```

A backup holds settings, memory, conversations, and credentials. The gateway
stops for a few seconds while it is made. Git ignores `backups/` and `.env`. Keep
copies of both on another disk. On a new Mac: clone this repository, put `.env`
back (or let `scripts/setup.sh` make a new one), run `scripts/setup.sh`, then
restore.

## How it is closed off

```text
Mac                                Docker
LM Studio             :1234 <──┐
Craft bridge          :8931 <──┤
                               edge <── openclaw (internal network, no internet)
SearXNG container     :8080 <──┤
public web, ports 80/443    <──┘
```

| Part | Job |
| --- | --- |
| `openclaw` | OpenClaw itself. Sees one Mac folder: `~/OpenClaw-Shared` |
| `openclaw-edge` | The only way in or out |
| `openclaw-loopback` | Offers edge's ports to OpenClaw on `127.0.0.1` |

From inside, LM Studio is `http://127.0.0.1:1234`, SearXNG is
`http://127.0.0.1:8080`, and the Craft bridge is `http://127.0.0.1:8931/<app>`.
The Mac's files, the home network, and other containers are not reachable.
Check this after every change:

```bash
scripts/check.sh
```

What it does not protect: anything in the shared folder can be changed or
deleted, and a tricked agent could send what it can see to a public website.

## Craft apps (optional)

Runs on the Mac until Ctrl+C, and starts only the apps in
`craft-bridge/apps.json`, each limited to the shared folder. It needs Node.js.

```bash
scripts/craft-bridge.sh
```

OpenClaw does not know about the apps until you add them as MCP servers.
FilmCraft, GridCraft, and LightCraft are left out: their help shows no folder
limit (checked 2026-12-30).

## Update

The image is pinned by version and digest in `compose.yaml`. Run
`scripts/backup.sh`, change both, run `docker compose up -d`, then
`scripts/check.sh`. To find a digest:

```bash
docker buildx imagetools inspect ghcr.io/openclaw/openclaw:<version>
```
