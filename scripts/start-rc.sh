#!/bin/zsh
# Starts the locked-down Remote Control session "whatsapp" (Terminal mode:
# run by hand in Terminal; launchd is blocked from the WhatsApp store).
set -eu
cd "$HOME/whatsapp-rc"
export CLAUDE_CONFIG_DIR="$HOME/.claude-whatsapp"
export ENABLE_CLAUDEAI_MCP_SERVERS=false
# Keep MCP tools loaded up front: ToolSearch is denied in the settings file.
export ENABLE_TOOL_SEARCH=false
# .mcp.json starts node by absolute path, so node need not be on PATH.
export PATH="$HOME/.local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
# Native install location by default; set CLAUDE_BIN if claude lives elsewhere.
CLAUDE_BIN="${CLAUDE_BIN:-$HOME/.local/bin/claude}"
exec "$CLAUDE_BIN" remote-control \
  --name whatsapp \
  --spawn same-dir \
  --permission-mode auto \
  --settings "$HOME/.config/whatsapp-mcp/rc-settings.json"
