# Local AI Containers

Docker-based local AI stack using LM Studio as the inference backend.

Every service uses the newest image of its official project. The gateway uses the
newest maintained Squid and nginx images.

## Services

Every port is different and is open only on this Mac (`127.0.0.1`).

| Service | Address on this Mac | Address for other containers |
| --- | --- | --- |
| [Open WebUI](open-webui/README.md) | `http://localhost:3000` | `http://open-webui:8080` |
| [SearXNG](searxng/README.md) | `http://localhost:8888` | `http://searxng:8080` |
| [Crawl4AI](crawl4ai/README.md) | `http://localhost:11235` | `http://crawl4ai:11235` |
| [OpenClaw](openclaw/README.md) | `http://localhost:18790` | `http://openclaw:18789` |
| [Hermes](hermes/README.md) web page | `http://localhost:9120` | `http://hermes:9120` |
| [FilmCraft](filmcraft/README.md) (optional) | none | `http://filmcraft:8000/sse` |
| Hermes API (off by default) | `http://localhost:8642` | `http://hermes:8642` |

Port `1234` belongs to LM Studio and `8178` to the optional
[speech server](#speech-to-text-on-the-mac-optional), both on the Mac. The [gateway](gateway/README.md) publishes all of
these ports, so it must be running.

Open WebUI, OpenClaw, Hermes, and SearXNG store persistent runtime data in Docker named
volumes. Crawl4AI uses temporary filesystems for caches, jobs, and artifacts;
save any required extraction results in the calling client.

## Architecture

```text
This Mac                     Docker
─────────                    ──────────────────────────────────────────
browser ─────────────────→  gateway-nginx ─→ Open WebUI, SearXNG,
LM Studio :1234,
whisper :8178   ←─────────  gateway-nginx ←─ Crawl4AI, OpenClaw, Hermes
                                                  │ (local-ai-network,
public websites ←─────────  gateway-squid ←───────┘  no way out)
```

## Requirements

- macOS
- Docker Desktop
- LM Studio
- Tailscale (optional)

## Initial Setup

Start the gateway first. It also creates the shared network:

```bash
cd gateway
docker compose up -d
```

Start SearXNG:

```bash
cd ../searxng
test -f .env || (umask 077; echo "SEARXNG_SECRET=$(openssl rand -hex 32)" > .env)
docker compose up -d
```

Start Crawl4AI:

```bash
cd ../crawl4ai
test -f .env || (umask 077; printf 'CRAWL4AI_API_TOKEN=%s\n' "$(openssl rand -hex 32)" > .env)
chmod 600 .env
docker compose config --quiet
docker compose up -d --wait --wait-timeout 120
```

Crawl4AI needs a non-empty API token. See the [Crawl4AI guide](crawl4ai/README.md)
for request examples, authentication, temporary data, and troubleshooting.

Start Open WebUI:

```bash
cd ../open-webui
docker compose up -d
```

Start OpenClaw. It opens blank:

```bash
cd ../openclaw
test -f .env || (umask 077; echo "OPENCLAW_GATEWAY_TOKEN=$(openssl rand -hex 32)" > .env)
docker compose up -d
```

Then follow the [OpenClaw guide](openclaw/README.md#set-up) from "Set up" to "Open
the web page".

Start and set up Hermes with the [Hermes guide](hermes/README.md#set-up).

### Choices to ask about first

Parts marked **(Optional)** in the guides depend on the owner's taste. Before
setting anything up, an agent must ask the owner about each row, all in one go, and
must not pick for them. "Current" is what this Mac uses; offer it as the default.

| Question | Options | Current |
| --- | --- | --- |
| Which services? | Open WebUI, OpenClaw, Hermes, SearXNG, Crawl4AI | all |
| Which LM Studio model? | any model LM Studio has | `qwen/qwen4-35b-a3b` |
| Speech to text? | [whisper.cpp on the Mac](#speech-to-text-on-the-mac-optional), or no | whisper.cpp with `large-v3` |
| [OpenClaw memory search](openclaw/README.md#memory-search-optional)? | an LM Studio embedding model, or skip | `text-embedding-nomic-embed-text-v2-moe` |
| Open from a phone? | Tailscale, chosen per service, or only this Mac | Tailscale for all but Crawl4AI |
| Share one Mac folder with the agents? | [`~/AgentWork`](#shared-folder), another folder, or none | `~/AgentWork` |
| Should the agents edit video? | [FilmCraft](filmcraft/README.md) (needs the shared folder), or no | FilmCraft for both |
| Page reading in Open WebUI? | [Crawl4AI](open-webui/README.md#page-reading-with-crawl4ai-optional), or only the built-in reader | Crawl4AI |
| How to sign in to Hermes? | password, or Nous Portal (recommended by Hermes) | password |

Default, not a question: OpenClaw and Hermes search with this repository's SearXNG
and read pages with its Crawl4AI. An agent sets both up for each agent, and uses
something else only if the owner asks for it.

Not a choice: the gateway, the trusted proxy address, `127.0.0.1` ports, and no Mac
folder other than the one shared folder. They are the sandbox.

### Order for an agent

First look for backups:

```bash
find openclaw/backups hermes/backups -type f 2>/dev/null | sort
```

If there are any, tell the owner which ones and ask whether to
[restore them](#back-up-and-restore-the-agents) or start from zero. For a start from
zero, ask the questions above, then follow this order and skip what the owner did
not choose:

1. Gateway, SearXNG, Crawl4AI, Open WebUI, OpenClaw, as above. The `.env` files
   must exist before the next steps.
2. The owner runs OpenClaw's setup, because it asks questions and needs the LM
   Studio API key.
3. The parts in [Connect search, page reading, and the proxy](openclaw/README.md#connect-search-page-reading-and-the-proxy),
   including the restart at its end.
4. The parts in the [Hermes guide](hermes/README.md#set-up). The owner types the LM
   Studio key and a new password, then restart.
5. The Tailscale entries in [Remote Access](#remote-access-with-tailscale).
6. The owner opens OpenClaw on each device and approves the pairing request.
7. (Optional) The [shared folder](#shared-folder), then [FilmCraft](filmcraft/README.md).

An agent must not type, print, or commit the owner's keys and passwords. Errors met
during the first installation, with their fixes, are listed in the "Problems and
fixes" tables of the two guides.

### Shared by the agents

| | OpenClaw | Hermes |
| --- | --- | --- |
| Model | LM Studio | LM Studio |
| Web search | SearXNG | SearXNG |
| Page reading | Crawl4AI over MCP, `md` only | Crawl4AI over MCP, `md` only |
| Built-in page reader | turned off | no provider, outside services turned off |
| Trusted proxy | `172.19.0.2` (gateway nginx) | `172.19.0.2` (gateway nginx) |

Settings, chats, and memory are separate. Only `md` is allowed, because the other
Crawl4AI tools can also run code in pages. Crawl4AI's key itself allows all of them.

To remove the Hermes container and all persistent Hermes data, see
[Reset Hermes](hermes/README.md#reset-hermes).

## LM Studio

Run the LM Studio API server on port `1234`.

Docker containers connect using:

```text
http://host.docker.internal:1234/v1
```

## Speech to text on the Mac (Optional)

LM Studio cannot transcribe audio files, so
[whisper.cpp](https://github.com/ggml-org/whisper.cpp) does it, on the Mac's GPU. The
agents reach it like LM Studio, through the [gateway](gateway/README.md), at
`http://host.docker.internal:8178/v1/audio/transcriptions`. An agent must ask the owner
before installing it or downloading the model (3.1 GB, needs about 4 GB of memory while
it runs).

```bash
brew install whisper-cpp
mkdir -p ~/.local/share/whisper
curl -fL -o ~/.local/share/whisper/ggml-large-v3.bin \
  https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3.bin
echo "ad82bf6a9043ceed055076d0fd39f5f186ff8062  $HOME/.local/share/whisper/ggml-large-v3.bin" | shasum -c
```

This starts it now and at every login:

```bash
python3 - <<'PY'
import os, plistlib
h = os.path.expanduser('~')
plistlib.dump({
    'Label': 'local.whisper-server',
    'ProgramArguments': ['/opt/homebrew/bin/whisper-server', '--host', '127.0.0.1', '--port', '8178',
                         '--inference-path', '/v1/audio/transcriptions', '--language', 'ko', '--beam-size', '5',
                         '--threads', '8', '--model', h + '/.local/share/whisper/ggml-large-v3.bin'],
    'RunAtLoad': True, 'KeepAlive': {'SuccessfulExit': False}, 'ThrottleInterval': 30,
    'ProcessType': 'Interactive', 'StandardOutPath': '/dev/null',
    'StandardErrorPath': h + '/Library/Logs/whisper-server.log',
}, open(h + '/Library/LaunchAgents/local.whisper-server.plist', 'wb'))
PY
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/local.whisper-server.plist
```

Check it with a 16 kHz WAV file:

```bash
curl http://127.0.0.1:8178/v1/audio/transcriptions -F file=@test.wav -F language=ko -F response_format=verbose_json
```

It has no key, so it listens only on the Mac itself; do not open it with Tailscale. Every
container on `local-ai-network` can use it. To stop it for good, run
`launchctl bootout gui/$(id -u)/local.whisper-server` and delete the `.plist` file.

Tested on 2026-12-31 with synthetic Korean voices: 20 seconds of speech took about 2
seconds in one request. A clear voice came out right except for how numbers are written;
a less clear one had wrong words. Sending a list of names and terms as `prompt` helped.

## LM Studio Token Usage Monitoring

You can monitor the actual token usage of local LLM inference running through LM Studio in real time.

The following command reads LM Studio model output logs and displays both per-request and cumulative token usage.

```bash
lms log stream --source model --filter output --json --stats |
awk '
{
    line=$0

    if (match(line, /"promptTokensCount":[0-9]+/)) {
        s=substr(line,RSTART,RLENGTH)
        sub(/.*:/,"",s)
        input=s+0
    } else next

    if (match(line, /"predictedTokensCount":[0-9]+/)) {
        s=substr(line,RSTART,RLENGTH)
        sub(/.*:/,"",s)
        output=s+0
    } else output=0

    if (match(line, /"totalTokensCount":[0-9]+/)) {
        s=substr(line,RSTART,RLENGTH)
        sub(/.*:/,"",s)
        total=s+0
    } else total=input+output

    requests++
    total_input+=input
    total_output+=output
    total_all+=total

    printf "\nRequest #%d\n", requests
    printf "  Input : %'\''d\n", input
    printf "  Output: %'\''d\n", output
    printf "  Total : %'\''d\n", total

    printf "\nCumulative\n"
    printf "  Input : %'\''d\n", total_input
    printf "  Output: %'\''d\n", total_output
    printf "  TOTAL : %'\''d\n", total_all
    fflush()
}'
```

Example output:

```text
Request #1
  Input : 96,117
  Output: 996
  Total : 97,113

Cumulative
  Input : 96,117
  Output: 996
  TOTAL : 97,113
```

- **Input**: Total number of tokens processed as input for the request.
- **Output**: Total number of tokens generated by the model. For reasoning models, this includes reasoning/thinking tokens.
- **Total**: Input + Output.
- **Cumulative**: Total usage accumulated since the monitor was started.

Because the monitoring is performed directly from LM Studio's model logs, it captures inference regardless of which client generated the request, such as Hermes Agent, OpenCode, or Open WebUI.

> Cumulative values are kept only for the lifetime of the command and reset when the monitor is restarted.

## SearXNG

Open WebUI:

```text
http://searxng:8080/search?q=<query>
```

Hermes:

```text
http://searxng:8080
```

SearXNG 2026.12.4 requires `general.contact_url`; without it the Wikipedia,
Wikidata, and OpenStreetMap engines are not registered. See
[SearXNG contact URL](searxng/README.md#contact-url).

## Crawl4AI and Search → Fetch

Crawl4AI runs the official `unclecode/crawl4ai:latest` ARM64-compatible image.
Plain Markdown extraction does not require an LLM API key.

| Client | Search | Fetch |
| --- | --- | --- |
| macOS host | `http://localhost:8888` | `http://localhost:11235` |
| Shared-network container | `http://searxng:8080` | `http://crawl4ai:11235` |

The caller searches SearXNG, selects up to three distinct HTTP(S) URLs, sends
those URLs to Crawl4AI's `/crawl` endpoint with a Bearer token, and passes
successful Markdown and source URLs to the model. `GET /health` is public;
other API endpoints require the token stored in `crawl4ai/.env`.

As of 2026-10-09, token authentication, real page extraction, shared-network
connectivity, and SearXNG → Crawl4AI extraction were verified. A request using
SearXNG's GitHub engine returned 30 results; fetching the official Crawl4AI
repository produced 47,119 Markdown characters. The default search engines
were rate-limited or CAPTCHA-blocked during verification, so that successful
test used `engines=github` per request without changing the default settings.

Adding the service does not connect it by itself. Each guide has the steps:
[Open WebUI](open-webui/README.md#page-reading-with-crawl4ai-optional),
[OpenClaw](openclaw/README.md#page-reading-with-crawl4ai), and
[Hermes](hermes/README.md#page-reading-with-crawl4ai). General web
searches still need a responsive general-purpose SearXNG engine. Crawl4AI
has a 3 GiB memory limit and 1 GiB private shared memory.

See [Crawl4AI usage and verification](crawl4ai/README.md).

## Update

`latest` does not update by itself. Run this inside a service directory:

```bash
docker compose pull && docker compose up -d
```

After an update, check `docker logs <container>` for engines or services that
failed to start or register.

Open WebUI migrates its database to a new schema on startup, so going back to
an older image may not work. [Back up](open-webui/README.md#back-up-and-restore) the
`open-webui-data` volume first. On 2026-12-30, Open WebUI went from 0.14.2 to
0.14.3 and kept all conversations and files.

## Shared folder

(Optional) One Mac folder, `~/AgentWork`, that OpenClaw, Hermes, and FilmCraft see as
`/shared`. It is off until turned on for each agent:

```bash
mkdir -p ~/AgentWork
for a in openclaw hermes; do
  grep -qs '^COMPOSE_FILE=' $a/.env || (umask 077; echo 'COMPOSE_FILE=compose.yaml:compose.shared.yaml' >> $a/.env)
  (cd $a && docker compose up -d)
done
```

For another folder, also put `SHARED_DIR=/full/path` in the `.env` of `openclaw`,
`hermes`, and `filmcraft`. Never use the home folder, `Documents`, or this repository.

Only these three containers get it. SearXNG, Crawl4AI, Open WebUI, and the gateway do
not need files from the Mac, and each extra container is one more way in. Open WebUI
would not read a mounted folder anyway; use
[its upload and folder sync](open-webui/README.md#use-files-from-the-shared-folder).

The rest of the Mac stays out of reach, but the folder itself is a door:

- **Agents can read, change, and delete everything in it, and can send it to the
  internet.** Put in copies, never originals, keys, or private documents.
- **Do not run programs or scripts from it.** macOS does not warn, because files made
  by a container carry no download mark.
- **Watch for links.** A container can leave a link that points to a Mac file. The
  container cannot open it, but a program on the Mac would.
- A file from one agent can carry hidden instructions to the other.
- It is not part of the agents' backups.

To turn it off, remove the `COMPOSE_FILE` line and run `docker compose up -d` again.

## Back up and restore the agents

Each agent's backup is one file with its settings, keys, memory, rules, and chats,
kept in its own folder:

| Agent | Backup folder | Steps |
| --- | --- | --- |
| OpenClaw | `openclaw/backups/<date>-<time>/` | [Back up and restore](openclaw/README.md#back-up-and-restore) |
| Hermes | `hermes/backups/<date>-<time>/` | [Back up and restore](hermes/README.md#back-up-and-restore) |

To rebuild from backups:

1. Check that the backup files are there. If not, stop and ask the owner for them.
2. Start LM Studio and the [gateway](gateway/README.md).
3. Put the old Crawl4AI token back **before** starting Crawl4AI, because both agents
   hold it. This keeps a token that is already there:

   ```bash
   test -f crawl4ai/.env || cp "$(find openclaw/backups hermes/backups -name crawl4ai.env 2>/dev/null | sort | tail -1)" crawl4ai/.env
   ```

4. Start SearXNG and Crawl4AI as in [Initial Setup](#initial-setup).
   If the backup has a `filmcraft.env`, also run `mkdir -p ~/AgentWork`, copy that file
   to `filmcraft/.env`, and start [FilmCraft](filmcraft/README.md#start).
5. Restore OpenClaw and Hermes. Skip their setup steps and onboarding. If the
   [shared folder](#shared-folder) was in use, turn it on again.
6. (Optional) Set up [speech to text](#speech-to-text-on-the-mac-optional) and [Tailscale](#remote-access-with-tailscale) again.

If Crawl4AI already had another token, page reading fails with `401`. Then set the
new token in both agents, see "Page reading with Crawl4AI" in their guides.

- **Backups hold keys and chats.** Git ignores the `backups/` folders. Never add them
  with `git add -f`; this repository is public.
- A fresh clone has no backups. Copy both `backups/` folders over from the old Mac.
- `git clean -fdx` or deleting the repository deletes them too. Keep a second,
  private copy on another disk.
- Not included: LM Studio models and its API key setting, Tailscale,
  [speech to text](#speech-to-text-on-the-mac-optional), and
  [Open WebUI](open-webui/README.md#back-up-and-restore), which has its own backup.
- A restore goes back to the time of the backup. Use the same or a newer version.
- Do not run the old and the restored copy side by side for normal use.

Tested on 2026-12-31: both backups were restored into blank temporary containers.
Settings, memory, and chats matched, and both agents answered, read a page, and
recalled a stored fact.

## Network

Check connected containers:

```bash
docker network inspect local-ai-network
```

Expected containers:

```text
gateway-squid
gateway-nginx
open-webui
searxng
crawl4ai
openclaw
hermes
```

## Remote Access with Tailscale

Services remain bound to `127.0.0.1`. These are published to the tailnet as of
2026-12-31:

| Service | Tailnet HTTPS port | Port on this Mac |
| --- | --- | --- |
| Open WebUI | `10000` | `3000` |
| SearXNG | `8443` | `8888` |
| OpenClaw | `18790` | `18790` |
| Hermes | `9120` | `9120` |

Crawl4AI is not published. The old entries `9119`, `5901`, and `15000` were turned off.

Publish all four at once:

```bash
TS=/Applications/Tailscale.app/Contents/MacOS/Tailscale
"$TS" serve --bg --https=10000 localhost:3000
"$TS" serve --bg --https=8443 localhost:8888
"$TS" serve --bg --https=18790 localhost:18790
"$TS" serve --bg --https=9120 localhost:9120
```

OpenClaw and Hermes also need the proxy settings in their guides. Without them
OpenClaw answers `403`, and Hermes `502` until it has a password.

The Open WebUI address must also be in `open-webui/.env`; see the
[Open WebUI guide](open-webui/README.md#remote-access-with-tailscale).

Open WebUI:

```bash
/Applications/Tailscale.app/Contents/MacOS/Tailscale serve --bg --https=10000 localhost:3000
```

Open from another tailnet device at `https://<mac-magicdns-name>:10000/`.

SearXNG web UI:

```bash
/Applications/Tailscale.app/Contents/MacOS/Tailscale serve --bg --https=8443 localhost:8888
```

Check:

```bash
/Applications/Tailscale.app/Contents/MacOS/Tailscale serve status
```

Turn off an entry that is no longer used, for example `8443`:

```bash
/Applications/Tailscale.app/Contents/MacOS/Tailscale serve --https=8443 off
```

Use the displayed MagicDNS name and `https://` address from another tailnet
device. Tailscale Serve is private to the tailnet and follows its access
controls. Do not use Tailscale Funnel for these services.

## Security

OpenClaw and Hermes can run commands, so the containers act as their sandbox.

| Limit | Open WebUI | SearXNG | Crawl4AI | OpenClaw | Hermes |
| --- | --- | --- | --- | --- | --- |
| Mac folders | none | its settings, read-only | none | none | none |
| Root rights | dropped | dropped | dropped | dropped | six kept for startup |
| Program files | writable | read-only | read-only | read-only | writable |
| Memory | 3 GiB | 1 GiB | 3 GiB | 3 GiB | 4 GiB |

The containers have no direct way out. The [gateway](gateway/README.md) passes
public websites and LM Studio, and refuses the rest of the Mac, the home network,
and the tailnet. It does not stop an agent from sending what it knows to a public
website, and the containers can reach each other, so give every service a password
or key.
Never share the home folder or the Docker socket with a container, and do not
connect the Mac to OpenClaw as a node.

The gateway binds all host ports to `127.0.0.1`. Do not change them to a public
interface just to enable remote access; use Tailscale Serve and restrict
tailnet access instead.

Do not commit API keys, tokens, credentials, runtime data, or Docker volume
exports. The real `.env` files are ignored; only the empty `.env.example`
files belong in Git. Public configuration files describe how to generate
credentials rather than storing their values.
