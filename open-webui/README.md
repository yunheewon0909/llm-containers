# Open WebUI

## Requirements

- Docker Desktop
- LM Studio
- LM Studio API server running on port `1234`
- The [gateway](../gateway/README.md)

## Start

```bash
docker compose up -d
```

Open:

```text
http://localhost:3000
```

## Connect to LM Studio

Add an OpenAI-compatible connection in Open WebUI:

```text
http://host.docker.internal:1234/v1
```

If LM Studio authentication is enabled, enter the API token in Open WebUI.

## Remote Access with Tailscale

The [gateway](../gateway/README.md) publishes Open WebUI only on this Mac.

Open WebUI uses HTTPS port `10000`, while its local Docker port remains `3000`.
Put the address in `.env`, or the browser on the other device is refused:

```text
OPEN_WEBUI_REMOTE_ORIGIN=https://<mac-magicdns-name>:10000
```

If Tailscale is installed as a macOS app:

```bash
/Applications/Tailscale.app/Contents/MacOS/Tailscale serve --bg --https=10000 localhost:3000
```

Check the assigned URL:

```bash
/Applications/Tailscale.app/Contents/MacOS/Tailscale serve status
```

From another device connected to the same tailnet, open
`https://<mac-magicdns-name>:10000/` using the MagicDNS name shown above.

For the other services, see the
[repository Tailscale instructions](../README.md#remote-access-with-tailscale).

## Sandbox

- Tools, Functions, and external tool servers are off (`ENABLE_PLUGINS`),
  because they run Python inside this container and a chat model can write
  them. Chat, web search, and documents still work.
- The container has no extra root rights, 3 GiB of memory, and no Mac folder.
- Only the addresses in `CORS_ALLOW_ORIGIN` may use the API from a browser.

## Network

Open WebUI has no way out of its own. The [gateway](../gateway/README.md) passes
public websites and LM Studio, and refuses the rest of the Mac and the home
network. `ENABLE_LOCAL_WEB_FETCH` is on because only the gateway can look up
website names; the gateway refuses private addresses instead. Pages of the
other containers can be attached to a chat.

## Web Search with SearXNG

Enable Web Search in Open WebUI and select SearXNG.

Query URL:

```text
http://searxng:8080/search?q=<query>
```

Test connectivity:

```bash
docker exec open-webui curl -s \
  "http://searxng:8080/search?q=test&format=json"
```

## Use files from the shared folder

Do not mount the [shared folder](../README.md#shared-folder) here. Open WebUI reads only
files that are uploaded to it, so a mount has no effect. Use the browser on the Mac:

- One file: drop it from `~/AgentWork` into the chat.
- A whole folder: create a new knowledge base in **Workspace > Knowledge**, then choose
  **+ > Sync directory** and pick the folder. Sync again after files change.

Sync makes the knowledge base match the folder and removes files that are not in it, so
use a separate knowledge base for it. See the
[official guide](https://docs.openwebui.com/features/knowledge/knowledge-bases).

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

An update can change the database so that the old version no longer opens it.
Back up first (about 5 GB of data; `backups/` is ignored by Git):

```bash
mkdir -p backups && chmod 700 backups
docker compose stop
docker run --rm --network none --user 0 --entrypoint tar -v open-webui-data:/data:ro ghcr.io/open-webui/open-webui:latest cz -C /data . > "backups/openwebui-$(date +%F).tar.gz"
```

```bash
docker compose pull && docker compose up -d
```

The backup holds conversations and keys. Keep it private.

## Persistent Data

Open WebUI data is stored in the Docker named volume:

```text
open-webui-data
```

Inspect:

```bash
docker volume inspect open-webui-data
```

## Reset

> This deletes all Open WebUI data.

```bash
docker compose down
docker volume rm open-webui-data
docker compose up -d
```

Do not use `docker compose down -v` for normal shutdowns or updates.
