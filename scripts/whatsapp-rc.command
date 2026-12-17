#!/bin/zsh
# Login item for the WhatsApp relay. Opened by Terminal, so the session gets
# Terminal's access to WhatsApp's files (launchd is refused). Restarts
# Remote Control whenever it exits. ctrl+c or closing the window stops it.
trap 'echo "stopped"; exit 0' INT TERM HUP

START="$HOME/.local/share/whatsapp-mcp/start-rc.sh"
# Start WhatsApp hidden in the background so new messages keep syncing to its
# store (does nothing if it is already running).
open -gj -a WhatsApp || echo "could not start WhatsApp"
while true; do
  "$START"
  echo "$(date '+%Y-%m-%d %H:%M:%S') remote-control exited ($?); restarting in 10 s (ctrl+c to stop)"
  sleep 10
done
