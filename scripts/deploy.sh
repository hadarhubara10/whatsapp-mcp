#!/bin/zsh
# Copies the built server into RUNTIME_DIR (outside ~/Documents) and installs
# production dependencies there.
set -eu
PROJECT_DIR="${0:A:h:h}"
RUNTIME_DIR="$HOME/.local/share/whatsapp-mcp"
command -v npm >/dev/null || { echo "deploy: npm not found in PATH (Node >= 22.14 required)" >&2; exit 1; }

[ -f "$PROJECT_DIR/dist/index.js" ] || { echo "deploy: run npm run build first" >&2; exit 1; }
mkdir -p "$RUNTIME_DIR"
rm -rf "$RUNTIME_DIR/dist"
cp -R "$PROJECT_DIR/dist" "$RUNTIME_DIR/dist"
cp "$PROJECT_DIR/package.json" "$PROJECT_DIR/package-lock.json" "$RUNTIME_DIR/"
cp "$PROJECT_DIR/scripts/start-rc.sh" "$PROJECT_DIR/scripts/whatsapp-rc.command" "$RUNTIME_DIR/"
chmod 755 "$RUNTIME_DIR/start-rc.sh" "$RUNTIME_DIR/whatsapp-rc.command"
cd "$RUNTIME_DIR"
npm ci --omit=dev --no-audit --no-fund
echo "deployed to $RUNTIME_DIR"

# The relay rule the session reads at start (Task 7 step 3 iterates on it).
RC_DIR="$HOME/whatsapp-rc"
if [ -d "$RC_DIR" ]; then
  cp "$PROJECT_DIR/ops/session-CLAUDE.md" "$RC_DIR/CLAUDE.md"
  echo "installed $RC_DIR/CLAUDE.md"
fi
