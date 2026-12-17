import { invalidCursorError } from '../errors.js';
import type { Cursor } from '../types.js';

const CURSOR = /^(-?\d+(?:\.\d+)?)_(\d+)$/;

export const encodeCursor = (c: Cursor): string => `${c.date}_${c.pk}`;

export function decodeCursor(s: string): Cursor {
  const m = CURSOR.exec(s);
  if (!m) throw invalidCursorError(s);
  return { date: Number(m[1]), pk: Number(m[2]) };
}
