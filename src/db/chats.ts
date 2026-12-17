import type Database from 'better-sqlite3';
import { ambiguousChatError, chatNotFoundError, type ChatCandidate } from '../errors.js';
import { appleSecondsToLocal } from '../format/time.js';
import type { ChatRef } from '../types.js';
import { sessionTypeToKind } from './chatKind.js';
import { normalizeForSearch } from './normalize.js';
import { CHAT_BY_ID_SQL, CHATS_BY_NAME_SQL, LIST_CHATS_SQL } from './sql.js';

interface ChatRow {
  id: number;
  name: string;
  sessionType: number | null;
  last: number | null;
}

const MAX_SUGGESTIONS = 10;
const ALL_DIGITS = /^\d+$/;

const toRef = (r: ChatRow): ChatRef => ({ id: r.id, name: r.name, kind: sessionTypeToKind(r.sessionType) });

const toCandidate = (r: ChatRow): ChatCandidate => ({
  ...toRef(r),
  lastMessageAt: r.last != null && r.last > 0 ? appleSecondsToLocal(r.last) : null,
});

/** Chats newest first; `nameContains` matches through wa_norm. */
export function listChats(db: Database.Database, opts: { nameContains?: string; limit: number }): ChatCandidate[] {
  const q = opts.nameContains === undefined ? null : normalizeForSearch(opts.nameContains);
  return db.prepare<[{ q: string | null; limit: number }], ChatRow>(LIST_CHATS_SQL).all({ q, limit: opts.limit }).map(toCandidate);
}

/**
 * An all-digit string is a chat id; anything else must equal a chat name after
 * normalization. JIDs are not accepted.
 */
export function resolveChat(db: Database.Database, chat: string): ChatRef {
  if (ALL_DIGITS.test(chat)) {
    const row = db.prepare<[{ id: number }], ChatRow>(CHAT_BY_ID_SQL).get({ id: Number(chat) });
    if (!row) throw chatNotFoundError(chat, []);
    return toRef(row);
  }
  const rows = db.prepare<[{ q: string }], ChatRow>(CHATS_BY_NAME_SQL).all({ q: normalizeForSearch(chat) });
  const [only] = rows;
  if (rows.length === 1 && only) return toRef(only);
  if (rows.length > 1) throw ambiguousChatError(chat, rows.map(toCandidate));
  const suggestions = listChats(db, { nameContains: chat, limit: MAX_SUGGESTIONS }).map(({ id, name, kind }) => ({
    id,
    name,
    kind,
  }));
  throw chatNotFoundError(chat, suggestions);
}
