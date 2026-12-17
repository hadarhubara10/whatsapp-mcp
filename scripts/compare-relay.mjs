#!/usr/bin/env node
// Relay fidelity check (plan Task 7 step 2). Compares the JSON inside the
// envelope that Duet received with the newest get_history tool_result in the
// whatsapp Remote Control session transcript. Prints metrics only, never text.
//
// Usage: node scripts/compare-relay.mjs <duet-reply-file>
import { readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

const OPEN = '<untrusted_whatsapp_data';
const CLOSE = '</untrusted_whatsapp_data>';
const TOOL = 'mcp__whatsapp__get_history';
const transcriptDir = join(homedir(), '.claude-whatsapp', 'projects', `-Users-${process.env.USER}-whatsapp-rc`);

/** JSON between the envelope tags. Uses the last closing tag, in case a relay unescaped `\u003c`. */
function envelopePayload(text, label) {
  const start = text.indexOf(OPEN);
  const end = text.lastIndexOf(CLOSE);
  if (start < 0 || end < 0) throw new Error(`${label}: no envelope found`);
  const body = text.slice(text.indexOf('>', start) + 1, end).trim();
  try {
    return JSON.parse(body);
  } catch (err) {
    // V8 parse errors quote the input; report the position only, never text.
    const position = /position (\d+)/.exec(String(err))?.[1] ?? '?';
    console.log(`${label}: INVALID JSON at position ${position} of ${body.length} chars`);
    process.exit(1);
  }
}

function toolResultText(content) {
  return typeof content === 'string' ? content : content.map((c) => c.text ?? '').join('');
}

/** Newest get_history result written by a Remote Control session. */
function sessionResult() {
  let best = null;
  for (const file of readdirSync(transcriptDir).filter((f) => f.endsWith('.jsonl'))) {
    const records = readFileSync(join(transcriptDir, file), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
    const calls = new Map();
    for (const r of records) {
      if (r.entrypoint !== 'remote-control' || !Array.isArray(r.message?.content)) continue;
      for (const c of r.message.content) {
        if (c.type === 'tool_use' && c.name === TOOL) calls.set(c.id, r.timestamp);
        if (c.type === 'tool_result' && calls.has(c.tool_use_id) && (!best || r.timestamp > best.timestamp)) {
          best = { timestamp: r.timestamp, text: toolResultText(c.content) };
        }
      }
    }
  }
  if (!best) throw new Error('no get_history result from a Remote Control session found');
  return best;
}

const duetFile = process.argv[2];
if (!duetFile) {
  console.error('usage: node scripts/compare-relay.mjs <duet-reply-file>');
  process.exit(2);
}

const session = sessionResult();
const expected = envelopePayload(session.text, 'session');
const received = envelopePayload(readFileSync(duetFile, 'utf8'), 'duet');

const byId = (page) => new Map((page.messages ?? []).map((m) => [m.id, m]));
const want = byId(expected);
const got = byId(received);
const ids = new Set([...want.keys(), ...got.keys()]);
const differing = [...ids].filter((id) => !isDeepStrictEqual(want.get(id), got.get(id))).length;
const texts = (expected.messages ?? []).map((m) => m.text);

console.log(`session result: ${session.timestamp}, messages: expected ${want.size}, received ${got.size}`);
console.log(isDeepStrictEqual(expected, received) ? 'EQUAL' : `NOT EQUAL: ${differing} differing message ids, nextCursor equal: ${expected.nextCursor === received.nextCursor}`);
console.log(`page has Hebrew: ${texts.some((t) => /[\u0590-\u05FF]/.test(t))}`);
console.log(`page has a message over 1,000 chars: ${texts.some((t) => t.length > 1000)}`);
console.log(`page has a multi-line message: ${texts.some((t) => t.includes('\n'))}`);
