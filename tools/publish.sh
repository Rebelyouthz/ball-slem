#!/bin/bash
# Tests, builds and puts the game on gh-pages. Nothing goes out that has not passed.
#   tools/publish.sh "What is new"            only from main, exactly as it is on GitHub
#   tools/publish.sh --preview "What is new"  from any branch, for trying something out
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
preview=; [ "${1:-}" = --preview ] && { preview=1; shift; }
message=${1:?say what is new}

git fetch -q origin main gh-pages
[ -z "$(git status --porcelain)" ] || { echo 'Commit first: what is published has to be findable.'; exit 1; }
if [ -z "$preview" ] && [ "$(git rev-parse HEAD)" != "$(git rev-parse origin/main)" ]; then
  echo 'This is not main. Use --preview if that is on purpose.'; exit 1
fi
[ -n "${TESTED:-}" ] && [ "$TESTED" = "$(git rev-parse HEAD)" ] || npm test
npm run build

pages=$(mktemp -d)
trap 'git worktree remove --force "$pages" 2>/dev/null || true' EXIT
git worktree add -q --detach "$pages" origin/gh-pages
git -C "$pages" rm -rq assets index.html
cp -r dist/. "$pages"
touch "$pages/.nojekyll"
git -C "$pages" add -A
git -C "$pages" commit -q -m "$message" -m "Built from $(git rev-parse --short HEAD)." ${TRAILER:+-m "$TRAILER"}
git -C "$pages" push -q origin HEAD:gh-pages
git -C "$pages" log --oneline -1
