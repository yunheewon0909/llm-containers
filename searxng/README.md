# SearXNG

Private search backend for Open WebUI and Hermes.

## Requirements

- Docker Desktop
- The [gateway](../gateway/README.md)

## Initial Setup

Create the secret key once:

```bash
test -f .env || (umask 077; echo "SEARXNG_SECRET=$(openssl rand -hex 32)" > .env)
```

Start:

```bash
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
docker compose pull && docker compose up -d
```

## Settings Changes

Edit `config/settings.yml`, then:

```bash
docker compose restart
```

The container reads this folder but cannot change it. It runs as the image's
own `searxng` user with no root rights, and only `/tmp` and the cache volume are
writable. The secret key is in `.env`, not in `settings.yml`.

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

- `radio browser: engine INIT failed`: this engine looks up names itself, which
  does not work behind the gateway. All searches go through the gateway.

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

## Verification 2026-12-30

SearXNG `2026.12.29+66aa12c6f` with the reduced rights: a general search
returned 25 results, `wikipedia` 1 infobox, and `github` 30 results. Only the
expected log messages above appeared.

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

The [gateway](../gateway/README.md) publishes SearXNG only on this Mac:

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

Expose SearXNG privately to the tailnet with:

```bash
/Applications/Tailscale.app/Contents/MacOS/Tailscale \
  serve --bg --https=8443 localhost:8888
```

Check the assigned URL:

```bash
/Applications/Tailscale.app/Contents/MacOS/Tailscale serve status
```

For the other services, see the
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
docker compose up -d
```

Do not use `docker compose down -v` for normal shutdowns or updates.
