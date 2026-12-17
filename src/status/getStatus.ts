import type Database from 'better-sqlite3';
import { STATUS_SQL } from '../db/sql.js';
import { appleSecondsToLocal, unixMsToLocal } from '../format/time.js';
import type { StatusReport } from '../types.js';

interface StatusRow {
  chats: number;
  textMessages: number;
  latest: number | null;
}

/** Queries first (synchronously), then awaits the process check. */
export async function getStatus(
  db: Database.Database,
  takenAtMs: number,
  isRunning: () => Promise<boolean>,
): Promise<StatusReport> {
  const row = db.prepare<[], StatusRow>(STATUS_SQL).get();
  const whatsappRunning = await isRunning();
  return {
    snapshotTakenAt: unixMsToLocal(takenAtMs),
    latestMessageAt: row?.latest == null ? null : appleSecondsToLocal(row.latest),
    whatsappRunning,
    chats: row?.chats ?? 0,
    textMessages: row?.textMessages ?? 0,
  };
}
