import type { McpServer } from '@modelcontextprotocol/server';
import { getHistory } from '../db/messages.js';
import type { ServerDeps } from '../types.js';
import { TOOL_DESCRIPTIONS, ToolName } from './descriptions.js';
import { toPage, toWindow } from './messageWindow.js';
import { getHistoryInput } from './schemas.js';
import { runTool } from './toolResult.js';

export function registerGetHistory(server: McpServer, { snapshots }: ServerDeps): void {
  server.registerTool(
    ToolName.GetHistory,
    {
      description: TOOL_DESCRIPTIONS[ToolName.GetHistory],
      inputSchema: getHistoryInput,
      annotations: { readOnlyHint: true },
    },
    (input) =>
      runTool(async () => {
        const db = await snapshots.getDb();
        return toPage(getHistory(db, toWindow(db, input)), input.limit);
      }),
  );
}
