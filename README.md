# whatsapp-mcp

Read-only access to WhatsApp Desktop (Mac) messages for Claude Duet, with no network code and no writes to WhatsApp's files.

```
Duet ──▶ Remote Control ──▶ locked Claude Code session "whatsapp" (~/whatsapp-rc)
                                  │ stdio
                                  ▼
                           whatsapp MCP server ──cp -c──▶ temp copy of ChatStorage (deleted after 60 s)
```

- **Copy on demand:** on each question the server clones `ChatStorage.sqlite` with `cp -c` into a private temp folder, checks it, uses it for 60 s and then deletes it. It never opens WhatsApp's own files, and nothing runs between questions.
- **Locked session:** the Claude Code session can use only the four `mcp__whatsapp__*` tools. It passes their results on unchanged.
- **Tools:**
  - `list_chats`
  - `get_history`
  - `search_messages`
  - `get_status`

  Every tool returns JSON inside `<untrusted_whatsapp_data>`. Limits per call: 100 messages, 32 KB, and up to 3 pages per question.

  Media messages show their kind in `media` (`image`, `video`, `audio`, `document`, `gif`, `sticker`, `contact`, `location`) and their caption as `text`. The files themselves are never read.

Times use the system time zone; set `WHATSAPP_MCP_TZ` (an IANA name such as `Europe/London`) to override it.

Requirements: macOS with WhatsApp Desktop (Mac App Store) logged in, Node.js ≥ 22.14 and Claude Code.

## Commands you need

| When | Command |
|---|---|
| Start (normally automatic at login) | double-click `~/.local/share/whatsapp-mcp/whatsapp-rc.command` |
| Stop | ctrl+c in its Terminal window, or close the window |
| Restart (after a deploy or a settings change) | `pkill -f "remote-control --name whatsapp"` |
| Is it running? | the `ps` command below (expect 3 lines: loop, remote-control, server) |
| After changing code | `npm test && npm run build && scripts/deploy.sh`, then Restart |
| Check the lock-down | `scripts/verify-lockdown.sh` (expect `LOCKDOWN OK`), then `/context` in the session (only 4 `whatsapp` tools) |
| Empty the session's memory | send `/clear` in the `whatsapp` session on claude.ai/code |

```sh
ps -axww -o pid=,lstart=,args= | grep -E '[w]hatsapp-rc\.command|[r]emote-control --name whatsapp|[w]hatsapp-mcp/dist/index\.js'
```

In the session on claude.ai/code:
- `/context` shows the loaded tools.
- `/clear` empties the history.

## Paths

| What | Where |
|---|---|
| Source | this repo |
| Deployed server and start scripts | `~/.local/share/whatsapp-mcp/` |
| Session folder (`CLAUDE.md`, `.mcp.json`) | `~/whatsapp-rc/` |
| Session's Claude Code config | `~/.claude-whatsapp/` |
| Locked settings, read-only | `~/.config/whatsapp-mcp/rc-settings.json` |

## Develop

```sh
npm install
npm test          # vitest, fixture data only
npm run build     # tsc → dist/
```

## Deploy

```sh
npm run build && scripts/deploy.sh
```

`deploy.sh` does three things:
- copies `dist/`, the start scripts and the package files to `~/.local/share/whatsapp-mcp/`;
- runs `npm ci --omit=dev` there;
- installs `ops/session-CLAUDE.md` as `~/whatsapp-rc/CLAUDE.md`.

The running session keeps the old server until it restarts (see below).

### First-time setup only

```sh
mkdir -p ~/whatsapp-rc ~/.claude-whatsapp ~/.config/whatsapp-mcp
sed -e "s#<NODE_ABS>#$(command -v node)#" -e "s#<RUNTIME_DIR>#$HOME/.local/share/whatsapp-mcp#" \
  ops/mcp.json.template > ~/whatsapp-rc/.mcp.json
cp ops/rc-settings.json ~/.config/whatsapp-mcp/ && chmod 444 ~/.config/whatsapp-mcp/rc-settings.json
cd ~/whatsapp-rc && CLAUDE_CONFIG_DIR=~/.claude-whatsapp ~/.local/bin/claude
```

1. In that session, run `/login`, trust the folder and approve the `whatsapp` server. Then exit and close the window.
2. Run `~/.local/share/whatsapp-mcp/start-rc.sh` once in Terminal and answer `y` to "Enable Remote Control?".

## Run

macOS lets only processes started from Terminal read WhatsApp's files; launchd gets "Operation not permitted". So the session runs in a Terminal window.

