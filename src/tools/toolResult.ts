import type { CallToolResult } from '@modelcontextprotocol/server';
import { ErrorCode, isWaError } from '../errors.js';
import { wrapEnvelope } from '../format/envelope.js';
import { ToolName } from './descriptions.js';

const text = (body: string): CallToolResult['content'] => [{ type: 'text', text: body }];

export const toolOk = (payload: unknown): CallToolResult => ({ content: text(wrapEnvelope(payload)) });

/**
 * One-line reason plus a next step. Chat names come from other people, so
 * suggestions and candidates go inside the untrusted-data envelope.
 */
function describeError(err: unknown): string {
  if (isWaError(err, ErrorCode.StoreMissing)) {
    return `${err.message} Next: open WhatsApp on the Mac, make sure it is logged in, then retry.`;
  }
  if (isWaError(err, ErrorCode.SnapshotCorrupt)) {
    return `${err.message} Next: retry in a few seconds.`;
  }
  if (isWaError(err, ErrorCode.ChatNotFound)) {
    const head = `${err.message} Next: call ${ToolName.ListChats} with name_contains to find the chat, then pass its id.`;
    if (err.suggestions.length === 0) return head;
    return `${head}\n${wrapEnvelope({ suggestions: err.suggestions })}`;
  }
  if (isWaError(err, ErrorCode.AmbiguousChat)) {
    const candidates = err.candidates.map(({ id, kind, lastMessageAt, name }) => ({ id, kind, lastMessageAt, name }));
    return `${err.message} Next: pass one of these ids as chat.\n${wrapEnvelope({ candidates })}`;
  }
  if (isWaError(err, ErrorCode.InvalidCursor)) {
    return `${err.message} Next: pass nextCursor exactly as returned, or omit cursor to start over.`;
  }
  return err instanceof Error ? err.message : String(err);
}

export const toolError = (err: unknown): CallToolResult => ({ isError: true, content: text(describeError(err)) });

/** Runs a tool body and turns its result or error into a tool result. */
export async function runTool(body: () => Promise<unknown> | unknown): Promise<CallToolResult> {
  try {
    return toolOk(await body());
  } catch (err) {
    return toolError(err);
  }
}
