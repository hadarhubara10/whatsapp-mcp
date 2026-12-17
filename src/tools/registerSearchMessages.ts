import type { McpServer } from '@modelcontextprotocol/server';
import { searchMessages } from '../db/messages.js';
import type { ServerDeps } from '../types.js';
import { TOOL_DESCRIPTIONS, ToolName } from './descriptions.js';
import { toPage, toWindow } from './messageWindow.js';
import { searchMessagesInput } from './schemas.js';
import { runTool } from './toolResult.js';

export function registerSearchMessages(server: McpServer, { snapshots }: ServerDeps): void {
  server.registerTool(
    ToolName.SearchMessages,
    {
      description: TOOL_DESCRIPTIONS[ToolName.SearchMessages],
      inputSchema: searchMessagesInput,
      annotations: { readOnlyHint: true },
    },
    (input) =>
      runTool(async () => {
        const db = await snapshots.getDb();
        return toPage(searchMessages(db, { ...toWindow(db, input), query: input.query }), input.limit);
      }),
  );
}
