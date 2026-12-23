#!/usr/bin/env bash
# Todo lo que exige el CI, en local. Falla si falla algo. Uso: scripts/check.sh [filtro e2e]
set -euo pipefail
cd "$(dirname "$0")/.."
run() { local out; if ! out=$("$@" 2>&1); then echo "$out" | tail -60; echo "FALLA: $*"; exit 1; fi; echo "$out" | grep -E '^# pass|passed|complete|WARNING' || true; }
run scripts/dev.sh backend npm run lint
run scripts/dev.sh backend npm test
run scripts/dev.sh frontend npm run build
run scripts/dev.sh frontend npm run e2e -- "$@"
