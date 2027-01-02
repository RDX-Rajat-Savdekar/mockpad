#!/usr/bin/env bash
# Puts the fetched commit live on the server, and goes back to the one before it if the new
# one cannot be installed or does not stay up. Runs on the server, see workflows/deploy.yml.
set -euo pipefail

target=$(git rev-parse FETCH_HEAD)
before=$(git rev-parse HEAD)
cd server
rm -rf node_modules.before node_modules.copy # from a deploy that was interrupted

# The running server keeps what it has loaded, but it can only start again with the packages
# in place. So they are left alone when nothing about them changed, and kept until the new
# ones are known to work.
install_packages() {
  if npm ls >/dev/null 2>&1 && git diff --quiet "$before" "$target" -- package.json package-lock.json; then return; fi
  if [ -d node_modules ]; then
    # Only a complete copy gets the name that go_back looks for.
    cp -a node_modules node_modules.copy && mv node_modules.copy node_modules.before || return 1
  fi
  npm ci --prefer-offline
}

start() {
  # Use ecosystem so memory restart + heap limits stick across deploys
  pm2 delete mockpad || true
  pm2 start ecosystem.config.cjs
  pm2 save
  node check-health.js
}

go_back() {
  echo "The new version does not work. Going back to $before."
  git reset --keep "$before"
  if [ -d node_modules.before ]; then
    rm -rf node_modules
    mv node_modules.before node_modules
  fi
  rm -rf node_modules.copy
}

# Not a pull: this also works after commits on main were rewritten. --keep stops
# instead of overwriting a file that was edited on the server.
git reset --keep "$target"
if ! install_packages; then
  go_back # the old server never stopped
  exit 1
fi
if ! start; then
  go_back
  start
  exit 1 # the deploy still failed, and should look like it
fi
rm -rf node_modules.before
free -m
