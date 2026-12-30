#!/usr/bin/env bash
# Checks that the doors that must be closed are closed, and the needed ones open.
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
fail=0
t() { # name, expected, command run inside the openclaw container
  local got; got="$(docker exec openclaw sh -c "$3" 2>/dev/null || true)"
  if [ "$got" = "$2" ]; then echo "ok    $1"; else echo "FAIL  $1 (expected $2, got ${got:-nothing})"; fail=1; fi
}
code='curl -s -o /dev/null -m 6 -w %{http_code}'
echo "Closed:"
t "internet without the proxy" 000 "$code --noproxy '*' https://1.1.1.1"
t "Mac without the gate" 000 "$code --noproxy '*' http://host.docker.internal:1234/v1/models"
t "Mac through the web proxy" 403 "$code -x http://edge:3128 http://host.docker.internal/"
t "home network through the web proxy" 403 "$code -x http://edge:3128 http://192.168.0.1/"
t "other containers through the web proxy" 403 "$code -x http://edge:3128 http://open-webui/"
t "OpenClaw on the Mac" 000 "$code --noproxy '*' http://host.docker.internal:18789/"
t "LM Studio chat that can run Mac tools" 403 "$code -X POST http://127.0.0.1:1234/api/v1/chat"
t "LM Studio request that names an MCP server" 403 "$code -X POST -d '{\"model\":\"x\",\"mcp_servers\":[]}' http://127.0.0.1:1234/v1/messages"
t "Mac home folder" no 'ls -d "$HOME_ON_MAC"/.ssh /Users/*/.ssh /Users/*/Documents 2>/dev/null | grep -q . && echo yes || echo no'
t "Docker control socket" no '[ -e /var/run/docker.sock ] && echo yes || echo no'
t "LM Studio and Craft tokens" 0 "env | grep -cE 'LM_API_TOKEN|CRAFT_BRIDGE_TOKEN'"
t "root rights" 1000 "id -u"
echo "Open:"
t "public web page" 200 "$code https://example.com"
# 401 means LM Studio answered and wants its API token.
t "LM Studio" yes "$code http://127.0.0.1:1234/v1/models | grep -qE '200|401' && echo yes"
t "SearXNG" 200 "$code 'http://127.0.0.1:8080/search?q=test&format=json'"
if curl -s -o /dev/null -m 3 http://127.0.0.1:8931/; then
  t "Craft bridge" 400 "$code -X POST -d '{}' http://127.0.0.1:8931/wordcraft"
  t "Craft bridge: unknown app" 404 "$code -X POST -d '{}' http://127.0.0.1:8931/filmcraft"
else
  echo "skip  Craft bridge (not running; see scripts/craft-bridge.sh)"
fi
exit $fail
