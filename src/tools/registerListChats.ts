import type { McpServer } from '@modelcontextprotocol/server';
import { listChats } from '../db/chats.js';
import type { ServerDeps } from '../types.js';
import { TOOL_DESCRIPTIONS, ToolName } from './descriptions.js';
import { listChatsInput } from './schemas.js';
import { runTool } from './toolResult.js';

export function registerListChats(server: McpServer, { snapshots }: ServerDeps): void {
  server.registerTool(
    ToolName.ListChats,
    {
      description: TOOL_DESCRIPTIONS[ToolName.ListChats],
      inputSchema: listChatsInput,
      annotations: { readOnlyHint: true },
    },
    ({ name_contains, limit }) =>
      runTool(async () => {
        const db = await snapshots.getDb();
        return { chats: listChats(db, { nameContains: name_contains, limit }) };
      }),
  );
}
