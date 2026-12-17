# Remote Control lock-down check (manual)

`scripts/verify-lockdown.sh` checks a `claude -p` session. Remote Control sessions are different: the bridge adds its own tools (SendToProject, SendToProjectContext, FetchInboxMessage, ReadNotifications, MarkChapter), and `claude -p` never loads them. The deny list in `rc-settings.json` names all five.

Run this check after every restart of `start-rc.sh` and after every change to `rc-settings.json`:

1. Run `CLAUDE_CONFIG_DIR=~/.claude-whatsapp claude --settings ~/.config/whatsapp-mcp/rc-settings.json doctor`. It should not report a skipped or invalid rule. The `ToolSearch` "matches no known tool" note is expected. Remote Control refuses to start if any rule would be skipped.
2. In the `whatsapp` session on claude.ai/code, send `/context`. Expected:
   - **MCP tools** lists only `whatsapp · get_history`, `get_status`, `list_chats` and `search_messages`.
   - There is **no "System tools"** row.
   - There is **no "Custom agents"** row. Plugins installed on claude.ai sync into `~/.claude-whatsapp`; turn each one off in `enabledPlugins` in `rc-settings.json` (for example `"vercel@synced": false`).
3. Do not trust the model's own answer to "what tools do you have?". It has been wrong in both directions.
4. Do not use `prompt_snapshot` records under `~/.claude-whatsapp/projects/` either. In Remote Control sessions they list the bridge tools even when deny rules keep them out of the context.
   - Observed with CLI 2.1.351 on 2026-12-17, against the docs ("a bare tool name … removes the tool from Claude's context entirely"). Worth reporting via `/feedback`.

If `/context` shows any tool other than the four `whatsapp` ones, stop using the session through Duet and investigate.
