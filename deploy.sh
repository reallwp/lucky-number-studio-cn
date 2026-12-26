#!/bin/sh
set -eu
cd "$(dirname "$0")"
case "${1:-}" in
  sync|preview|production) ;;
  *) echo "Usage: ./deploy.sh sync|preview|production" >&2; exit 2 ;;
esac
if [ "$(git branch --show-current)" != main ] || [ -n "$(git status --porcelain)" ]; then
  echo "请先在 main 分支提交准备公开的修改，保持工作区干净。" >&2
  exit 1
fi
node tests/randomness.cjs
node tests/draws.cjs
node tests/schedule.cjs
node tests/bulletins.cjs
node tests/forecast.cjs
python3 scripts/odds.py
sha=$(git rev-parse HEAD)
remote=$(git remote get-url --push origin)
case "$remote" in
  https://github.com/*|git@github.com:*) ;;
  *) echo "origin 必须指向 GitHub 仓库。" >&2; exit 1 ;;
esac
repo=${remote#https://github.com/}
repo=${repo#git@github.com:}
repo=${repo%.git}
if [ "$(gh api "repos/$repo" --jq .visibility)" != public ]; then
  echo "无法确认目标为公开仓库，停止发布。" >&2
  exit 1
fi
git push origin "$sha:refs/heads/main"
if [ "$(git ls-remote "$remote" refs/heads/main | cut -f1)" != "$sha" ]; then
  echo "远端提交与本地不一致，停止发布。" >&2
  exit 1
fi
echo "https://github.com/$repo/commit/$sha"
[ "$1" != sync ] || exit 0

# Only publish the site and its draw synchronization functions.
site=$(mktemp -d)
trap 'rm -f "$site/index.html" "$site/vercel.json" "$site/api/draws.js" "$site/api/schedule.js" "$site/api/minute.js" "$site/package.json" "$site/package-lock.json" "$site/lib/bulletins.js"; rmdir "$site/api" "$site/lib" "$site"' EXIT
git archive "$sha" index.html api/draws.js api/schedule.js api/minute.js lib/bulletins.js vercel.json package.json package-lock.json | tar -x -C "$site"
if [ "$1" = production ]; then set -- --prod; else set --; fi
vercel deploy "$site" --project "${VERCEL_PROJECT:-lucky-number-studio-cn}" --meta "publicCommit=$sha" "$@"