- **Keep it running (login item):** add `~/.local/share/whatsapp-mcp/whatsapp-rc.command` under System Settings → General → Login Items → Open at Login. In the file picker, press ⌘⇧G and paste the path. At login it opens Terminal and restarts Remote Control 10 s after any exit. Press ctrl+c or close the window to stop it.
- **Start by hand:** double-click `whatsapp-rc.command`, or run `~/.local/share/whatsapp-mcp/start-rc.sh` in Terminal. Don't run either through `!` inside Claude Code, because they need a real terminal.
- **Restart after a deploy or a settings change:** the loop brings it back within 10 s.

  ```sh
  pkill -f "remote-control --name whatsapp"
  ```
- **Check what is running:**

  ```sh
  ps -axww -o pid=,lstart=,args= | grep -E '[w]hatsapp-rc\.command|[r]emote-control --name whatsapp|[w]hatsapp-mcp/dist/index\.js'
  ```

  The server's start time should be later than the deploy time:

  ```sh
  stat -f %Sm ~/.local/share/whatsapp-mcp/dist/index.js
  ```

The session answers only while the Mac is awake. When WhatsApp Desktop is closed, the data is as old as its last sync; `get_status` shows `latestMessageAt` and `whatsappRunning`.

## Verify

Run these after every restart, settings change or Claude Code update.

```sh
# settings: no invalid or skipped rule (the ToolSearch "matches no known tool" note is expected)
CLAUDE_CONFIG_DIR=~/.claude-whatsapp ~/.local/bin/claude --settings ~/.config/whatsapp-mcp/rc-settings.json doctor

# a `claude -p` run in the session folder exposes only the 4 whatsapp tools, built-ins are refused, get_status works
scripts/verify-lockdown.sh        # → LOCKDOWN OK
```

`verify-lockdown.sh` cannot see the tools that Remote Control adds. Do the manual check in `ops/rc-lockdown-check.md`: send `/context` in the `whatsapp` session on claude.ai/code. Only the 4 `whatsapp` MCP tools may be listed, with no "System tools" row. Don't trust the model's own answer to "what tools do you have?".

**Relay check:** checks that Duet receives a page unchanged.
1. Ask Duet: `Ask session whatsapp for get_history of chat <id> with limit 100 and return the tool result unchanged, as a code block.`
2. Copy the reply with Duet's copy button. Don't paste it into a terminal; large pastes lose chunks.
3. Run:

   ```sh
   f=$(mktemp) && pbpaste > "$f" && node scripts/compare-relay.mjs "$f"; rm -f "$f"   # → EQUAL
   ```

The script prints only counts and EQUAL / NOT EQUAL, never message text.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| "WhatsApp store not found" | WhatsApp Desktop is logged out or its data was removed. Open it and log in. |
| `Operation not permitted` | The server was started outside Terminal (for example by launchd). Use `whatsapp-rc.command` or `start-rc.sh` from Terminal. |
| Remote Control did not start: "sessions would skip part … of the --settings file" | A rule in `rc-settings.json` is invalid. Run the `doctor` command above, fix the rule in `ops/rc-settings.json`, and reinstall it (`chmod 644`, copy, `chmod 444`). |
| "Enable Remote Control?" got no answer | The script was run without a terminal (for example through `!`). Run it once in Terminal and answer `y`. |
| The session still behaves like the old version | It wasn't restarted after the deploy. Run the `pkill` above. |
| Duet's "Always allow messages" toggle is greyed out | The session isn't in auto mode. A resumed session keeps the mode it had before. Switch the session's mode picker on claude.ai/code to Auto, or send `/clear` in the session. |
| The session's context keeps growing | It is one ongoing conversation, compacted automatically near 400K tokens. Send `/clear` in the session to empty it. |

## Security notes

- **Untrusted text:** message text was written by other people. Tools wrap it in `<untrusted_whatsapp_data>` and escape `<`. The server instructions and the session's `CLAUDE.md` tell models to treat it as data.
- **Lock-down:** `rc-settings.json` allows only `mcp__whatsapp__*` in auto mode. Auto mode is there because Duet offers "Always allow messages" only for auto-mode sessions. It denies the built-in tools and the Remote Control tools (`SendToProject`, `SendToProjectContext`, `FetchInboxMessage`, `ReadNotifications`, `MarkChapter`), and turns off connectors, hooks and the plugins synced from claude.ai. Deny rules apply in every mode. In auto mode, a tool that is neither allowed nor denied goes to the classifier instead of being refused, so run the Verify steps after every Claude Code update.
- **Transcripts:** they stay in `~/.claude-whatsapp/` for 1 day. claude.ai keeps its own copy of the session history.
- **Extra windows:** close any other `claude` window opened in `~/whatsapp-rc`. Only the session started with the locked settings is restricted.

## License

MIT, see [LICENSE](LICENSE). Not affiliated with WhatsApp or Meta.
