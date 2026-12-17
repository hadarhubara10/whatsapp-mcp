import { expect, it } from 'vitest';
import { isCalendarDate, localDateToAppleSeconds } from '../../src/format/dateInput.js';
import { appleSecondsToLocal } from '../../src/format/time.js';

it('localDateToAppleSeconds gives local midnight for every day of 2026, with exactly one 23-hour and one 25-hour day', () => {
  const days: string[] = [];
  for (let d = new Date(Date.UTC(2026, 0, 1)); d.getUTCFullYear() < 2027; d.setUTCDate(d.getUTCDate() + 1)) {
    days.push(d.toISOString().slice(0, 10));
  }
  days.push('2027-01-01');
  expect(days).toHaveLength(366);

  const seconds = days.map(localDateToAppleSeconds);
  days.forEach((ymd, i) => expect(appleSecondsToLocal(seconds[i] ?? NaN)).toBe(`${ymd} 00:00:00`));

  const lengths = seconds.slice(1).map((s, i) => s - (seconds[i] ?? NaN));
  expect(lengths.filter((l) => l === 82_800)).toHaveLength(1);
  expect(lengths.filter((l) => l === 90_000)).toHaveLength(1);
  expect(lengths.filter((l) => l === 86_400)).toHaveLength(363);
});

it('isCalendarDate rejects 2026-02-30 and accepts 2028-02-29', () => {
  expect(isCalendarDate('2026-02-30')).toBe(false);
  expect(isCalendarDate('2028-02-29')).toBe(true);
});
