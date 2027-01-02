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

- Tools and Functions are off (`ENABLE_TOOLS`, `ENABLE_FUNCTIONS`), because they run
  Python inside this container and a chat model can write them. Chat, web search, and
  documents still work.
- External tool servers are on (`ENABLE_TOOL_SERVERS`), for
  [Crawl4AI](#page-reading-with-crawl4ai-optional). They run elsewhere, and only an
  admin can add one. `ENABLE_PLUGINS` is the main switch for all three. Connect only
  servers you trust.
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

## Page reading with Crawl4AI (Optional)

The built-in reader misses pages that build their text with JavaScript. Ask the owner
before adding this. Start [Crawl4AI](../crawl4ai/README.md) first, then open
**Settings > Integrations** (admin section), press **+** next to **Connectors**, and
choose **OpenAPI**:

- URL: `http://crawl4ai:11235`
- Auth: Bearer, with `CRAWL4AI_API_TOKEN` from `crawl4ai/.env`
- ID: `crawl4ai`, Name: `Crawl4AI`
- Advanced > OpenAPI Spec: choose **JSON** and paste the text below. Do not use the
  address of Crawl4AI's own spec: it would also hand over running JavaScript and more.

```json
{"openapi":"3.1.0","info":{"title":"Crawl4AI","version":"1"},"paths":{"/md":{"post":{"operationId":"read_web_page","description":"Read a web page as clean text, also pages that need JavaScript. Always use this instead of fetch_url to open a link. Use fetch_url only if this fails.","requestBody":{"required":true,"content":{"application/json":{"schema":{"type":"object","properties":{"url":{"type":"string","description":"Full http or https address"}},"required":["url"]}}}},"responses":{"200":{"description":"The page as Markdown"}}}}}}
```

Then switch it on with **+** in a chat, or for every new chat by making it a default
tool of the models. The built-in `fetch_url` cannot be removed on its own, so the
model may still choose it. If the Crawl4AI token changes, change it here too.

FilmCraft cannot be connected: Open WebUI supports only
[Streamable HTTP](https://docs.openwebui.com/features/extensibility/mcp) for MCP, and
FilmCraft's container uses SSE.

## Speech to text (Optional)

By default a small model inside this container writes down speech. To use the large
model on the Mac, set up
[speech to text on the Mac](../README.md#speech-to-text-on-the-mac-optional) first.
Then open **Settings > Audio** (admin section) and set under speech to text:

- Engine: `OpenAI`
- URL: `http://host.docker.internal:8178/v1`
- API key: any text, for example `local`. The server has no key.
- Model: `whisper-1`. The server uses its own model whatever the name.

While the Mac's server is off, speech to text fails; nothing else is affected.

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
[Back up](#back-up-and-restore) first, then:

```bash
docker compose pull && docker compose up -d
```

## Back up and restore

Follows the official [backup](https://docs.openwebui.com/tutorials/maintenance/backups)
and [update](https://docs.openwebui.com/getting-started/updating) guides: stop, then copy
the whole data folder. It holds chats, files, settings, keys, and downloaded models.
Run from this directory. Git ignores `backups/`; keep it private.

### Back up

Open WebUI is stopped for a minute or two, and started again even if the copy fails:

```bash
(
set -e
umask 077
B="$PWD/backups/$(date +%F-%H%M)"
mkdir -p "$B"
trap 'docker compose start' EXIT
docker compose stop
docker run --rm --network none --entrypoint tar -v open-webui-data:/data:ro ghcr.io/open-webui/open-webui:latest c -C /data . | gzip -1 > "$B/open-webui-data.tar.gz"
docker compose start
tar tzf "$B/open-webui-data.tar.gz" | grep -qx './webui.db'
docker exec open-webui grep -m1 '"version"' /app/package.json > "$B/version.txt"
if [ -f .env ]; then cp .env "$B/open-webui.env"; fi
cp ../crawl4ai/.env "$B/crawl4ai.env"
ls -l "$B"
if [ -s backups/copy-to ]; then
  C="$(cat backups/copy-to)"; D="$C/OpenWebUI-backup-$(basename "$B")"
  if [ -d "$C" ]; then cp -R "$B" "$D"; diff -r "$B" "$D"; echo "Copied to $D"
  else echo "WARNING: $C not found, so there is no second copy. Is the disk connected?"; fi
fi
)
```

(Optional) To also copy every backup to another disk, write that folder's full path into
`backups/copy-to` once. Git ignores the file. Tell the owner if the `WARNING` appears.

### Restore

First check that a backup is there. Nothing listed means there is none: ask the owner.

```bash
find backups -type f 2>/dev/null | sort
```

**This deletes everything Open WebUI has now**, so an agent must name the backup it
will use and ask the owner first. Use the same or a newer version than `version.txt`.
Replace the folder name in the first line:

```bash
B=backups/2027-01-02-1500
tar tzf "$B/open-webui-data.tar.gz" | grep -qx './webui.db' && (
set -e
if [ -f "$B/open-webui.env" ] && [ ! -f .env ]; then cp "$B/open-webui.env" .env; fi
docker compose up --no-start
docker compose stop
docker run --rm --network none --entrypoint sh -v open-webui-data:/data ghcr.io/open-webui/open-webui:latest -c 'find /data -mindepth 1 -delete'
docker run --rm -i --network none --entrypoint tar -v open-webui-data:/data ghcr.io/open-webui/open-webui:latest xz -C /data < "$B/open-webui-data.tar.gz"
docker compose up -d
)
```

Crawl4AI must have the same token as in `crawl4ai.env`, otherwise page reading fails.

Tested on 2027-01-02 with 0.14.3: a backup was restored into a blank temporary volume.
The chats, files, and the Crawl4AI connection were there, and it read a JavaScript page.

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
