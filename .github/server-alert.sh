#!/usr/bin/env bash
# Opens one issue when the sync server stops answering, or cannot save rooms, and closes it
# when that is over.
# The issue is assigned to the owner, and GitHub emails them about both.
set -euo pipefail

HEALTH_URL="${HEALTH_URL:-https://ws.rajatsavdekar.dev/health}"
TRIES="${TRIES:-4}"
WAIT_SEC="${WAIT_SEC:-20}" # a deploy or restart is over well before the last try
LABEL=server-down

answers() {
  for ((i = 1; i <= TRIES; i++)); do
    if curl -fsS -m 10 "$HEALTH_URL" 2>/dev/null | grep -q '"ok":true'; then return 0; fi
    if ((i < TRIES)); then sleep "$WAIT_SEC"; fi
  done
  return 1
}

# Found before the check: if GitHub itself fails, the run fails and nothing is opened twice.
issue=$(gh issue list --repo "$GITHUB_REPOSITORY" --label "$LABEL" --state open --json number --jq '.[0].number // empty')

if answers; then
  echo "The server is well."
  if [ -n "$issue" ]; then
    gh issue close "$issue" --repo "$GITHUB_REPOSITORY" --comment "The sync server is well again."
  fi
elif [ -n "$issue" ]; then
  echo "Still down, already reported in issue $issue."
else
  gh label create "$LABEL" --repo "$GITHUB_REPOSITORY" --color B60205 --description "Opened and closed by the server alert" --force
  gh issue create --repo "$GITHUB_REPOSITORY" --label "$LABEL" --assignee "$GITHUB_REPOSITORY_OWNER" \
    --title "MockPad's sync server is down or cannot save rooms" \
    --body "It was not healthy $TRIES times in a row. Either it does not answer, and rooms cannot connect, or it answers with \"ok\":false, and rooms work but are not being saved, usually because the disk is full (df -h). This closes by itself when the server is well again."
fi
