import { expect, it } from 'vitest';
import { getHistoryInput, searchMessagesInput } from '../../src/tools/schemas.js';

it('get_history rejects input without chat and since', () => {
  const result = getHistoryInput.safeParse({ until: '2026-03-01' });
  expect(result.success).toBe(false);
  expect(result.error?.issues.map((i) => i.message)).toContain(
    'get_history needs chat or since; there is no all-chats history.',
  );
  expect(getHistoryInput.safeParse({ since: '2026-03-01' }).success).toBe(true);
  expect(getHistoryInput.safeParse({ chat: 'Alice' }).success).toBe(true);
});

it('dates must exist and since must be before until', () => {
  expect(getHistoryInput.safeParse({ since: '2026-02-30' }).success).toBe(false);
  expect(getHistoryInput.safeParse({ since: '2026-03-01', until: '2026-03-01' }).success).toBe(false);
  expect(searchMessagesInput.safeParse({ query: 'hi', since: '2026-03-02', until: '2026-03-01' }).success).toBe(false);
  expect(getHistoryInput.safeParse({ since: '2026-02-28', until: '2026-03-01' }).success).toBe(true);
});
