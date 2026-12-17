import { z } from 'zod/v4';
import { DEFAULT_LIMIT, MAX_LIMIT } from '../constants.js';
import { HISTORY_SCOPE_MESSAGE } from '../db/messages.js';
import { isCalendarDate } from '../format/dateInput.js';

const limit = z.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT);
const date = z.string().refine(isCalendarDate, { message: 'Use a real date as YYYY-MM-DD.' });
const includeGroups = z.boolean().default(false);

const windowFields = {
  chat: z.string().min(1).optional(),
  since: date.optional(),
  until: date.optional(),
  include_groups: includeGroups,
  cursor: z.string().optional(),
  limit,
};

/** YYYY-MM-DD strings compare in date order. */
const sinceBeforeUntil = (v: { since?: string; until?: string }): boolean =>
  v.since === undefined || v.until === undefined || v.since < v.until;
const ORDER_MESSAGE = { message: 'since must be before until (until is exclusive).' };

export const listChatsInput = z.object({ name_contains: z.string().min(1).optional(), limit });

export const getHistoryInput = z
  .object(windowFields)
  .refine((v) => v.chat !== undefined || v.since !== undefined, { message: HISTORY_SCOPE_MESSAGE })
  .refine(sinceBeforeUntil, ORDER_MESSAGE);

export const searchMessagesInput = z
  .object({ query: z.string().min(2), ...windowFields })
  .refine(sinceBeforeUntil, ORDER_MESSAGE);

export type WindowInput = z.infer<typeof getHistoryInput>;
