import type { MessageRow, OutMessage, Page } from '../types.js';
import { encodeCursor } from './cursor.js';
import { envelopeJson } from './envelope.js';
import { appleSecondsToLocal } from './time.js';

/** Bytes as sent: UTF-8 of the escaped JSON, so the cap holds for the tool output too. */
const byteSize = (value: unknown): number => Buffer.byteLength(envelopeJson(value), 'utf8');

const toOut = (r: MessageRow): OutMessage => ({
  id: r.pk,
  time: appleSecondsToLocal(r.date),
  chatId: r.chatId,
  chat: r.chatName,
  chatKind: r.chatKind,
  sender: r.sender,
  text: r.text,
  ...(r.media ? { media: r.media } : {}),
});

const cursorOf = (r: MessageRow): string => encodeCursor({ date: r.date, pk: r.pk });

/** Longest code-point prefix of the message's text that keeps the page within `maxBytes`. */
function truncateToFit(out: OutMessage, cursor: string, maxBytes: number): OutMessage {
  const codePoints = Array.from(out.text);
  const withText = (n: number): OutMessage => ({ ...out, text: codePoints.slice(0, n).join(''), textTruncated: true });
  const fits = (n: number) => byteSize({ messages: [withText(n)], nextCursor: cursor }) <= maxBytes;
  let lo = 0;
  let hi = codePoints.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (fits(mid)) lo = mid;
    else hi = mid - 1;
  }
  return withText(lo);
}

/**
 * Adds messages in order while the page stays within `maxBytes`. Size is
 * checked with the row's own cursor as nextCursor, the longest it can be.
 * A single row larger than the cap is included with its text cut.
 */
export function buildPage(rows: MessageRow[], opts: { maxBytes: number; hasMore: boolean }): Page {
  const messages: OutMessage[] = [];
  let lastIncluded: MessageRow | null = null;
  // Page with nextCursor null; a cursor string costs its extra bytes over "null".
  let size = byteSize({ messages: [], nextCursor: null });
  let cutShort = false;

  for (const row of rows) {
    const out = toOut(row);
    const cursor = cursorOf(row);
    const added = byteSize(out) + (messages.length > 0 ? 1 : 0);
    const cursorBytes = Math.max(0, byteSize(cursor) - byteSize(null));
    if (size + added + cursorBytes <= opts.maxBytes) {
      messages.push(out);
      size += added;
      lastIncluded = row;
      continue;
    }
    if (messages.length === 0) {
      messages.push(truncateToFit(out, cursor, opts.maxBytes));
      lastIncluded = row;
    }
    cutShort = messages.length < rows.length;
    break;
  }

  const more = cutShort || opts.hasMore;
  return { messages, nextCursor: more && lastIncluded ? cursorOf(lastIncluded) : null };
}
