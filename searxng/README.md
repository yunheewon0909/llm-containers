# SearXNG

Private search backend for Open WebUI and Hermes.

## Requirements

- Docker Desktop
- `local-ai-network`

## Initial Setup

Create the shared network if it does not already exist:

```bash
docker network create local-ai-network
```

Build and start:

```bash
docker compose build --pull
docker compose up -d
```

## Status

```bash
docker compose ps
```

## Logs

```bash
docker compose logs -f
```

## Restart

```bash
docker compose restart
```

## Stop

```bash
docker compose down
```

## Update

```bash
docker compose build --pull
docker compose up -d --force-recreate --renew-anon-volumes
```

A plain `docker compose up -d` keeps the old settings. See
[Settings Changes](#settings-changes).

## Settings Changes

`Dockerfile` copies `settings.yml` into the image, so a settings change needs a
rebuild.

The base image declares `/etc/searxng` as a volume. Docker keeps that anonymous
volume when it recreates the container, so the old `settings.yml` stays in use
after a plain `docker compose up -d`. On 2026-12-05 this hid the
`contact_url` change below. Recreate the container with a fresh anonymous
volume:

```bash
docker compose build --pull
docker compose up -d --force-recreate --renew-anon-volumes
```

This does not touch the `searxng-cache` named volume. Check the active file:

```bash
docker exec searxng cat /etc/searxng/settings.yml
```

The `Dockerfile` generates `secret_key` at build time, so this also switches
the container to the new build's `secret_key`.

The old anonymous volume is left behind, attached to no container. On
2026-12-05 the leftover volume held only the old `settings.yml`; it was
removed after checking that no container used it.

List leftover volumes:

```bash
docker volume ls -f dangling=true
```

This list also includes volumes from other projects (on 2026-12-05 it showed
two). Do not remove them all with `prune`. Check each one with
`docker volume inspect <name>`, then remove it by name:

```bash
docker volume rm <name>
```

## Contact URL

SearXNG 2026.12.4 requires `general.contact_url`. If it is empty, the
`wikipedia`, `wikidata`, and `openstreetmap` engines are not registered. See
the [general settings docs](https://docs.searxng.org/admin/settings/settings_general.html)
and [searxng/searxng#6870](https://github.com/searxng/searxng/pull/6870)
(merged 2026-11-12). The reason is the
[Wikimedia User-Agent policy](https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_User-Agent_Policy).

This install uses the public repository URL:

```yaml
general:
  contact_url: "https://github.com/yunheewon0909/llm-containers"
```

The value is sent in the User-Agent to Wikipedia and Wikidata and is shown as
the contact link in the web UI footer. This repository is public, so do not
put a personal email address in `settings.yml`. To use another value, set the
`SEARXNG_CONTACT_URL` environment variable; it takes precedence over
`settings.yml`.

## Expected Startup Log Messages

These messages can be left alone on this install:

- `ahmia: can't register engine` and `torch: can't register engine`: onion
  engines that are disabled without a Tor proxy.
- `missing config file: /etc/searxng/limiter.toml` and
  `X-Forwarded-For nor X-Real-IP header is set!`: the limiter is off and the
  service is published only on `127.0.0.1`. The official docs do not say these
  two can be ignored; this is a judgment from the code and docs context.

After an update, check that no other engine failed to register:

```bash
docker logs searxng 2>&1 | grep -E 'ERROR|WARNING'
```

## Verification 2026-12-05

- SearXNG `2026.12.4+e734a72f5` (from `/config`).
- After the `contact_url` change, startup logs had no `wikipedia`, `wikidata`,
  or `openstreetmap` errors. `/config` lists all three as enabled.
- `/config` does not include a `contact_url` field. The URL appears in the
  home page HTML.
- `q=Seoul&engines=wikipedia`: 0 results, 1 infobox (Seoul).
- `q=Seoul&engines=wikidata`: first try timed out
  (`unresponsive_engines: wikidata, timeout`); two retries each returned
  0 results and 1 infobox (Seoul).
- `q=Seoul&engines=openstreetmap`: 1 result from `openstreetmap`. With
  `categories=map`, 10 results, 9 of them from `photon` only.

## Persistent Data

SearXNG runtime data is stored in the Docker named volume:

```text
searxng-cache
```

Inspect:

```bash
docker volume inspect searxng-cache
```

## Network and Local Access

SearXNG is published only on the host loopback interface:

```text
http://localhost:8888
```

It is available to containers on `local-ai-network` at:

```text
http://searxng:8080
```

Test from Open WebUI:

```bash
docker exec open-webui curl -s \
  "http://searxng:8080/search?q=test&format=json"
```

Test from Hermes:

```bash
docker exec hermes curl -s \
  "http://searxng:8080/search?q=test&format=json"
```

## Remote Access with Tailscale

Keep SearXNG bound to localhost and expose it privately to the tailnet with:

```bash
/Applications/Tailscale.app/Contents/MacOS/Tailscale \
  serve --bg --https=8443 localhost:8888
```

Check the assigned URL:

```bash
/Applications/Tailscale.app/Contents/MacOS/Tailscale serve status
```

For the complete port matrix, including Hermes Dashboard and VNC, see the
[repository Tailscale instructions](../README.md#remote-access-with-tailscale).

## Open WebUI

SearXNG Query URL:

```text
http://searxng:8080/search?q=<query>
```

## Hermes

SearXNG URL:

```text
http://searxng:8080
```

## Reset

> This deletes the SearXNG persistent cache.

```bash
docker compose down
docker volume rm searxng-cache
docker compose build --pull
docker compose up -d --force-recreate --renew-anon-volumes
```

Removing `searxng-cache` does not remove the anonymous `/etc/searxng` volume
that holds `settings.yml`. The recreate command above attaches a fresh
anonymous volume. The old one is left behind; see
[Settings Changes](#settings-changes).

Do not use `docker compose down -v` for normal shutdowns or updates.
