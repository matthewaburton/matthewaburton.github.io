#!/usr/bin/env bash
# Fetch GoatCounter's count.js into public/goatcounter/ from one pinned release.
#
# The script comes from the goatcounter repository at one pinned commit, byte for byte, and
# is checked against its SHA-256 before it replaces the committed copy. Its first lines
# release it under the ISC license, whose terms public/goatcounter/ISC.txt holds beside it.
# The copy is committed: building the site never needs this script or the network.
#
# To update, change the commit and the hash together, and the release named in ISC.txt; then
# read the new script before committing it, since every page runs it.
#
# Usage: make counter

set -euo pipefail

UPSTREAM_COMMIT=7e91d8a9bdbb0dd48496e498c5680f8f3477a1b4 # release v2.7.0
SHA256=030ad75a7c80a04107a9b91f79e4b1572da0a583a80a9b67e111b310da11cbe9
URL="https://raw.githubusercontent.com/arp242/goatcounter/$UPSTREAM_COMMIT/public/count.js"
OUT=public/goatcounter/count.js

sha256() {
  if command -v sha256sum >/dev/null; then sha256sum "$1" | cut -d' ' -f1
  else shasum -a 256 "$1" | cut -d' ' -f1; fi
}

cd "$(dirname "$0")/.."
mkdir -p "$(dirname "$OUT")"
curl -sSfL -o "$OUT.part" "$URL"
if [ "$(sha256 "$OUT.part")" != "$SHA256" ]; then
  rm -f "$OUT.part"
  echo "counter: count.js does not match its pinned SHA-256; refusing to use it" >&2
  exit 1
fi
mv "$OUT.part" "$OUT"
echo "counter: $OUT is GoatCounter's count.js at $UPSTREAM_COMMIT"
