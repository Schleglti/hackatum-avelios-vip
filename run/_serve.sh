#!/bin/sh
# Shared by run/test.sh, run/product.sh, run/pitch.sh: frees port 8000, then runs the stage server in the foreground
# (Ctrl+C stops it) and opens $OPEN once it answers ($OPEN is shell-quoted: paths with spaces in quotes).
cd "$(dirname "$0")/.."
PORT=8000
pids=$(lsof -tiTCP:$PORT -sTCP:LISTEN 2>/dev/null); [ -n "$pids" ] && kill $pids 2>/dev/null && sleep 0.5
( for i in 1 2 3 4 5 6 7 8 9 10; do curl -s -o /dev/null "http://localhost:$PORT/web/site/index.html" && break; sleep 0.3; done; eval "open $OPEN" ) &
exec python3 scripts/stage_server.py $PORT "$@"
