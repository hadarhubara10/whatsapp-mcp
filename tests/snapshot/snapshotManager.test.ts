import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ErrorCode } from '../../src/errors.js';
import { cloneFile, type CopyFileFn } from '../../src/snapshot/cloneFile.js';
import { createSnapshotManager, type SnapshotManager } from '../../src/snapshot/snapshotManager.js';
import { createFixtureStore, type FixtureData } from '../fixtures/chatStorageFixture.js';

const MAIN = 'ChatStorage.sqlite';
const BASE: FixtureData = {
  chats: [{ pk: 1, name: 'Alice', sessionType: 0 }],
  messages: [{ pk: 1, chat: 1, date: 700_000_000, text: 'base-row' }],
};

const managers: SnapshotManager[] = [];
function track(m: SnapshotManager): SnapshotManager {
  managers.push(m);
  return m;
}
afterEach(() => {
  for (const m of managers.splice(0)) m.dispose();
});

function setup(data: FixtureData = BASE): { source: string; tmpRoot: string } {
  const source = mkdtempSync(join(tmpdir(), 'wa-test-src-'));
  const tmpRoot = mkdtempSync(join(tmpdir(), 'wa-test-tmp-'));
  createFixtureStore(source, data);
  return { source, tmpRoot };
}

function snapDirs(tmpRoot: string): string[] {
  return readdirSync(tmpRoot).filter((n) => n.startsWith('wa-snap-'));
}

