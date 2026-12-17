import type { ChatRef } from './types.js';

export enum ErrorCode {
  StoreMissing = 'store_missing',
  SnapshotCorrupt = 'snapshot_corrupt',
  ChatNotFound = 'chat_not_found',
  AmbiguousChat = 'ambiguous_chat',
  InvalidCursor = 'invalid_cursor',
}

export type ChatCandidate = ChatRef & { lastMessageAt: string | null };

interface ErrorDetails {
  [ErrorCode.StoreMissing]: Record<never, never>;
  [ErrorCode.SnapshotCorrupt]: { detail: string };
  [ErrorCode.ChatNotFound]: { query: string; suggestions: ChatRef[] };
  [ErrorCode.AmbiguousChat]: { query: string; candidates: ChatCandidate[] };
  [ErrorCode.InvalidCursor]: { cursor: string };
}

/** A built-in Error tagged with a code and that code's details. */
export type WaError<C extends ErrorCode = ErrorCode> = Error & { code: C } & ErrorDetails[C];

const waError = <C extends ErrorCode>(code: C, message: string, details: ErrorDetails[C]): WaError<C> =>
  Object.assign(new Error(message), { code }, details);

export const isWaError = <C extends ErrorCode>(err: unknown, code: C): err is WaError<C> =>
  err instanceof Error && 'code' in err && err.code === code;

export const storeMissingError = (): WaError<ErrorCode.StoreMissing> =>
  waError(
    ErrorCode.StoreMissing,
    'WhatsApp store not found: WhatsApp may be logged out or its data was removed.',
    {},
  );

export const snapshotCorruptError = (detail: string): WaError<ErrorCode.SnapshotCorrupt> =>
  waError(
    ErrorCode.SnapshotCorrupt,
    `The WhatsApp snapshot failed its integrity check twice (${detail}).`,
    { detail },
  );

export const chatNotFoundError = (query: string, suggestions: ChatRef[]): WaError<ErrorCode.ChatNotFound> =>
  waError(ErrorCode.ChatNotFound, `No chat named "${query}".`, { query, suggestions });

export const ambiguousChatError = (
  query: string,
  candidates: ChatCandidate[],
): WaError<ErrorCode.AmbiguousChat> =>
  waError(ErrorCode.AmbiguousChat, `More than one chat is named "${query}".`, { query, candidates });

export const invalidCursorError = (cursor: string): WaError<ErrorCode.InvalidCursor> =>
  waError(ErrorCode.InvalidCursor, `Invalid cursor "${cursor}".`, { cursor });
