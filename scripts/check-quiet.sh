#!/bin/sh
# Keep full diagnostics even when TypeScript fails before the test runner.
set -eu
cd "$(dirname "$0")/.."
logs=$(mktemp -d "${TMPDIR:-/tmp}/physics-check.XXXXXXXX")
echo "Logs: $logs"
status=0
run_check() {
  file="$logs/$1.log"
  shift
  if "$@" >"$file" 2>&1; then
    echo "PASS $*"
    grep -E '(pass|fail|skipped) [0-9]+$' "$file" | tail -3
  else
    status=1
    echo "FAIL $*"
    # The Node runner puts failed assertions after thousands of successful cases.
    awk '/^✖ failing tests:|^not ok |error TS[0-9]+:/ {show=1}
         show {print; if (++count == 16) exit}' "$file" >"$file.errors"
    if [ -s "$file.errors" ]; then
      head -c 1600 "$file.errors"
    else
      tail -c 1600 "$file"
    fi
    printf '\nSee %s\n' "$file"
  fi
}
if [ "$#" -gt 0 ]; then
  run_check focused node --test "$@"
  exit "$status"
fi
run_check app npm run check
run_check scenes node --test prototypes/wph11/scene.test.mjs
exit "$status"
