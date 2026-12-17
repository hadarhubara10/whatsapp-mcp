import Database from 'better-sqlite3';
import { existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import {
  MAIN_STORE_FILE,
  QUICK_CHECK_RETRY_DELAY_MS,
  SNAPSHOT_DIR_PREFIX,
  SNAPSHOT_TTL_MS,
  STALE_SNAPSHOT_MS,
  STORE_FILES,
} from '../constants.js';
import { normalizeForSearch, WA_NORM } from '../db/normalize.js';
import { snapshotCorruptError, storeMissingError } from '../errors.js';
import { cloneFile, type CopyFileFn } from './cloneFile.js';

export interface SnapshotManagerOptions {
  sourceDir: string;
  tmpRoot?: string;
  ttlMs?: number;
  retryDelayMs?: number;
  copyFile?: CopyFileFn;
  /** Wall clock in unix ms; injectable for tests. */
  now?: () => number;
}

export interface SnapshotManager {
  getDb: () => Promise<Database.Database>;
  /** Unix ms of the live snapshot, or null when none is open. */
  takenAt: () => number | null;
  dispose: () => void;
}

interface Snapshot {
  dir: string;
  db: Database.Database;
  takenAt: number;
  timer: NodeJS.Timeout;
}

const MISSING_FILE = /No such file/i;

const removeDir = (dir: string): void => rmSync(dir, { recursive: true, force: true });

const errorMessage = (err: unknown): string => (err instanceof Error ? err.message : String(err));

/**
 * Deletes `wa-snap-*` folders left in `tmpRoot` by a crash. Nothing else, and
 * only stale ones: another server process may own a live snapshot there.
 */
function removeLeftovers(tmpRoot: string): void {
  const cutoff = Date.now() - STALE_SNAPSHOT_MS;
  for (const entry of readdirSync(tmpRoot, { withFileTypes: true })) {
    if (!entry.isDirectory() || !entry.name.startsWith(SNAPSHOT_DIR_PREFIX)) continue;
    const dir = join(tmpRoot, entry.name);
    if (statSync(dir).mtimeMs < cutoff) removeDir(dir);
  }
}

/**
 * Clones the store files into `dir`. Only the main file is required. A
 * "No such file" means the store is missing only while our own `dir` still
 * exists; otherwise the destination vanished.
 */
async function copyStore(copyFile: CopyFileFn, sourceDir: string, dir: string): Promise<void> {
  for (const file of STORE_FILES) {
    try {
      await copyFile(join(sourceDir, file), join(dir, file));
    } catch (err) {
      if (!existsSync(dir)) throw new Error('The snapshot folder was removed during the copy. Retry.');
      const missing = MISSING_FILE.test(errorMessage(err));
      if (file !== MAIN_STORE_FILE && missing) continue;
      if (missing) throw storeMissingError();
      throw err;
    }
  }
}

/** Opens the copy read-write (so WAL recovery can run), checks it, then locks it to queries. */
function openChecked(dir: string): Database.Database {
  let db: Database.Database | null = null;
  try {
    db = new Database(join(dir, MAIN_STORE_FILE));
    const result: unknown = db.pragma('quick_check', { simple: true });
    if (result !== 'ok') throw new Error(`quick_check: ${String(result)}`);
    db.pragma('query_only = ON');
    db.function(WA_NORM, { deterministic: true }, (text: unknown) =>
      typeof text === 'string' ? normalizeForSearch(text) : null,
    );
    return db;
  } catch (err) {
    db?.close();
    throw err;
  }
}

/**
 * Owns the temporary clone of WhatsApp's store: copies it with `cp -c` into a
 * private temp dir, checks it, serves it for `ttlMs`, then deletes it.
 */
export function createSnapshotManager(opts: SnapshotManagerOptions): SnapshotManager {
  const tmpRoot = opts.tmpRoot ?? tmpdir();
  const ttlMs = opts.ttlMs ?? SNAPSHOT_TTL_MS;
  const retryDelayMs = opts.retryDelayMs ?? QUICK_CHECK_RETRY_DELAY_MS;
  const copyFile = opts.copyFile ?? cloneFile;
  const now = opts.now ?? Date.now;
  let current: Snapshot | null = null;
  let building: Promise<Database.Database> | null = null;

  const dispose = (): void => {
    const snap = current;
    current = null;
    if (!snap) return;
    clearTimeout(snap.timer);
    snap.db.close();
    removeDir(snap.dir);
  };

  const startTtl = (): NodeJS.Timeout => {
    const timer = setTimeout(dispose, ttlMs);
    timer.unref();
    return timer;
  };

  const build = async (): Promise<Database.Database> => {
    let lastError = 'unknown error';
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt > 0) await delay(retryDelayMs);
      const dir = await mkdtemp(join(tmpRoot, SNAPSHOT_DIR_PREFIX));
      try {
        await copyStore(copyFile, opts.sourceDir, dir);
      } catch (err) {
        removeDir(dir);
        throw err;
      }
      try {
        const db = openChecked(dir);
        current = { dir, db, takenAt: now(), timer: startTtl() };
        return db;
      } catch (err) {
        removeDir(dir);
        lastError = errorMessage(err);
      }
    }
    throw snapshotCorruptError(lastError);
  };

  const getDb = (): Promise<Database.Database> => {
    // The TTL timer pauses while the Mac sleeps; the wall clock does not.
    if (current && now() - current.takenAt >= ttlMs) dispose();
    if (current) return Promise.resolve(current.db);
    building ??= build().finally(() => {
      building = null;
    });
    return building;
  };

  removeLeftovers(tmpRoot);
  return { getDb, takenAt: () => current?.takenAt ?? null, dispose };
}
