import { afterEach, describe, expect, it } from 'vitest';
import { getHistory, searchMessages } from '../../src/db/messages.js';
import { localDateToAppleSeconds } from '../../src/format/dateInput.js';
import { ChatKind, MediaKind, type ChatRef, type MessageRow } from '../../src/types.js';
import type { FixtureData } from '../fixtures/chatStorageFixture.js';
import { openFixtureDb, type FixtureDb } from '../fixtures/openFixtureDb.js';

let fx: FixtureDb | null = null;
afterEach(() => {
  fx?.dispose();
  fx = null;
});
async function open(data: FixtureData) {
  fx = await openFixtureDb(data);
  return fx.db;
}

const T = 800_000_000;
const ALICE: ChatRef = { id: 1, name: 'Alice', kind: ChatKind.Direct };
const TEAM: ChatRef = { id: 2, name: 'Team', kind: ChatKind.Group };
const BASE_CHATS = [
  { pk: 1, name: 'Alice', sessionType: 0, contactJid: 'a@s' },
  { pk: 2, name: 'Team', sessionType: 1 },
  { pk: 3, name: 'Bob', sessionType: 0, contactJid: 'b@s' },
];
const ids = (rows: MessageRow[]) => rows.map((r) => r.pk);

it('sender resolution', async () => {
  const db = await open({
    chats: BASE_CHATS,
    groupMembers: [
      { pk: 10, contactName: 'Carol', memberJid: 'c@g' },
      { pk: 11, contactName: '', memberJid: 'd@g' },
      { pk: 12, contactName: null, memberJid: 'e@g' },
    ],
    pushNames: [
      { jid: 'd@g', pushName: 'Dave Push' },
      { jid: 'b@s', pushName: 'Bobby Push' },
    ],
    messages: [
      { pk: 1, chat: 1, date: T + 1, text: 'from me', fromMe: true },
      { pk: 2, chat: 2, date: T + 2, text: 'contact name', groupMember: 10 },
      { pk: 3, chat: 2, date: T + 3, text: 'push via member jid', groupMember: 11, fromJid: 'x@g' },
      { pk: 4, chat: 1, date: T + 4, text: 'partner', fromJid: 'a@s' },
      { pk: 5, chat: 2, date: T + 5, text: 'raw jid', groupMember: 12 },
      { pk: 6, chat: 3, date: T + 6, text: 'partner over push', fromJid: 'b@s' },
    ],
  });
  const rows = getHistory(db, { since: 1, includeGroups: true, limit: 10 });
  const sender = Object.fromEntries(rows.map((r) => [r.pk, r.sender]));
  expect(sender).toEqual({ 1: 'me', 2: 'Carol', 3: 'Dave Push', 4: 'Alice', 5: 'e@g', 6: 'Bob' });
});

it('skips rows with ZMESSAGEDATE <= 0 or NULL ZTEXT', async () => {
  const db = await open({
    chats: BASE_CHATS,
    messages: [
      { pk: 1, chat: 1, date: T, text: 'kept' },
      { pk: 2, chat: 1, date: 0, text: 'zero date' },
      { pk: 3, chat: 1, date: -5, text: 'negative date' },
      { pk: 4, chat: 1, date: null, text: 'null date' },
      { pk: 5, chat: 1, date: T + 1, text: null },
    ],
  });
  expect(ids(getHistory(db, { chat: ALICE, includeGroups: false, limit: 10 }))).toEqual([1]);
});

it('pages are disjoint and complete with same-date ties', async () => {
  const dates = [T + 5, T + 3, T + 3, T + 3, T + 2, T + 1, T + 9];
  const db = await open({
    chats: BASE_CHATS,
    messages: dates.map((date, i) => ({ pk: i + 1, chat: 1, date, text: `m${i + 1}` })),
  });
  const seen: number[] = [];
  let before: { date: number; pk: number } | undefined;
  for (let page = 0; page < 5; page++) {
    const rows = getHistory(db, { chat: ALICE, includeGroups: false, before, limit: 3 });
    seen.push(...ids(rows));
    const last = rows.at(-1);
    if (rows.length < 3 || !last) break;
    before = { date: last.date, pk: last.pk };
  }
  expect(seen).toEqual([7, 1, 4, 3, 2, 5, 6]);
});

