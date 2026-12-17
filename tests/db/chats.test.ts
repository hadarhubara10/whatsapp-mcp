import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { listChats, resolveChat } from '../../src/db/chats.js';
import { ErrorCode } from '../../src/errors.js';
import { ChatKind } from '../../src/types.js';
import { openFixtureDb, type FixtureDb } from '../fixtures/openFixtureDb.js';

let fx: FixtureDb;
beforeAll(async () => {
  fx = await openFixtureDb({
    chats: [
      { pk: 1, name: 'Alice Cohen', sessionType: 0, lastMessageDate: 800_000_100 },
      { pk: 2, name: 'משפחה 👨‍👩‍👧\u200F', sessionType: 1, lastMessageDate: 800_000_500 },
      { pk: 3, name: 'קבוצת הדִּיּוּנִים', sessionType: 1, lastMessageDate: 800_000_300 },
      { pk: 4, name: 'Dana', sessionType: 0, lastMessageDate: 800_000_200 },
      { pk: 5, name: 'Dana', sessionType: 0, lastMessageDate: 800_000_400 },
      { pk: 6, name: 'דיון צדדי', sessionType: 3, lastMessageDate: null },
    ],
  });
});
afterAll(() => fx.dispose());

describe('resolveChat', () => {
  it('resolves a numeric id', () => {
    expect(resolveChat(fx.db, '4')).toEqual({ id: 4, name: 'Dana', kind: ChatKind.Direct });
  });

  it('resolves a name with emoji and an RTL mark, without the mark', () => {
    expect(resolveChat(fx.db, 'משפחה 👨‍👩‍👧')).toMatchObject({ id: 2, kind: ChatKind.Group });
  });

  it('resolves a Hebrew name typed without niqqud', () => {
    expect(resolveChat(fx.db, 'קבוצת הדיונים')).toMatchObject({ id: 3 });
  });

  it('matches Latin case-insensitively', () => {
    expect(resolveChat(fx.db, 'alice COHEN')).toMatchObject({ id: 1, name: 'Alice Cohen' });
  });

  it('two chats with the same name throw AmbiguousChat with both ids', () => {
    expect(() => resolveChat(fx.db, 'Dana')).toThrow(
      expect.objectContaining({
        code: ErrorCode.AmbiguousChat,
        candidates: [
          expect.objectContaining({ id: 5, kind: ChatKind.Direct, lastMessageAt: expect.any(String) }),
          expect.objectContaining({ id: 4, kind: ChatKind.Direct, lastMessageAt: expect.any(String) }),
        ],
      }),
    );
  });

  it('an unknown name throws ChatNotFound with instr suggestions', () => {
    expect(() => resolveChat(fx.db, 'דיון')).toThrow(
      expect.objectContaining({
        code: ErrorCode.ChatNotFound,
        suggestions: [expect.objectContaining({ id: 3 }), expect.objectContaining({ id: 6, kind: ChatKind.Other })],
      }),
    );
  });
});

it('listChats nameContains matches Hebrew ignoring niqqud and respects limit', () => {
  expect(listChats(fx.db, { nameContains: 'דיונים', limit: 20 }).map((c) => c.id)).toEqual([3]);
  const all = listChats(fx.db, { limit: 3 });
  expect(all.map((c) => c.id)).toEqual([2, 5, 3]);
  expect(all[0]).toMatchObject({ name: 'משפחה 👨‍👩‍👧\u200F', kind: ChatKind.Group });
});
