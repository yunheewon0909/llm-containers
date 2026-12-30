set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
VOLUME=openclaw-data
IMAGE="$(sed -n 's/^x-image: &image //p' compose.yaml)"
die() { echo "error: $*" >&2; exit 1; }
# Runs a shell in a throwaway container that can reach the data volume but no network.
in_volume() { docker run --rm -i --network none --user 1000:1000 --cap-drop ALL -v "$VOLUME:/data" --entrypoint sh "$@"; }
