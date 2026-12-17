#!/bin/zsh
# launchd access probe (plan Task 0). Only runs `cp -c` on the WhatsApp store
# into a private temp dir, prints exit codes and cp's stderr (paths and error
# text only, never content), then deletes the copy.
SRC=~/Library/Group\ Containers/group.net.whatsapp.WhatsApp.shared
d=$(mktemp -d)
for f in ChatStorage.sqlite ChatStorage.sqlite-wal ChatStorage.sqlite-shm; do
  err=$(/bin/cp -c "$SRC/$f" "$d/" 2>&1 >/dev/null)
  code=$?
  echo "$f exit=$code"
  [ -n "$err" ] && echo "$err"
done
rm -rf "$d"
echo "probe done"
