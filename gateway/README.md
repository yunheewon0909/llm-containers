# Gateway

The gate between the containers and everything else. The other containers sit on
`local-ai-network`, which has no way out. Two ready-made open source programs
stand at its edge:

- **Squid** (outbound) lets public websites through and refuses the Mac, the
  home network, the tailnet, and other private addresses.
- **nginx** (inbound) publishes the web pages on this Mac and passes the
  containers' requests to LM Studio (port `1234`) and to the optional
  [speech server](../README.md#speech-to-text-on-the-mac-optional) (port `8178`) on the Mac.

```text
browser on this Mac ──→ nginx ──→ web pages of the containers
containers ──→ nginx ──→ LM Studio (port 1234), speech server (port 8178)
containers ──→ Squid ──→ public websites (ports 80 and 443)
containers ──✕── Mac, home network, tailnet
```

## Start

Start this before the other services. It also creates `local-ai-network`:

```bash
docker compose up -d
```

If an older `local-ai-network` without these limits exists, stop every service
(`docker compose down` in each directory, without `-v`), run
`docker network rm local-ai-network`, and start again.

If the gateway stops, every web page and the containers' internet access stop too.

## Ports

| Port on this Mac | Service |
| --- | --- |
| `3000` | Open WebUI |
| `8888` | SearXNG |
| `11235` | Crawl4AI |
| `18790` | OpenClaw |
| `9120` | Hermes web page |
| `8642` | Hermes API |

To add one, add it to `ports` in `compose.yaml` and to `map` and `listen` in the
`stream` part of `nginx.conf`.

OpenClaw's port is different: it is in the `http` part, because OpenClaw wants its
proxy to name the client. nginx overwrites the forwarded headers there.

nginx has the fixed address `172.19.0.2`, and Docker gives the other containers
addresses from `172.19.128.0/17`. OpenClaw and Hermes trust exactly this address as
their proxy. If you change it, change `gateway.trustedProxies` in OpenClaw and
`dashboard.trusted_proxies` in Hermes too. Pick a range that your home network
does not use.

## What it does not stop

- A tricked agent can still send what it knows to a public website.
- The containers can reach each other. Passwords and keys protect them there.
- Programs that ignore the proxy settings do not get out at all. Only web
  traffic on ports 80 and 443 passes, so SSH, for example, does not work.
- Crawl4AI is also on `gateway-outside`, because it must look up website names
  itself. It refuses private addresses on its own and fetches through Squid.

## See what passed and what was refused

```bash
docker logs gateway-squid
```

`TCP_DENIED` means refused. The log contains visited website names.

After changing `squid.conf` or `nginx.conf`:

```bash
docker compose restart
```

## Update

```bash
docker compose pull && docker compose up -d
```

Squid uses Canonical's maintained `7.2-26.04_stable` tag, which receives updates.
The image's `latest` tag was still an old 6.13 release on 2026-12-30.

nginx uses the official `nginx:alpine` image, run as its unprivileged user. On
2026-12-31 it was 1.31.11, while `nginxinc/nginx-unprivileged` was still 1.31.7
without the later security fixes.

## Verification (2026-12-30)

Tested from inside OpenClaw and Open WebUI, and with a temporary Hermes.

- Passed: public websites, LM Studio, SearXNG, the web pages, and Tailscale.
- Refused through Squid: the router, the Mac's own address, the Docker host,
  `169.254.169.254`, and a public name that points to `127.0.0.1`.
- Failed without Squid: every address outside `local-ai-network`.
- `openclaw proxy validate` passed.

Repeated on 2026-12-31 after the nginx image change: the web pages, Tailscale,
websites, and LM Studio passed, and the Mac and direct routes were refused.

## References

- [OpenClaw network proxy](https://docs.openclaw.ai/security/network-proxy),
  including the list of addresses to refuse
- [Hermes network isolation](https://github.com/NousResearch/hermes-agent/blob/main/apps/docs/content/en/user-guide/egress/network-isolation.md)
- [Docker gateway modes](https://docs.docker.com/engine/network/port-publishing/#gateway-modes)
