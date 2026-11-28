#!/bin/bash
# Fetch TalkingHead (MIT) modules and sample avatars at a pinned commit into web/vendor (not in git).
# Avatars: mpfb.glb (CC0, realistic MPFB), brunette.glb (Ready Player Me, CC BY-NC 4.0).
set -euo pipefail
COMMIT=1563de184c19b310de4b636664d5835e2c74dbba
DIR="$(cd "$(dirname "$0")/.." && pwd)/web/vendor/talkinghead"
mkdir -p "$DIR/modules" "$DIR/avatars"
TMP=$(mktemp -d)
git clone -q https://github.com/met4citizen/TalkingHead.git "$TMP/th"
git -C "$TMP/th" checkout -q "$COMMIT"
cp "$TMP"/th/modules/*.mjs "$TMP"/th/modules/*.js "$DIR/modules/"
cp "$TMP"/th/avatars/mpfb.glb "$TMP"/th/avatars/brunette.glb "$DIR/avatars/"
cp "$TMP"/th/LICENSE "$DIR/LICENSE"
git -C "$TMP/th" rev-parse HEAD > "$DIR/COMMIT"
rm -rf "$TMP"
echo "TalkingHead $(cat "$DIR/COMMIT") in $DIR"
