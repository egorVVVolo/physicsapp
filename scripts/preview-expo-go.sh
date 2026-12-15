#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
PHYSICSAPP_EXPO_PREVIEW_BUILD=$(git rev-parse --short=7 HEAD)
export PHYSICSAPP_EXPO_PREVIEW_BUILD
exec node node_modules/expo/bin/cli start --go --lan "$@"
