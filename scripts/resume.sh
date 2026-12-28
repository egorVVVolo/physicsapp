#!/bin/sh
# Read local state only. The tracking branch can be stale.
set -eu
cd "$(dirname "$0")/.."
brief() {
  awk 'NR <= 12 {print} END {if (NR > 12) print "... " NR-12 " more entries"}'
}
cat CURRENT.md
printf '\nLocal Git status\n'
git status -sb | brief
git log -1 --oneline
base=$(awk '/^Verified code: / {print $3; exit}' CURRENT.md)
if [ -z "$base" ] || ! git rev-parse --verify --quiet --end-of-options "$base^{commit}" >/dev/null ||
   ! git merge-base --is-ancestor "$base" HEAD; then
  echo "Missing or divergent baseline. Check branch history before relying on the handoff." >&2
  exit 1
fi
printf '\nChanged since %s (committed)\n' "$base"
git diff --name-status "$base" HEAD | brief
