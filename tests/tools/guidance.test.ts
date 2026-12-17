import { expect, it } from 'vitest';
import { TOOL_DESCRIPTIONS } from '../../src/tools/descriptions.js';
import { SERVER_INSTRUCTIONS } from '../../src/tools/instructions.js';
import { linkClient } from '../fixtures/linkedClient.js';

it('guidance stays small', () => {
  expect(SERVER_INSTRUCTIONS.split(/\s+/).filter(Boolean).length).toBeLessThan(150);
  for (const description of Object.values(TOOL_DESCRIPTIONS)) {
    expect(description.length).toBeLessThan(450);
  }
});

it('client receives the instructions', async () => {
  const linked = await linkClient({ chats: [] });
  try {
    expect(linked.client.getInstructions()).toBe(SERVER_INSTRUCTIONS);
  } finally {
    await linked.close();
  }
});
