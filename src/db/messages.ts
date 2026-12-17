import type Database from 'better-sqlite3';
import type { ChatRef, Cursor, MessageRow } from '../types.js';
import { sessionTypeToKind } from './chatKind.js';
import { mediaKindOf } from './mediaKind.js';
import { normalizeForSearch } from './normalize.js';
import { FILTER, messagesSql } from './sql.js';

export const HISTORY_SCOPE_MESSAGE = 'get_history needs chat or since; there is no all-chats history.';

/** `since`/`until` are Apple seconds; `until` is exclusive. */
export interface MessageWindow {
  chat?: ChatRef;
  since?: number;
  until?: number;
  includeGroups: boolean;
  before?: Cursor;
  limit: number;
}

interface RawRow extends Omit<MessageRow, 'chatKind' | 'media'> {
  sessionType: number | null;
  messageType: number | null;
}

type Params = Record<string, string | number>;

function runQuery(db: Database.Database, opts: MessageWindow, extra: { where: string; params: Params }[]): MessageRow[] {
  const where: string[] = [];
  const params: Params = { limit: opts.limit };
  if (opts.chat) {
    where.push(FILTER.chat);
    params.chatId = opts.chat.id;
  } else {
    where.push(opts.includeGroups ? FILTER.directOrGroup : FILTER.directOnly);
  }
  if (opts.since !== undefined) {
    where.push(FILTER.since);
    params.since = opts.since;
  }
  if (opts.until !== undefined) {
    where.push(FILTER.until);
    params.until = opts.until;
  }
  if (opts.before) {
    where.push(FILTER.before);
    params.beforeDate = opts.before.date;
    params.beforePk = opts.before.pk;
  }
  for (const e of extra) {
    where.push(e.where);
    Object.assign(params, e.params);
  }
  return db
    .prepare<[Params], RawRow>(messagesSql(where))
    .all(params)
    .map(({ sessionType, messageType, ...row }) => ({
      ...row,
      chatKind: sessionTypeToKind(sessionType),
      media: mediaKindOf(messageType),
    }));
}

/** Messages of one chat and/or a date range, newest first. */
export function getHistory(db: Database.Database, opts: MessageWindow): MessageRow[] {
  if (!opts.chat && opts.since === undefined) throw new Error(HISTORY_SCOPE_MESSAGE);
  return runQuery(db, opts, []);
}

/** Messages whose normalized text contains the normalized query, newest first. */
export function searchMessages(db: Database.Database, opts: MessageWindow & { query: string }): MessageRow[] {
  return runQuery(db, opts, [{ where: FILTER.text, params: { q: normalizeForSearch(opts.query) } }]);
}
