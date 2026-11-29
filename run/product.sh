#!/bin/sh
# PRODUCT: the real thing. The student talks to Emma (microphone), writes in AMI on the iPad, taps Submit,
# and the website scores those real notes. Needs the iPad on the same network.
export OPEN="http://localhost:8000/web/site/index.html"
exec "$(dirname "$0")/_serve.sh" --live
