import { APPLE_EPOCH_OFFSET_S, TIMEZONE } from '../constants.js';

/** `YYYY-MM-DD HH:mm:ss` in TIMEZONE (sv-SE gives ISO-like order). */
const localFormatter = new Intl.DateTimeFormat('sv-SE', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

export const unixMsToLocal = (unixMs: number): string => localFormatter.format(new Date(unixMs));

export const appleSecondsToLocal = (date: number): string =>
  unixMsToLocal((date + APPLE_EPOCH_OFFSET_S) * 1000);
