# OpenClaw

A blank OpenClaw from the official image. No model, channel, or tool is set up,
and no Mac folder is shared with it.

## Start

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

Do not install a background service; Docker does that job. LM Studio on the Mac
is `http://host.docker.internal:1234`.

Then open `http://localhost:18790` and enter the password from `.env`.

## Go back to blank

This deletes all OpenClaw settings, conversations, and sign-ins:

```bash
docker compose down -v && docker compose up -d
```

## Update

Change the version in `compose.yaml`, then run `docker compose up -d`.
