import { describe, expect, it } from 'vitest';
import { encodeCursor } from '../../src/format/cursor.js';
import { buildPage } from '../../src/format/page.js';
import { ChatKind, type MessageRow } from '../../src/types.js';

const CAP = 32_768;
const row = (pk: number, text: string): MessageRow => ({
  pk,
  date: 800_000_000 - pk,
  chatId: 1,
  chatName: 'צ׳אט',
  chatKind: ChatKind.Direct,
  sender: 'me',
  text,
  media: null,
});
const bytes = (v: unknown) => Buffer.byteLength(JSON.stringify(v), 'utf8');
const cursorOf = (r: MessageRow) => encodeCursor({ date: r.date, pk: r.pk });

describe('buildPage', () => {
  it('stops before 32,768 bytes with multi-byte Hebrew and sets nextCursor', () => {
    const rows = Array.from({ length: 100 }, (_, i) => row(i + 1, 'ש'.repeat(300)));
    const page = buildPage(rows, { maxBytes: CAP, hasMore: false });

    expect(bytes(page)).toBeLessThanOrEqual(CAP);
    expect(page.messages.length).toBeGreaterThan(0);
    expect(page.messages.length).toBeLessThan(100);
    const last = rows[page.messages.length - 1];
    expect(last).toBeDefined();
    expect(page.nextCursor).toBe(cursorOf(last!));
    expect(page.messages.every((m) => m.textTruncated === undefined)).toBe(true);
  });

  it('fills the page exactly: within the cap, and one more message would not fit', () => {
    for (let len = 290; len <= 310; len++) {
      const rows = Array.from({ length: 100 }, (_, i) => row(i + 1, 'ש'.repeat(len)));
      const page = buildPage(rows, { maxBytes: CAP, hasMore: false });
      const next = buildPage(rows.slice(0, page.messages.length + 1), { maxBytes: Infinity, hasMore: true });
      expect(bytes(page)).toBeLessThanOrEqual(CAP);
      expect(bytes(next)).toBeGreaterThan(CAP);
    }
  });

  it('one oversized message is cut on a code-point boundary', () => {
    const text = '😀שָׁלוֹם👨‍👩‍👧'.repeat(10_000);
    expect(Buffer.byteLength(text)).toBeGreaterThan(100_000);
    const page = buildPage([row(1, text)], { maxBytes: CAP, hasMore: false });

    expect(page.messages).toHaveLength(1);
    const [m] = page.messages;
    expect(m?.textTruncated).toBe(true);
    expect(m?.text).not.toContain('\uFFFD');
    expect(text.startsWith(m?.text ?? 'x')).toBe(true);
    expect(bytes(page)).toBeLessThanOrEqual(CAP);
    expect(bytes(page)).toBeGreaterThan(CAP - 64);
  });

  it('nextCursor follows hasMore when everything fits', () => {
    const rows = [row(1, 'a'), row(2, 'b')];
    expect(buildPage(rows, { maxBytes: CAP, hasMore: true }).nextCursor).toBe(cursorOf(rows[1]!));
    expect(buildPage(rows, { maxBytes: CAP, hasMore: false }).nextCursor).toBeNull();
  });
});
