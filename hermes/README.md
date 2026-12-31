# Hermes Agent

The official Hermes image with a virtual desktop (`latest-desktop`: TigerVNC,
Xfce, Chromium). No Mac folder is shared with it, and it runs with reduced
rights, 4 GiB of memory, and 2 CPUs.

It is not running at the moment. An earlier test with a custom desktop image
is summarized in [Test notes](#test-notes-2026-08-25).

## Set up

LM Studio must be running on port `1234`. The [gateway](../gateway/README.md) must be running.

```bash
docker compose run --rm hermes setup
```

LM Studio Base URL:

```text
http://host.docker.internal:1234/v1
```

Choose the `Local` terminal backend. Commands then run inside this container.
Never give the container the Docker socket.

Start:

```bash
docker compose up -d
```

## Web page

The web page is off until you turn it on:

```bash
docker exec hermes hermes config set webapp.enabled true
docker exec hermes hermes config set webapp.host 0.0.0.0
docker exec hermes hermes config set webapp.public_url http://localhost:9120
```

It also needs a sign-in. Type a password of your choice; it is not shown:

```bash
read -rs P && printf %s "$P" | docker exec -i hermes hermes webapp password --username admin --password-stdin; unset P
```

```bash
docker compose restart
```

Then open `http://localhost:9120`. It can answer with an error for the first
seconds after a restart. Hermes recommends Nous Portal sign-in instead of a
password when the page is reachable from other devices; see
[Webapp Authentication](https://github.com/NousResearch/hermes-agent/blob/main/apps/docs/content/en/user-guide/features/webapp-auth.md).

Port `8642` is the optional API. It does not answer unless
`API_SERVER_ENABLED`, `API_SERVER_HOST`, and `API_SERVER_KEY` are set.

## Virtual desktop

```bash
docker exec hermes hermes computer-use screen start
docker exec hermes hermes computer-use screen status
docker exec hermes hermes computer-use screen stop
```

View it in the web page under Bots → this bot → Screen. There is no separate
VNC port. Mouse and keyboard control by the agent also needs `cua-driver`,
which the image does not include:

```bash
docker exec hermes hermes computer-use install
```

## Web search

```text
http://searxng:8080
```

## Network

Through the [gateway](../gateway/README.md) Hermes reaches public websites and
LM Studio, but not the rest of the Mac or the home network.

## Operations

```bash
docker compose logs -f
docker compose restart
docker compose down
```

Update:

```bash
docker compose pull && docker compose up -d
```

## Reset Hermes

This deletes all Hermes settings, conversations, and sign-ins:

```bash
docker compose down -v
```

## Verification (2026-12-30)

Hermes 1.1.2, with a temporary container and data that were deleted afterwards:
start, restart, web page sign-in screen, virtual desktop start, Chromium page
load, and SearXNG search all worked with the reduced rights. Behind the gateway,
the web page, websites, LM Studio, and SearXNG were reachable and the Mac was not. Setup with a model
and agent mouse and keyboard control were not tested.

## Test notes (2026-08-25)

These notes are about the earlier custom desktop image, which has been removed.

- Inside the container, Hermes felt closer to a chatbot than an assistant.
- The desktop was too slow for normal use, and VNC lagged badly.
- Chromium was effectively the only usable application.

Docker use was paused after that test. The current official desktop image has
not been compared with it yet.
