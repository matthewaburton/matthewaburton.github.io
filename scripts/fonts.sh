#!/usr/bin/env bash
# Regenerate the self-hosted font subsets in public/fonts/ from pinned upstream files.
#
# The sources come from the google/fonts repository at one pinned commit, and each file is
# checked against its SHA-256 before use. fonttools and brotli run at pinned versions
# through uv, so the same inputs always give the same subsets. The subsets are committed:
# building the site never needs this script, uv or the network.
#
# Each face keeps its full weight range, so bold is never faked, and keeps the copyright
# and license in its own metadata. To change what a subset holds, change it here first,
# then the rule in docs/design.md.
#
# Usage: make fonts

set -euo pipefail

UPSTREAM_COMMIT=5026800714d07231937d92eb4cceabf06e05d74e
UPSTREAM_URL="https://raw.githubusercontent.com/google/fonts/$UPSTREAM_COMMIT"
FONTTOOLS_VERSION=4.69.1
BROTLI_VERSION=1.2.1

# Latin through Latin Extended-A (English text, and names written in other Latin
# alphabets), general punctuation, the euro, trade mark and minus signs, and the four
# arrows the design uses.
UNICODES="U+0000-017F,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F"
UNICODES+=",U+20AC,U+2122,U+2190-2193,U+2212,U+2215,U+FEFF,U+FFFD"

# fonttools keeps the standard layout features (kerning, ligatures, marks, fractions) by
# default. Add small caps, the four figure styles, case-sensitive forms and the slashed
# zero; a feature a face doesn't have is skipped.
EXTRA_FEATURES="smcp,c2sc,onum,lnum,tnum,pnum,case,zero"

# upstream path | SHA-256 | output path under public/fonts/
FONTS=(
  "ofl/ebgaramond/EBGaramond[wght].ttf|ef9512f92f6d579e5dc75af59a5a4b1b8b47d2eda89e00b954d44520e5369027|eb-garamond/EBGaramond.woff2"
  "ofl/ebgaramond/EBGaramond-Italic[wght].ttf|bba2c4499c93c9612b90b9825d32b07da52fce2fe57562a1eb6b833553f93c4e|eb-garamond/EBGaramond-Italic.woff2"
  "ofl/redhatmono/RedHatMono[wght].ttf|253377ac29ccce89cb1b5fb297c69812ffe993b0c436322b3656323ff30fd14f|red-hat-mono/RedHatMono.woff2"
)
LICENSES=(
  "ofl/ebgaramond/OFL.txt|0985066662eb755ed3683ae5482a81a9195b49ce3f7e165cc2388b3dbece7dd7|eb-garamond/OFL.txt"
  "ofl/redhatmono/OFL.txt|435fbfb7e66988b2a06686a4cb966faec733f35d8fe100a1601573c27f3e0bb8|red-hat-mono/OFL.txt"
)

cd "$(dirname "$0")/.."
CACHE=build/fonts-upstream
OUT=public/fonts

command -v uv >/dev/null || { echo "fonts: uv is required: https://docs.astral.sh/uv/" >&2; exit 1; }

sha256() {
  if command -v sha256sum >/dev/null; then sha256sum "$1" | cut -d' ' -f1
  else shasum -a 256 "$1" | cut -d' ' -f1; fi
}

# fetch <upstream path> <sha256>: print the path of a verified local copy.
fetch() {
  local path=$1 want=$2 file
  file="$CACHE/$(echo "$path" | tr '/' '_')"
  if [ ! -f "$file" ] || [ "$(sha256 "$file")" != "$want" ]; then
    mkdir -p "$CACHE"
    curl -sSfL -o "$file.part" "$UPSTREAM_URL/$(echo "$path" | sed 's/\[/%5B/g; s/\]/%5D/g')"
    mv "$file.part" "$file"
  fi
  if [ "$(sha256 "$file")" != "$want" ]; then
    echo "fonts: $path does not match its pinned SHA-256; refusing to use it" >&2
    exit 1
  fi
  echo "$file"
}

fonttools() {
  uv tool run -q --from "fonttools==$FONTTOOLS_VERSION" --with "brotli==$BROTLI_VERSION" \
    fonttools "$@"
}

for entry in "${LICENSES[@]}"; do
  IFS='|' read -r path want out <<<"$entry"
  src=$(fetch "$path" "$want")
  mkdir -p "$(dirname "$OUT/$out")"
  cp "$src" "$OUT/$out"
  echo "  $OUT/$out"
done

for entry in "${FONTS[@]}"; do
  IFS='|' read -r path want out <<<"$entry"
  src=$(fetch "$path" "$want")
  mkdir -p "$(dirname "$OUT/$out")"
  fonttools subset "$src" \
    --unicodes="$UNICODES" \
    --layout-features+="$EXTRA_FEATURES" \
    --name-IDs='*' \
    --flavor=woff2 \
    --output-file="$OUT/$out"
  echo "  $OUT/$out ($(wc -c <"$OUT/$out" | tr -d ' ') bytes)"
done
