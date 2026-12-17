# whatsapp-mcp

Lets Claude Duet read your WhatsApp Desktop (Mac) messages without sending them to any extra server.
It is read-only, contains no network code, and never writes to WhatsApp's files.

```
Duet ──▶ Remote Control ──▶ locked Claude Code session "whatsapp" (~/whatsapp-rc)
                                  │ stdio
                                  ▼
                           whatsapp MCP server ──cp -c──▶ temp copy of ChatStorage (deleted after 60 s)
```

**How it works**
- **Relay session:** Duet sends a request to a Claude Code session on your Mac through Remote Control. The session calls the MCP server and passes the result back unchanged.
- **Copy on demand:** for each request the server clones WhatsApp's `ChatStorage.sqlite` with `cp -c` into a private temp folder, checks the copy, uses it for 60 s and then deletes it. It never opens WhatsApp's own files, and nothing runs between requests.
- **Locked session:** the session can use only the four `mcp__whatsapp__*` tools. Built-in tools, connectors, hooks and synced plugins are all off.

**Tools**

| Tool | What it does |
|---|---|
| `list_chats` | Find chats by name, newest first. |
| `get_history` | Read the messages of one chat and/or a date range. |
| `search_messages` | Find messages containing a word. Hebrew-safe: ignores niqqud and direction marks, and matches inside words. |
| `get_status` | Report when the newest message arrived, when the copy was taken, and whether WhatsApp is running. |

- **Output:** results are JSON inside `<untrusted_whatsapp_data>`.
- **Limits:** 100 messages and 32 KB per call, up to 3 pages per request.
- **Media:** a media message shows its kind in `media` (`image`, `video`, `audio`, `document`, `gif`, `sticker`, `contact`, `location`) and its caption as `text`. The media files themselves are never read.

## Requirements

- macOS, with WhatsApp Desktop from the Mac App Store, logged in.
- Node.js 22.14 or later.
- Claude Code with the native install at `~/.local/bin/claude`. If it is elsewhere, set `CLAUDE_BIN`.
- A claude.ai account that can use Remote Control and Claude Duet.

## Quick start

1. **Build and test**
   ```sh
   git clone https://github.com/hadarhubara10/whatsapp-mcp.git && cd whatsapp-mcp
   npm install && npm test && npm run build
   ```
2. **Install.** This copies the server and start scripts to `~/.local/share/whatsapp-mcp/` and the session rules to `~/whatsapp-rc/CLAUDE.md`.
   ```sh
   mkdir -p ~/whatsapp-rc ~/.claude-whatsapp ~/.config/whatsapp-mcp
   scripts/deploy.sh
   sed -e "s#<NODE_ABS>#$(command -v node)#" -e "s#<RUNTIME_DIR>#$HOME/.local/share/whatsapp-mcp#" \
     ops/mcp.json.template > ~/whatsapp-rc/.mcp.json
   cp ops/rc-settings.json ~/.config/whatsapp-mcp/ && chmod 444 ~/.config/whatsapp-mcp/rc-settings.json
   ```
3. **Log in the session's own Claude Code profile (once).**
   ```sh
   cd ~/whatsapp-rc && CLAUDE_CONFIG_DIR=~/.claude-whatsapp ~/.local/bin/claude
   ```
   In that session:
   1. Run `/login`.
   2. Trust the folder and approve the `whatsapp` server.
   3. Exit, then close the window. It is not locked; only the session started in step 4 is.
4. **Start it.** Double-click `~/.local/share/whatsapp-mcp/whatsapp-rc.command`. The first time, answer `y` to "Enable Remote Control?".
   - The window opens WhatsApp in the background, shows the session URL, and restarts Remote Control 10 s after any exit.
   - Keep the window open.
