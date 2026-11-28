#!/bin/sh
# CI only: write the private deny list from the DENY_TERMS secret to the runner's temporary
# directory, and point make at it (DENYLIST). Without the secret, the check fails instead
# of passing.
set -eu

if [ -z "${DENY_TERMS:-}" ]; then
  echo "::error::The DENY_TERMS secret is missing; add the deny list as a repository secret"
  exit 1
fi
list="$RUNNER_TEMP/deny-terms.txt"
printf '%s\n' "$DENY_TERMS" > "$list"

# Have the runner hide each term, should any tool ever print one.
grep -v -e '^[[:space:]]*#' -e '^[[:space:]]*$' "$list" | while read -r term; do
  echo "::add-mask::$term"
done
echo "DENYLIST=$list" >> "$GITHUB_ENV"
