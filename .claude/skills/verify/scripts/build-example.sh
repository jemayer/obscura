#!/usr/bin/env bash
# Builds the example site from the current working tree, uncommitted changes
# included, in a new scratch folder. The checkout's own site/ and dist/ are
# neither read nor written. CI runs this too (.github/workflows/ci.yml).
#
# Usage: build-example.sh [theme…]   (default: every built-in theme)
set -euo pipefail

repo=$(git rev-parse --show-toplevel)
tmp=${TMPDIR:-/tmp}
work=$(mktemp -d "${tmp%/}/obscura-verify.XXXXXX")
cd "$repo"

# Tracked and new files, without ignored ones, deleted ones and site/.
git ls-files -z --cached --others --exclude-standard -- . ':!:site' |
  while IFS= read -r -d '' file; do
    if [ -e "$file" ]; then printf '%s\0' "$file"; fi
  done |
  tar -cf - --null -T - | tar -xf - -C "$work"
ln -s "$repo/node_modules" "$work/node_modules"

if [ $# -eq 0 ]; then
  for manifest in themes/*/manifest.yaml; do
    set -- "$@" "$(basename "$(dirname "$manifest")")"
  done
fi

cd "$work"
echo "Scratch folder: $work"
if ! npm run --silent init >init.log 2>&1; then
  cat init.log
  exit 1
fi

failed=0
for theme in "$@"; do
  echo "== $theme"
  sed "s/^theme:.*/theme: $theme/" site/config/site.yaml >site.yaml.new
  mv site.yaml.new site/config/site.yaml
  if node dist-build/cli.js; then
    rm -rf "dist-$theme"
    cp -R dist "dist-$theme"
  else
    failed=1
  fi
done
exit "$failed"
