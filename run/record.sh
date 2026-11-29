#!/bin/sh
# RECORD: the whole pitch plays by itself for a screen recording, nobody speaks (no microphone needed). Opens it in
# Google Chrome: start the screen recording (Cmd+Shift+5), click into the page and press Space once; the rest runs on
# its own: slides, the website, Emma's full conversation (the doctor's questions as captions), the scan, the
# evaluation and the cameo. About 4 minutes.
cd "$(dirname "$0")/.."
export OPEN="-b com.google.Chrome http://localhost:8000/web/present/index.html?rec=1"
exec ./run/_serve.sh --live
