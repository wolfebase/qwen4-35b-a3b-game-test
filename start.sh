#!/bin/bash
# The Long Ride Home — local launcher
cd "$(dirname "$0")"
PORT=8390
URL="http://localhost:$PORT"

# pick a free browser
if command -v open >/dev/null; then BROWSER=open
elif command -v xdg-open >/dev/null; then BROWSER=xdg-open
else BROWSER=""
fi

echo "Starting The Long Ride Home at $URL ..."
python3 -m http.server "$PORT" >/dev/null 2>&1 &
SERVER_PID=$!
sleep 0.6

[ -n "$BROWSER" ] && "$BROWSER" "$URL"

echo "Serving on $URL — press Ctrl+C to stop."
trap "kill $SERVER_PID 2>/dev/null" EXIT
wait $SERVER_PID