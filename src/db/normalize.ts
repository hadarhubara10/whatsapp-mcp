/** Hebrew points and cantillation marks. */
const HEBREW_MARKS = /[\u0591-\u05BD\u05BF\u05C1\u05C2\u05C4\u05C5\u05C7]/g;
/** LRM, RLM, embeddings/overrides and isolates. */
const BIDI_MARKS = /[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;
/** Final letter forms, so a word's ending still matches inside a longer word. */
const FINAL_LETTERS: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' };
const FINAL_LETTER = /[ךםןףץ]/g;

/** Matching key only; output text is never normalized. */
export const normalizeForSearch = (text: string): string =>
  text
    .normalize('NFC')
    .replace(HEBREW_MARKS, '')
    .replace(BIDI_MARKS, '')
    .replace(FINAL_LETTER, (c) => FINAL_LETTERS[c] ?? c)
    .toLocaleLowerCase();

/** SQL function name registered on every snapshot connection. */
export const WA_NORM = 'wa_norm';
