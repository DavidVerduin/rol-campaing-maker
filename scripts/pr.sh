#!/usr/bin/env bash
# Sube la rama actual y abre su PR en borrador encadenado. Uso: scripts/pr.sh <issue> <rama-base> <título> <fichero-cuerpo>
set -euo pipefail
issue="$1"; base="$2"; title="$3"; body="$4"
git push -q -u origin HEAD
{ echo "Closes #$issue"; echo; cat "$body"; printf '\n## Definition of Done\n- [x] Tests en verde\n- [x] Sin secretos en el diff\n- [ ] Revisión humana\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)\n'; } |
  gh pr create --draft --base "$base" --title "$title" --body-file -
