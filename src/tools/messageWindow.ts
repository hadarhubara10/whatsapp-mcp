import type Database from 'better-sqlite3';
import { MAX_PAYLOAD_BYTES } from '../constants.js';
import { resolveChat } from '../db/chats.js';
import type { MessageWindow } from '../db/messages.js';
import { decodeCursor } from '../format/cursor.js';
import { localDateToAppleSeconds } from '../format/dateInput.js';
import { buildPage } from '../format/page.js';
import type { MessageRow, Page } from '../types.js';
import type { WindowInput } from './schemas.js';

/**
 * Tool input → query window. Fetches one row beyond `limit` so the page knows
 * whether more rows match.
 */
export const toWindow = (db: Database.Database, input: WindowInput): MessageWindow => ({
  chat: input.chat === undefined ? undefined : resolveChat(db, input.chat),
  since: input.since === undefined ? undefined : localDateToAppleSeconds(input.since),
  until: input.until === undefined ? undefined : localDateToAppleSeconds(input.until),
  includeGroups: input.include_groups,
  before: input.cursor === undefined ? undefined : decodeCursor(input.cursor),
  limit: input.limit + 1,
});

export const toPage = (rows: MessageRow[], limit: number): Page =>
  buildPage(rows.slice(0, limit), { maxBytes: MAX_PAYLOAD_BYTES, hasMore: rows.length > limit });
