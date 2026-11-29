#!/bin/sh
# PITCH: the presentation (web/present) around the live product, in the AMI Pitch app: full screen, microphone and
# sound always allowed. Space / clicker / the iPad's slide buttons move it on.
cd "$(dirname "$0")/.."
[ -d "tools/pitch-app/AMI Pitch.app" ] || sh tools/pitch-app/build.sh
export OPEN='"tools/pitch-app/AMI Pitch.app"'
exec ./run/_serve.sh --live
