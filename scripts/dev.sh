#!/usr/bin/env bash
# Ejecuta un comando de desarrollo en un contenedor con Node 22 + Chromium (el host no necesita Node).
# Uso: scripts/dev.sh <carpeta> <comando...>     Ej.: scripts/dev.sh backend npm test
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"; img=rol-dev:node22-pw1.66
docker image inspect "$img" >/dev/null 2>&1 || docker build -t "$img" "$root/frontend/e2e"
dir="${1:?carpeta}"; shift
exec docker run --rm --init --ipc=host -u "$(id -u):$(id -g)" -e HOME=/tmp -e CI=1 -e NG_CLI_ANALYTICS=false \
  -v "$root":/repo -w "/repo/$dir" ${DEV_ARGS:-} "$img" "$@"
