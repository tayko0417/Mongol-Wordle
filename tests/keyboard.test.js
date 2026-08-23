/* ============================================================
   buildDailyKeyboard() — өдрийн үг БҮРД шалгана
   Node/Vitest дээр шууд ажиллана: DOM, jsdom шаардахгүй.
   Үгийн сангийн тоог хатуу бичээгүй тул шинэ үг нэмэхэд
   автоматаар хамрагдана.
   ============================================================ */

import { describe, expect, test } from 'vitest';

import {
  DAILY_WORDS,
  EXTRA_GUESSES
} from '../words.js';

import {
  ALPHABET,
  KB_SIZE,
  buildDailyKeyboard,
  wordMask
} from '../logic.js';

/* ------------------------------------------------------------
   Толийг app.js-тэй ЯГ ИЖИЛ аргаар барина.
   Анхаар: logic.js нь `dict.freq[ch]` гэж индексэлдэг тул freq нь
   энгийн объект байх ЁСТОЙ — Map бол `undefined` буцааж, оноог
   NaN болгож эвдэнэ.
   ------------------------------------------------------------ */
function buildDict() {
  // app.js: const DICT_WORDS = Array.from(VALID_GUESSES)
  const dictionaryWords = [...new Set([...DAILY_WORDS, ...EXTRA_GUESSES])];

  // app.js: үг бүрд үсэг НЭГ УДАА тоологдоно (тэмдэгтийн нийт давтамж биш)
  const freq = {};
  for (const ch of ALPHABET) freq[ch] = 0;
  for (const word of dictionaryWords) {
    for (const ch of new Set([...word])) {
      if (ch in freq) freq[ch]++;
    }
  }

  const masks = dictionaryWords.map((word) => wordMask(word));
  const maxFreq = Math.max(...Object.values(freq), 1);

  return { masks, freq, maxFreq };
}

// Мөр бүрд байх ёстой эгшгүүд
const VOWELS = new Set([...'аеёиоөуүыэюя']);

describe('buildDailyKeyboard', () => {
  test('produces a valid deterministic KB_SIZE-key keyboard for every DAILY_WORDS answer', () => {
    const dict = buildDict();

    expect(DAILY_WORDS.length, 'DAILY_WORDS must not be empty').toBeGreaterThan(0);

    for (const [gameNo, answer] of DAILY_WORDS.entries()) {
      const kb = buildDailyKeyboard(answer, gameNo, dict);

      // --- товчны тоо ба давхардал ---
      expect(
        kb.letters,
        `Keyboard for "${answer}" has the wrong number of keys`
      ).toHaveLength(KB_SIZE);

      expect(
        new Set(kb.letters).size,
        `Keyboard for "${answer}" contains duplicate letters`
      ).toBe(KB_SIZE);

      // --- шийдэгдэх эсэх: хариултын үсэг бүр гар дээр байх ЁСТОЙ ---
      for (const letter of new Set([...answer])) {
        expect(
          kb.letters,
          `UNSOLVABLE PUZZLE: answer "${answer}" is missing keyboard letter "${letter}"`
        ).toContain(letter);
      }

      // --- бичих боломжтой үгийн тоо ---
      expect(
        kb.playable,
        `Keyboard for "${answer}" has only ${kb.playable} playable words`
      ).toBeGreaterThanOrEqual(25);

      // --- мөрийн бүтэц ---
      expect(
        kb.rows,
        `Keyboard for "${answer}" must have exactly 3 rows`
      ).toHaveLength(3);

      expect(kb.rows[0], `Row 1 of "${answer}" must have 8 keys`).toHaveLength(8);
      expect(kb.rows[1], `Row 2 of "${answer}" must have 8 keys`).toHaveLength(8);
      expect(kb.rows[2], `Row 3 of "${answer}" must have 7 keys`).toHaveLength(7);

      expect(
        kb.rows.flat(),
        `Keyboard row layout does not match letters for "${answer}"`
      ).toEqual(kb.letters);

      // --- мөр бүрд дор хаяж нэг эгшиг ---
      kb.rows.forEach((row, rowIndex) => {
        expect(
          row.some((letter) => VOWELS.has(letter)),
          `Keyboard for "${answer}" has no vowel in row ${rowIndex + 1}`
        ).toBe(true);
      });

      // --- тогтмол байдал: ижил (answer, gameNo, dict) → ижил эрэмбэ ---
      const second = buildDailyKeyboard(answer, gameNo, dict);
      expect(
        second.letters,
        `Keyboard is not deterministic for "${answer}" on game ${gameNo}`
      ).toEqual(kb.letters);
    }
  });
});
