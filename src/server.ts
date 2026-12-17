import { McpServer } from '@modelcontextprotocol/server';
import { SERVER_NAME, SERVER_VERSION } from './constants.js';
import { registerGetHistory } from './tools/registerGetHistory.js';
import { registerGetStatus } from './tools/registerGetStatus.js';
import { registerListChats } from './tools/registerListChats.js';
import { registerSearchMessages } from './tools/registerSearchMessages.js';
import { SERVER_INSTRUCTIONS } from './tools/instructions.js';
import type { ServerDeps } from './types.js';

export function createServer(deps: ServerDeps): McpServer {
  const server = new McpServer(
    { name: SERVER_NAME, version: SERVER_VERSION },
    { capabilities: { tools: {} }, instructions: SERVER_INSTRUCTIONS },
  );
  registerListChats(server, deps);
  registerGetHistory(server, deps);
  registerSearchMessages(server, deps);
  registerGetStatus(server, deps);
  return server;
}
