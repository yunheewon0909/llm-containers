# FilmCraft (Optional)

Lets OpenClaw and Hermes edit and export video with
[FilmCraft](https://github.com/storytold/filmcraft), without a window. An agent
must ask the owner before adding this, see
[Choices to ask about first](../README.md#choices-to-ask-about-first).

FilmCraft on the Mac cannot be limited to a folder yet, so it runs in a container
that sees only the [shared folder](../README.md#shared-folder). There is no ready-made
image: the [Dockerfile](Dockerfile) puts FilmCraft's newest official Linux program,
checked against GitHub's checksum, into the official
[Supergateway](https://github.com/supercorp-ai/supergateway) image, which gives it a
network address and requires a key.

## Start

The [gateway](../gateway/README.md) must be running. Run from this directory:

```bash
mkdir -p ~/AgentWork
test -f .env || (umask 077; echo "FILMCRAFT_API_KEY=$(openssl rand -hex 32)" > .env)
docker compose up -d --build --wait
```

Then turn on the [shared folder](../README.md#shared-folder) for each agent.

## Connect OpenClaw

Run from `../openclaw`:

```bash
oc() { docker compose exec -T openclaw node dist/index.js "$@"; }
sed -n '/^FILMCRAFT_API_KEY=/p' ../filmcraft/.env | docker compose exec -T openclaw \
  sh -c 'umask 077; cat >> ~/.openclaw/.env'
oc mcp add filmcraft --url http://filmcraft:8000/sse --transport sse \
  --header 'Authorization=Bearer ${FILMCRAFT_API_KEY}' \
  --include command_list,command_run,command_batch,doc_inspect,media_import,render_frame \
  --timeout 600 --no-probe
docker compose exec -T openclaw sh -c 'cat >> ~/.openclaw/workspace/AGENTS.md' < ../filmcraft/agent-rules.md
docker compose restart
```

## Connect Hermes

Run from `../hermes`:

```bash
hc() { docker compose exec -T hermes hermes config set "$1" "$2"; }
hc FILMCRAFT_API_KEY "$(sed -n 's/^FILMCRAFT_API_KEY=//p' ../filmcraft/.env)"
hc mcp_servers.filmcraft.url http://filmcraft:8000/sse
hc mcp_servers.filmcraft.transport sse
hc mcp_servers.filmcraft.headers.Authorization 'Bearer ${FILMCRAFT_API_KEY}'
hc mcp_servers.filmcraft.timeout 600
hc mcp_servers.filmcraft.tools.include '["command_list","command_run","command_batch","doc_inspect","media_import","render_frame"]'
hc mcp_servers.filmcraft.tools.resources false
hc mcp_servers.filmcraft.tools.prompts false
docker compose exec -T -u hermes hermes sh -c 'cat >> /opt/data/SOUL.md' < ../filmcraft/agent-rules.md
docker compose restart
docker compose exec hermes hermes mcp test filmcraft
```

[agent-rules.md](agent-rules.md) tells the agents the tested command order and the
shared folder's rules.

Only six of FilmCraft's 17 tools are allowed. `command_run` reaches every editing
command, `command_batch` runs several in one call, and a short list keeps small models from missing their other tools.

## Limits

- No Mac GPU. In a small test, exports ran at about 83% of the Mac's speed.
- No HEVC export. H.264 and ProRes work.
- Mac fonts are missing. Korean text works with FilmCraft's own fonts.
- No window. Open the saved `.fcproj` or video on the Mac to look at it. Media paths
  in a project start with `/shared`, so FilmCraft on the Mac may ask to relink them.
- Each connection has its own FilmCraft. When an agent or this container restarts, work
  that is not saved as `.fcproj` is lost.
- One agent may use one FilmCraft for several chats. Do not edit two videos with the
  same agent at the same time.

## Problems and fixes

| What you see | Cause | Fix |
| --- | --- | --- |
| `bind source path does not exist` | The shared folder is missing | `mkdir -p ~/AgentWork` |
| `401` | Missing or old key | Set `FILMCRAFT_API_KEY` in the agent again, then restart the agent. |
| `403` from Squid | The gate does not know FilmCraft | Restart `gateway-squid` after changing `../gateway/squid.conf`. |
| Import succeeds, but the project stays empty | Streamable HTTP starts a new FilmCraft for every call | Use the `/sse` address and `sse` transport, as above. |
| `Connection closed`, or the agent says FilmCraft is paused | It ran out of memory and lost the open project | Keep the two `MALLOC_` lines in `compose.yaml`, run `docker compose up -d`, and ask the agent to build the project again. |
| `unknown mcp option --headless` | Older FilmCraft | Use `filmcraft-cli mcp` without it, as in `compose.yaml`. |

Tested on 2026-12-31: OpenClaw and Hermes each took a video from the shared folder,
added a Korean title, saved the project, and exported three seconds as H.264. That
took OpenClaw 86 seconds and Hermes 160 seconds.

## Update

Builds again with the newest FilmCraft and Supergateway:

```bash
docker compose build --pull --no-cache && docker compose up -d --wait
```

## Remove

```bash
docker compose down
```

Then remove the `filmcraft` MCP server and the "Shared folder and FilmCraft" rules from
each agent.

## Sandbox

FilmCraft sees no Mac files except the shared folder, has no root rights, and opens no
port on the Mac. It has no direct way to the internet; only the gateway's proxy, which
it is not set to use. It has 6 GiB of memory.
