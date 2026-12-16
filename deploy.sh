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

# Deploy only the static files from the verified commit.
site=$(mktemp -d)
trap 'rm -f "$site/index.html" "$site/history.html" "$site/records.js"; rmdir "$site"' EXIT
for file in index.html history.html records.js; do
  git show "$sha:$file" > "$site/$file"
done
if [ "$1" = production ]; then set -- --prod; else set --; fi
vercel deploy "$site" --project "${VERCEL_PROJECT:-lucky-number-studio-cn}" --meta "publicCommit=$sha" "$@"