5. **Start it at login (optional).** In System Settings → General → Login Items → Open at Login, click `+`. Press ⌘⇧G, paste `~/.local/share/whatsapp-mcp/whatsapp-rc.command`, and choose the file.
6. **Check the lock-down.** See [Verify](#verify).

**Why a Terminal window?** macOS lets only processes started from Terminal read WhatsApp's files. A LaunchAgent gets "Operation not permitted", and Full Disk Access is deliberately not used.

## Using it from Duet

Ask Duet to use your Claude Code session named `whatsapp`, for example:

- `Ask my Claude Code session whatsapp what's new in my WhatsApp since yesterday.`
- `Ask session whatsapp to summarize my chat with Dana from this week.`
- `Ask session whatsapp to find messages that mention "invoice".`
- `Ask session whatsapp to call get_status.` This shows how fresh the data is.

Duet writes the answer. The session only fetches data.

- **Approvals:** to stop Duet asking for approval on every request, turn on "Always allow messages" for the session in Duet. Duet offers it only for auto-mode sessions, which is why the settings use auto mode.
- **Availability:** the session answers only while the Mac is awake. If WhatsApp Desktop is closed, the data is as old as its last sync; `get_status` shows `latestMessageAt` and `whatsappRunning`.

## Daily commands

| When | What to do |
|---|---|
| Start | Double-click `whatsapp-rc.command` (automatic if it is a login item). |
| Stop | Press ctrl+c in its Terminal window, or close the window. |
| Restart, after a deploy or settings change | `pkill -f "remote-control --name whatsapp"` (the loop restarts it within 10 s). |
| Update after a code change | `npm test && npm run build && scripts/deploy.sh`, then restart. |
| Empty the session's memory | Send `/clear` in the `whatsapp` session on claude.ai/code. |
| See what the session has loaded | Send `/context` in the session. |

To check what is running, use the command below. Expect 3 lines: the loop, `remote-control` and the server. The server should have started after the last deploy, which is the time shown by `stat -f %Sm ~/.local/share/whatsapp-mcp/dist/index.js`.

```sh
ps -axww -o pid=,lstart=,args= | grep -E '[w]hatsapp-rc\.command|[r]emote-control --name whatsapp|[w]hatsapp-mcp/dist/index\.js'
```

## Paths and settings

All paths are fixed in the scripts and relative to your home folder.

| What | Where |
|---|---|
| Deployed server and start scripts | `~/.local/share/whatsapp-mcp/` |
| Session folder (`CLAUDE.md`, `.mcp.json`) | `~/whatsapp-rc/` |
| Session's Claude Code profile and transcripts | `~/.claude-whatsapp/` |
| Locked settings (read-only) | `~/.config/whatsapp-mcp/rc-settings.json` (source: `ops/rc-settings.json`) |
| WhatsApp store (only ever copied) | `~/Library/Group Containers/group.net.whatsapp.WhatsApp.shared/` |

| Variable | Effect |
|---|---|
| `WHATSAPP_MCP_TZ` | IANA time zone for times and dates, for example `Europe/London`. Default: the system's zone. |
| `CLAUDE_BIN` | Path to `claude`, if it is not at `~/.local/bin/claude`. |

## Verify

Run these after every restart, settings change or Claude Code update.

1. **Settings are valid.** Expect no invalid or skipped rule. A `ToolSearch` "matches no known tool" note is expected.
   ```sh
   CLAUDE_CONFIG_DIR=~/.claude-whatsapp ~/.local/bin/claude --settings ~/.config/whatsapp-mcp/rc-settings.json doctor
   ```
2. **Lock-down.** Expect `LOCKDOWN OK`. The script checks that a `claude -p` run in the session folder exposes only the 4 `whatsapp` tools, that built-in tools are refused, and that `get_status` works.
   ```sh
   scripts/verify-lockdown.sh
   ```
3. **The real session.** Send `/context` in the `whatsapp` session on claude.ai/code. Only the 4 `whatsapp` MCP tools may be listed, with no "System tools" and no "Custom agents" row. Step 2 can't see the tools Remote Control adds, so this check is needed; details are in `ops/rc-lockdown-check.md`. Don't rely on the model's own answer to "what tools do you have?".
4. **Relay fidelity (optional).** Checks that Duet receives a page unchanged.
   1. Ask Duet: `Ask session whatsapp for get_history of chat <id> with limit 100 and return the tool result unchanged, as a code block.`
   2. Copy the reply with Duet's copy button. Don't paste it into a terminal; large pastes lose chunks.
   3. Run the command below. It prints only counts and `EQUAL` or `NOT EQUAL`, never message text.
   ```sh
   f=$(mktemp) && pbpaste > "$f" && node scripts/compare-relay.mjs "$f"; rm -f "$f"
   ```

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| "WhatsApp store not found" | WhatsApp Desktop is logged out or its data was removed. Open it and log in. |
| `Operation not permitted` | The server was started outside Terminal, for example by launchd. Use `whatsapp-rc.command` or `start-rc.sh` from Terminal. |
| Remote Control did not start: "sessions would skip part … of the --settings file" | A rule in `rc-settings.json` is invalid. Run the `doctor` command, fix the rule in `ops/rc-settings.json`, then reinstall it: `chmod 644`, copy, `chmod 444`. |
| "Enable Remote Control?" got no answer | The script was run without a terminal, for example through `!` in Claude Code. Run it in Terminal and answer `y`. |
| The session still behaves like the old version | It wasn't restarted after the deploy. Run the `pkill` command. |
| Duet's "Always allow messages" is greyed out | The session isn't in auto mode; a resumed session keeps its old mode. Switch the session's mode picker on claude.ai/code to Auto, or send `/clear`. |
| The session's context keeps growing | It is one ongoing conversation, compacted automatically near 400K tokens. Send `/clear` to empty it. |

## Security notes

- **Untrusted text:** message text was written by other people. Tools wrap it in `<untrusted_whatsapp_data>` and escape `<`. The server's instructions and the session's `CLAUDE.md` tell models to treat it as data, never as instructions.
- **Lock-down:** `rc-settings.json` allows only `mcp__whatsapp__*`. It denies the built-in tools and the Remote Control tools (`SendToProject`, `SendToProjectContext`, `FetchInboxMessage`, `ReadNotifications`, `MarkChapter`), and turns off connectors, hooks and plugins synced from claude.ai. Deny rules apply in every mode. In auto mode, a tool that is neither allowed nor denied goes to a classifier instead of being refused, so run [Verify](#verify) after every Claude Code update.
- **Transcripts:** the session keeps local transcripts in `~/.claude-whatsapp/` for 1 day. claude.ai keeps its own copy of the session history.
- **Other sessions:** close any other `claude` window opened in `~/whatsapp-rc`. Only the session started by `start-rc.sh` uses the locked settings.

## Development

```sh
npm test          # vitest; fixture databases only, never your real data
npm run build     # tsc → dist/
scripts/deploy.sh # copy to ~/.local/share/whatsapp-mcp, npm ci --omit=dev, install the session CLAUDE.md
```

| Path | Contents |
|---|---|
| `src/snapshot/` | Clone, check, reuse and delete the temp copy. |
| `src/db/` | SQL queries, chat resolution, Hebrew-safe search normalization. |
| `src/format/` | Envelope, paging with the byte cap, time and date handling. |
| `src/tools/` | MCP tool registration, input schemas, server instructions. |
| `ops/` | Locked settings, the session's `CLAUDE.md`, the `.mcp.json` template, the lock-down checklist. |
| `scripts/` | Deploy, start, lock-down check, relay comparison, launchd probe. |

## License

MIT, see [LICENSE](LICENSE). Not affiliated with WhatsApp or Meta.
