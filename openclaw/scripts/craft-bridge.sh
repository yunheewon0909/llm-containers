#!/usr/bin/env bash
# Lets the container use the Craft apps. Runs in the foreground on the Mac;
# press Ctrl+C to stop, and the container loses access at once.
cd "$(dirname "${BASH_SOURCE[0]}")/.." && exec node craft-bridge/bridge.mjs
