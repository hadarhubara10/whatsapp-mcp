import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from '../../src/server.js';
import { createSnapshotManager } from '../../src/snapshot/snapshotManager.js';
import { createFixtureStore, type FixtureData } from './chatStorageFixture.js';

export interface LinkedClient {
  client: Client;
  close: () => Promise<void>;
}

/** createServer over a fixture store, linked to a real Client in memory. */
export async function linkClient(data: FixtureData): Promise<LinkedClient> {
  const sourceDir = mkdtempSync(join(tmpdir(), 'wa-test-src-'));
  const tmpRoot = mkdtempSync(join(tmpdir(), 'wa-test-tmp-'));
  createFixtureStore(sourceDir, data);
  const snapshots = createSnapshotManager({ sourceDir, tmpRoot, retryDelayMs: 1 });
  const server = createServer({ snapshots });
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  const client = new Client({ name: 'test-client', version: '0.0.0' });
  await client.connect(clientTransport);
  return {
    client,
    close: async () => {
      await client.close();
      await server.close();
      snapshots.dispose();
    },
  };
}
