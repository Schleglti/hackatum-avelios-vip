#!/bin/sh
# RECORD: the whole pitch plays by itself for a screen recording, nobody speaks (the microphone stays off). Opens the
# AMI Pitch app at the recording deck: start the screen recording (Cmd+Shift+5), click into the window and press Space
# once; the rest runs on its own: slides, the website, Emma's full conversation (the doctor's questions as captions),
# the scan, the evaluation and Emma's interruption. About 4 minutes. In a browser: the deck URL with ?rec=1.
cd "$(dirname "$0")/.."
[ -d "tools/pitch-app/AMI Pitch.app" ] || sh tools/pitch-app/build.sh
export OPEN='-n --env AMI_DECK="http://localhost:8000/web/present/index.html?rec=1" "tools/pitch-app/AMI Pitch.app"'
exec ./run/_serve.sh --live
