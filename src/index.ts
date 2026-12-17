import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { WA_CONTAINER_DIR } from './constants.js';
import { createServer } from './server.js';
import { installExitHandlers } from './snapshot/installExitHandlers.js';
import { createSnapshotManager } from './snapshot/snapshotManager.js';

// stdout carries the MCP protocol; diagnostics go to stderr and never include message data.
const snapshots = createSnapshotManager({ sourceDir: WA_CONTAINER_DIR });
installExitHandlers(snapshots.dispose);
serveStdio(() => createServer({ snapshots }), {
  onerror: (err) => console.error(`whatsapp-mcp: ${err.name}`),
});
