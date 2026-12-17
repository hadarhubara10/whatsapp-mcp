import type Database from 'better-sqlite3';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSnapshotManager } from '../../src/snapshot/snapshotManager.js';
import { createFixtureStore, type FixtureData } from './chatStorageFixture.js';

export interface FixtureDb {
  db: Database.Database;
  dispose: () => void;
}

/** A fixture store opened through the real snapshot path (so wa_norm is registered). */
export async function openFixtureDb(data: FixtureData): Promise<FixtureDb> {
  const sourceDir = mkdtempSync(join(tmpdir(), 'wa-test-src-'));
  const tmpRoot = mkdtempSync(join(tmpdir(), 'wa-test-tmp-'));
  createFixtureStore(sourceDir, data);
  const snapshots = createSnapshotManager({ sourceDir, tmpRoot, retryDelayMs: 1 });
  return { db: await snapshots.getDb(), dispose: snapshots.dispose };
}
