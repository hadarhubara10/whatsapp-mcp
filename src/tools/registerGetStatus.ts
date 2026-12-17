import type { McpServer } from '@modelcontextprotocol/server';
import { getStatus } from '../status/getStatus.js';
import { isWhatsAppRunning } from '../status/isWhatsAppRunning.js';
import type { ServerDeps } from '../types.js';
import { TOOL_DESCRIPTIONS, ToolName } from './descriptions.js';
import { runTool } from './toolResult.js';

export function registerGetStatus(server: McpServer, { snapshots }: ServerDeps): void {
  server.registerTool(
    ToolName.GetStatus,
    { description: TOOL_DESCRIPTIONS[ToolName.GetStatus], annotations: { readOnlyHint: true } },
    () =>
      runTool(async () => {
        const db = await snapshots.getDb();
        return getStatus(db, snapshots.takenAt() ?? Date.now(), isWhatsAppRunning);
      }),
  );
}
