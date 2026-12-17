import Database from 'better-sqlite3';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { getStatus } from '../../src/status/getStatus.js';
import { createFixtureStore } from '../fixtures/chatStorageFixture.js';

const localFmt = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Jerusalem',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

it('getStatus counts only text messages with date > 0 and reports the newest as local time', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'wa-test-status-'));
  createFixtureStore(dir, {
    chats: [
      { pk: 1, name: 'Alice', sessionType: 0 },
      { pk: 2, name: 'Group', sessionType: 1 },
    ],
    messages: [
      { pk: 1, chat: 1, date: 787_000_000, text: 'newest text' },
      { pk: 2, chat: 1, date: 786_000_000, text: 'older text' },
      { pk: 3, chat: 1, date: 0, text: 'dateless' },
      // Newer than every text row, but has no text: must not count or win.
      { pk: 4, chat: 2, date: 790_000_000, text: null },
    ],
  });
  const db = new Database(join(dir, 'ChatStorage.sqlite'), { readonly: true });
  const takenAt = Date.UTC(2026, 0, 15, 10, 0, 0);

  const status = await getStatus(db, takenAt, async () => true);

  const expectedLatest = localFmt.format(new Date((787_000_000 + 978_307_200) * 1000));
  expect(expectedLatest.startsWith('2025-12-09 ')).toBe(true);
  expect(status).toEqual({
    snapshotTakenAt: '2026-01-15 12:00:00',
    latestMessageAt: expectedLatest,
    whatsappRunning: true,
    chats: 2,
    textMessages: 2,
  });
  db.close();
});