function countingCopy(inner: CopyFileFn = cloneFile): { fn: CopyFileFn; mainCopies: () => number } {
  let n = 0;
  return {
    fn: async (src, dest) => {
      if (basename(src) === MAIN) n++;
      await inner(src, dest);
    },
    mainCopies: () => n,
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('SnapshotManager', () => {
  it('reads rows that exist only in the WAL', async () => {
    const { source, tmpRoot } = setup({
      ...BASE,
      walOnly: [{ pk: 2, chat: 1, date: 700_000_100, text: 'wal-row' }],
    });
    expect(statSync(join(source, `${MAIN}-wal`)).size).toBeGreaterThan(0);
    const m = track(createSnapshotManager({ sourceDir: source, tmpRoot, retryDelayMs: 1 }));
    const db = await m.getDb();
    const row = db.prepare('SELECT ZTEXT AS t FROM ZWAMESSAGE WHERE Z_PK = 2').get() as { t: string } | undefined;
    expect(row?.t).toBe('wal-row');
  });

  it('never modifies the source directory, and dispose removes the snapshot', async () => {
    const { source, tmpRoot } = setup({
      ...BASE,
      walOnly: [{ pk: 2, chat: 1, date: 700_000_100, text: 'wal-row' }],
    });
    const record = () =>
      readdirSync(source)
        .sort()
        .map((f) => {
          const p = join(source, f);
          return [f, createHash('sha256').update(readFileSync(p)).digest('hex'), statSync(p).mtimeMs];
        });
    const before = record();
    const m = createSnapshotManager({ sourceDir: source, tmpRoot, retryDelayMs: 1 });
    const db = await m.getDb();
    db.prepare('SELECT COUNT(*) FROM ZWAMESSAGE').get();
    m.dispose();
    expect(record()).toEqual(before);
    expect(snapDirs(tmpRoot)).toEqual([]);
  });

  it('retries once then throws SnapshotCorruptError', async () => {
    const { source, tmpRoot } = setup();
    const zeroMain: CopyFileFn = async (src, dest) => {
      if (basename(src) === MAIN) writeFileSync(dest, Buffer.alloc(4096));
      else await cloneFile(src, dest);
    };
    const always = countingCopy(zeroMain);
    const m = track(createSnapshotManager({ sourceDir: source, tmpRoot, retryDelayMs: 1, copyFile: always.fn }));
    await expect(m.getDb()).rejects.toMatchObject({ code: ErrorCode.SnapshotCorrupt });
    expect(always.mainCopies()).toBe(2);
    expect(snapDirs(tmpRoot)).toEqual([]);

    let calls = 0;
    const firstOnly: CopyFileFn = async (src, dest) => {
      if (basename(src) === MAIN && calls++ === 0) return zeroMain(src, dest);
      return cloneFile(src, dest);
    };
    const m2 = track(createSnapshotManager({ sourceDir: source, tmpRoot, retryDelayMs: 1, copyFile: firstOnly }));
    await expect(m2.getDb()).resolves.toBeDefined();
  });

  it('reuses the snapshot within TTL, deletes it when the TTL expires without another call, then rebuilds', async () => {
    const { source, tmpRoot } = setup();
    const m = track(createSnapshotManager({ sourceDir: source, tmpRoot, ttlMs: 50, retryDelayMs: 1 }));
    const a = await m.getDb();
    const b = await m.getDb();
    expect(b).toBe(a);
    expect(snapDirs(tmpRoot)).toHaveLength(1);
    await sleep(120);
    expect(snapDirs(tmpRoot)).toEqual([]);
    const c = await m.getDb();
    expect(c).not.toBe(a);
    expect(c.prepare('SELECT COUNT(*) AS n FROM ZWAMESSAGE').get()).toEqual({ n: 1 });
  });

  it('rebuilds when the wall clock passed the TTL but the timer did not fire (Mac slept)', async () => {
    const { source, tmpRoot } = setup();
    let wallClock = 1_000_000;
    const m = track(
      createSnapshotManager({ sourceDir: source, tmpRoot, ttlMs: 60_000, retryDelayMs: 1, now: () => wallClock }),
    );
    const before = await m.getDb();
    wallClock += 61_000;
    const after = await m.getDb();
    expect(after).not.toBe(before);
    expect(snapDirs(tmpRoot)).toHaveLength(1);
  });

  it('concurrent getDb() calls share one snapshot build', async () => {
    const { source, tmpRoot } = setup();
    const counter = countingCopy();
    const m = track(createSnapshotManager({ sourceDir: source, tmpRoot, retryDelayMs: 1, copyFile: counter.fn }));
    const [a, b] = await Promise.all([m.getDb(), m.getDb()]);
    expect(b).toBe(a);
    expect(counter.mainCopies()).toBe(1);
  });

  it('throws WhatsAppStoreMissingError', async () => {
    const source = mkdtempSync(join(tmpdir(), 'wa-test-empty-'));
    const tmpRoot = mkdtempSync(join(tmpdir(), 'wa-test-tmp-'));
    const m = track(createSnapshotManager({ sourceDir: source, tmpRoot, retryDelayMs: 1 }));
    await expect(m.getDb()).rejects.toMatchObject({ code: ErrorCode.StoreMissing });
    expect(snapDirs(tmpRoot)).toEqual([]);
  });

  it('removes stale wa-snap-* dirs at startup and nothing else', () => {
    const tmpRoot = mkdtempSync(join(tmpdir(), 'wa-test-tmp-'));
    mkdirSync(join(tmpRoot, 'wa-snap-old'));
    writeFileSync(join(tmpRoot, 'wa-snap-old', 'ChatStorage.sqlite'), 'x');
    const tenMinutesAgo = new Date(Date.now() - 10 * 60_000);
    utimesSync(join(tmpRoot, 'wa-snap-old'), tenMinutesAgo, tenMinutesAgo);
    mkdirSync(join(tmpRoot, 'other'));
    track(createSnapshotManager({ sourceDir: tmpRoot, tmpRoot }));
    expect(readdirSync(tmpRoot)).toEqual(['other']);
  });

  it("a second manager's startup keeps another process's live snapshot", async () => {
    const { source, tmpRoot } = setup();
    const a = track(createSnapshotManager({ sourceDir: source, tmpRoot, retryDelayMs: 1 }));
    const db = await a.getDb();
    track(createSnapshotManager({ sourceDir: source, tmpRoot }));
    expect(snapDirs(tmpRoot)).toHaveLength(1);
    expect(db.prepare('SELECT COUNT(*) AS n FROM ZWAMESSAGE').get()).toEqual({ n: 1 });
  });

  it('a snapshot folder removed mid-copy is not reported as store missing', async () => {
    const { source, tmpRoot } = setup();
    const removeDestFirst: CopyFileFn = async (src, dest) => {
      rmSync(dirname(dest), { recursive: true, force: true });
      await cloneFile(src, dest);
    };
    const m = track(createSnapshotManager({ sourceDir: source, tmpRoot, retryDelayMs: 1, copyFile: removeDestFirst }));
    const err: unknown = await m.getDb().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Error);
    expect(err).not.toMatchObject({ code: ErrorCode.StoreMissing });
  });
});
