import { APPLE_EPOCH_OFFSET_S } from '../constants.js';
import { unixMsToLocal } from './time.js';

const YMD = /^(\d{4})-(\d{2})-(\d{2})$/;
const LOCAL = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;

const parseYmd = (ymd: string): [number, number, number] | null => {
  const m = YMD.exec(ymd);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
};

/** The pattern matches and the date exists (2026-02-30 does not). */
export function isCalendarDate(ymd: string): boolean {
  const parts = parseYmd(ymd);
  if (!parts) return false;
  const [y, mo, d] = parts;
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

/** TIMEZONE's offset from UTC, in ms, at a given instant. */
function zoneOffsetMs(unixMs: number): number {
  const m = LOCAL.exec(unixMsToLocal(unixMs));
  if (!m) throw new Error('unexpected local time format');
  const wall = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6]));
  return wall - Math.floor(unixMs / 1000) * 1000;
}

/**
 * `YYYY-MM-DD` read as 00:00 in TIMEZONE, as Apple seconds. Two passes: the
 * offset at the first guess can differ from the offset at local midnight on
 * a daylight-saving day.
 */
export function localDateToAppleSeconds(ymd: string): number {
  const parts = parseYmd(ymd);
  if (!parts) throw new Error(`not a YYYY-MM-DD date: ${ymd}`);
  const [y, mo, d] = parts;
  const wallMidnight = Date.UTC(y, mo - 1, d);
  let unixMs = wallMidnight - zoneOffsetMs(wallMidnight);
  unixMs = wallMidnight - zoneOffsetMs(unixMs);
  return unixMs / 1000 - APPLE_EPOCH_OFFSET_S;
}
