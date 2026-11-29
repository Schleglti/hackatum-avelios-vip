#!/bin/sh
# PITCH in Chrome (Emma's speech recognition is Chrome's, as in the live demo): app window, full screen, microphone and
# sound allowed without prompts (own profile, your normal Chrome is untouched). Use this for the pitch, not pitch.sh: the
# AMI Pitch app (WebKit) hears nothing. Start the server first: python3 scripts/stage_server.py 8000 --live (needs internet)
URL="${1:-http://localhost:8000/web/present/}"
PROFILE="${TMPDIR:-/tmp}/ami-pitch-chrome"
open -na "Google Chrome" --args --user-data-dir="$PROFILE" --no-first-run --no-default-browser-check \
  --use-fake-ui-for-media-stream --autoplay-policy=no-user-gesture-required \
  --app="$URL" --start-fullscreen
