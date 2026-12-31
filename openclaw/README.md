# OpenClaw

A blank OpenClaw from the official image. No model, channel, or tool is set up,
and no Mac folder is shared with it.

## Start

The [gateway](../gateway/README.md) must be running.
Create the web page password once:

```bash
(umask 077; echo "OPENCLAW_GATEWAY_TOKEN=$(openssl rand -hex 32)" > .env)
```

```bash
docker compose up -d
```

Set it up:

```bash
docker compose exec openclaw node dist/index.js onboard
```

Do not install a background service; Docker does that job. Do not connect the
Mac as a node, because OpenClaw could then run commands on the Mac.

| Service | Address from OpenClaw |
| --- | --- |
| LM Studio on the Mac | `http://host.docker.internal:1234` |
| SearXNG | `http://searxng:8080` |
| Crawl4AI (needs its token) | `http://crawl4ai:11235` |
| Open WebUI (needs a sign-in) | `http://open-webui:8080` |

Then open `http://localhost:18790` and enter the password from `.env`. If the page
says `pairing required`, approve this browser once:

```bash
docker compose exec openclaw node dist/index.js devices list
docker compose exec openclaw node dist/index.js devices approve <requestId>
```

To let OpenClaw read web pages, tell it after the setup that the gateway looks up
website names:

```bash
docker compose exec openclaw node dist/index.js config set tools.web.fetch.useTrustedEnvProxy true
```

## Go back to blank

This deletes all OpenClaw settings, conversations, and sign-ins:

```bash
docker compose down -v && docker compose up -d
```

## Update

```bash
docker compose pull && docker compose up -d
```

## Sandbox

OpenClaw cannot see Mac files, has no root rights, and can write only to its two
volumes and `/tmp`. It has 3 GiB of memory. Through the
[gateway](../gateway/README.md) it reaches public websites and LM Studio, but not
the rest of the Mac or the home network. It can still reach the containers in
the table above.
