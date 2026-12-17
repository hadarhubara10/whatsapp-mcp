import { afterEach, expect, it } from 'vitest';
import type { Page } from '../../src/types.js';
import { linkClient, type LinkedClient } from '../fixtures/linkedClient.js';

let linked: LinkedClient | null = null;
afterEach(async () => {
  await linked?.close();
  linked = null;
});

const ENVELOPE = /^<untrusted_whatsapp_data note="[^"]+">\n(.*)\n<\/untrusted_whatsapp_data>$/s;

function textOf(result: { content?: unknown }): string {
  const [first] = (result.content ?? []) as Array<{ type: string; text?: string }>;
  return first?.text ?? '';
}

it('get_history pages through the client', async () => {
  linked = await linkClient({
    chats: [{ pk: 1, name: 'Alice', sessionType: 0 }],
    messages: [1, 2, 3, 4, 5].map((i) => ({ pk: i, chat: 1, date: 800_000_000 + i, text: `m${i}` })),
  });
  const seen: number[] = [];
  const sizes: number[] = [];
  let cursor: string | null | undefined;
  for (let i = 0; i < 4; i++) {
    const result = await linked.client.callTool({
      name: 'get_history',
      arguments: { chat: 'Alice', limit: 2, ...(cursor ? { cursor } : {}) },
    });
    expect(result.isError).toBeFalsy();
    const match = ENVELOPE.exec(textOf(result));
    expect(match).not.toBeNull();
    const page = JSON.parse(match?.[1] ?? '') as Page;
    seen.push(...page.messages.map((m) => m.id));
    sizes.push(page.messages.length);
    cursor = page.nextCursor;
    if (!cursor) break;
  }
  expect(sizes).toEqual([2, 2, 1]);
  expect(seen).toEqual([5, 4, 3, 2, 1]);
  expect(cursor).toBeNull();
});

it('a media message reaches the client with its kind and caption', async () => {
  linked = await linkClient({
    chats: [{ pk: 1, name: 'Alice', sessionType: 0 }],
    messages: [
      { pk: 1, chat: 1, date: 800_000_001, text: 'hi' },
      { pk: 2, chat: 1, date: 800_000_002, text: null, messageType: 2, mediaTitle: 'clip' },
    ],
  });
  const result = await linked.client.callTool({ name: 'get_history', arguments: { chat: 'Alice' } });
  const page = JSON.parse(ENVELOPE.exec(textOf(result))?.[1] ?? '') as Page;
  expect(page.messages.map(({ id, media, text }) => ({ id, media, text }))).toEqual([
    { id: 2, media: 'video', text: 'clip' },
    { id: 1, media: undefined, text: 'hi' },
  ]);
  expect('media' in (page.messages[1] ?? {})).toBe(false);
});

it('an unknown chat returns isError pointing to list_chats', async () => {
  linked = await linkClient({ chats: [{ pk: 1, name: 'Alice', sessionType: 0 }] });
  const result = await linked.client.callTool({ name: 'get_history', arguments: { chat: 'Nobody' } });
  expect(result.isError).toBe(true);
  expect(textOf(result)).toContain('list_chats');
});
