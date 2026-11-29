#!/bin/sh
# TEST: the scripted demo for trying things out. Emma's lines on the arrow keys, the prepared evaluation,
# her test controls behind the settings button. Nothing needs the iPad or API keys.
export OPEN="http://localhost:8000/web/site/index.html"
exec "$(dirname "$0")/_serve.sh" --demo