it('since/until bound history at the Asia/Jerusalem midnight boundary', async () => {
  const since = localDateToAppleSeconds('2026-03-10');
  const until = localDateToAppleSeconds('2026-03-11');
  const db = await open({
    chats: BASE_CHATS,
    messages: [
      { pk: 1, chat: 1, date: since - 1, text: '23:59:59 the day before' },
      { pk: 2, chat: 1, date: since, text: 'midnight' },
      { pk: 3, chat: 1, date: until - 1, text: 'last second' },
      { pk: 4, chat: 1, date: until, text: 'next midnight' },
    ],
  });
  expect(ids(getHistory(db, { chat: ALICE, since, until, includeGroups: false, limit: 10 }))).toEqual([3, 2]);
});

it('without chat, only direct chats unless includeGroups; "other" chats (status, broadcast) never', async () => {
  const db = await open({
    chats: [...BASE_CHATS, { pk: 4, name: 'Status', sessionType: 3 }],
    messages: [
      { pk: 1, chat: 1, date: T + 1, text: 'hello direct' },
      { pk: 2, chat: 2, date: T + 2, text: 'hello group' },
      { pk: 3, chat: 4, date: T + 3, text: 'hello status' },
    ],
  });
  const opts = { since: 1, limit: 10 };
  expect(ids(getHistory(db, { ...opts, includeGroups: false }))).toEqual([1]);
  expect(ids(getHistory(db, { ...opts, includeGroups: true }))).toEqual([2, 1]);
  expect(ids(searchMessages(db, { query: 'hello', includeGroups: false, limit: 10 }))).toEqual([1]);
  expect(ids(searchMessages(db, { query: 'hello', includeGroups: true, limit: 10 }))).toEqual([2, 1]);
  // With chat, include_groups is ignored.
  expect(ids(getHistory(db, { chat: TEAM, includeGroups: false, limit: 10 }))).toEqual([2]);
});

describe('media messages', () => {
  const data: FixtureData = {
    chats: BASE_CHATS,
    messages: [
      { pk: 1, chat: 1, date: T + 1, text: 'plain text' },
      { pk: 2, chat: 1, date: T + 2, text: null, messageType: 1, mediaTitle: 'כיתוב לתמונה' },
      { pk: 3, chat: 1, date: T + 3, text: null, messageType: 3, mediaTitle: null },
      { pk: 4, chat: 1, date: T + 4, text: null, messageType: 15, mediaTitle: '' },
      { pk: 5, chat: 1, date: T + 5, text: null, messageType: 10 },
      { pk: 6, chat: 1, date: T + 6, text: null, messageType: 6 },
    ],
  };

  it('carry their kind and caption; rows without text or a known media kind stay out', async () => {
    const db = await open(data);
    const rows = getHistory(db, { chat: ALICE, includeGroups: false, limit: 10 });
    expect(rows.map(({ pk, media, text }) => ({ pk, media, text }))).toEqual([
      { pk: 4, media: MediaKind.Sticker, text: '' },
      { pk: 3, media: MediaKind.Audio, text: '' },
      { pk: 2, media: MediaKind.Image, text: 'כיתוב לתמונה' },
      { pk: 1, media: null, text: 'plain text' },
    ]);
  });

  it('search matches a caption', async () => {
    const db = await open(data);
    expect(ids(searchMessages(db, { query: 'כיתוב', includeGroups: false, limit: 10 }))).toEqual([2]);
  });
});

describe('search is Hebrew-safe', () => {
  const texts = ['והתוצאות הגיעו', 'שָׁלוֹם לכולם', 'Sale 50% off', '500 items', 'הדיונים נמשכו', 'Plain text'];
  const search = async (query: string) => {
    const db = await open({
      chats: BASE_CHATS,
      messages: texts.map((text, i) => ({ pk: i + 1, chat: 1, date: T + i, text })),
    });
    return ids(searchMessages(db, { query, includeGroups: false, limit: 10 }));
  };

  it('matches inside words', async () => expect(await search('תוצאות')).toEqual([1]));
  it('ignores niqqud', async () => expect(await search('שלום')).toEqual([2]));
  it('ignores direction marks in the query', async () => expect(await search('של\u200Fום')).toEqual([2]));
  it('treats % literally', async () => expect(await search('50%')).toEqual([3]));
  it('folds final letters, so a word finds its plural', async () => expect(await search('דיון')).toEqual([5]));
});

it('text is returned byte-identical to ZTEXT', async () => {
  const text = 'שָׁלוֹם 👋\u200F\nשורה שנייה ✨ <b>&amp;';
  const db = await open({ chats: BASE_CHATS, messages: [{ pk: 1, chat: 1, date: T, text }] });
  expect(getHistory(db, { chat: ALICE, includeGroups: false, limit: 1 })[0]?.text).toBe(text);
});
