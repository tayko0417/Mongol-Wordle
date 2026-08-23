/* ============================================================
   words.js — өгөгдлийн бүрэн бүтэн байдлын шалгалт
   Ирээдүйн буруу засвар тоглоомыг чимээгүй эвдэхээс сэргийлнэ.
   Node/Vitest дээр шууд ажиллана — DOM, jsdom шаардахгүй.
   Үгийн тоог хатуу бичээгүй тул шинэ үг нэмэхэд хэвээр ажиллана.

   Загвар: алдаатай зүйлсийг ЦУГЛУУЛААД массив хоосон эсэхийг шалгана.
   Ингэснээр Vitest эхний алдаа дээр зогсохгүй, БҮХ асуудлыг нэг дор хэвлэнэ.
   ============================================================ */

import { describe, expect, test } from 'vitest';

import {
  DAILY_WORDS,
  EXTRA_GUESSES,
  DEFINITIONS,
  FACTS
} from '../words.js';

import { ALPHABET } from '../logic.js';

const WORD_CODE_POINTS = 5;

describe('word data integrity', () => {
  test('every DAILY_WORDS entry has exactly 5 Unicode code points', () => {
    const offenders = [];

    for (const word of DAILY_WORDS) {
      const length = [...word].length;      // code points, not UTF-16 units
      if (length !== WORD_CODE_POINTS) {
        offenders.push(`DAILY_WORDS: "${word}" has ${length} code points`);
      }
    }

    expect(offenders, `Invalid word lengths:\n${offenders.join('\n')}`).toEqual([]);
  });

  test('every EXTRA_GUESSES entry has exactly 5 Unicode code points', () => {
    const offenders = [];

    for (const word of EXTRA_GUESSES) {
      const length = [...word].length;
      if (length !== WORD_CODE_POINTS) {
        offenders.push(`EXTRA_GUESSES: "${word}" has ${length} code points`);
      }
    }

    expect(offenders, `Invalid word lengths:\n${offenders.join('\n')}`).toEqual([]);
  });

  test('every character in both lists is present in ALPHABET', () => {
    const offenders = [];

    for (const word of [...DAILY_WORDS, ...EXTRA_GUESSES]) {
      for (const char of [...word]) {
        if (!ALPHABET.includes(char)) {
          offenders.push(`"${word}" contains "${char}", which is not in ALPHABET`);
        }
      }
    }

    expect(
      offenders,
      `Characters outside ALPHABET:\n${offenders.join('\n')}`
    ).toEqual([]);
  });

  test('DAILY_WORDS contains no duplicates', () => {
    const seen = new Set();
    const duplicates = [];

    for (const word of DAILY_WORDS) {
      if (seen.has(word)) duplicates.push(`DAILY_WORDS duplicate: "${word}"`);
      seen.add(word);
    }

    expect(
      duplicates,
      `Duplicate DAILY_WORDS entries:\n${duplicates.join('\n')}`
    ).toEqual([]);
  });

  test('EXTRA_GUESSES contains no duplicates', () => {
    const seen = new Set();
    const duplicates = [];

    for (const word of EXTRA_GUESSES) {
      if (seen.has(word)) duplicates.push(`EXTRA_GUESSES duplicate: "${word}"`);
      seen.add(word);
    }

    expect(
      duplicates,
      `Duplicate EXTRA_GUESSES entries:\n${duplicates.join('\n')}`
    ).toEqual([]);
  });

  test('DAILY_WORDS and EXTRA_GUESSES do not overlap', () => {
    const dailySet = new Set(DAILY_WORDS);
    const overlap = EXTRA_GUESSES.filter((word) => dailySet.has(word));

    expect(
      overlap,
      `Words present in both DAILY_WORDS and EXTRA_GUESSES:\n${overlap
        .map((word) => `"${word}"`)
        .join('\n')}`
    ).toEqual([]);
  });
});

describe('definitions integrity', () => {
  test('every DAILY_WORDS word has a non-empty string definition', () => {
    const missingOrInvalid = [];

    for (const word of DAILY_WORDS) {
      const hasKey = Object.prototype.hasOwnProperty.call(DEFINITIONS, word);

      if (!hasKey) {
        missingOrInvalid.push(`"${word}" has no DEFINITIONS entry`);
        continue;
      }

      const definition = DEFINITIONS[word];

      if (typeof definition !== 'string' || definition.trim().length === 0) {
        missingOrInvalid.push(
          `"${word}" has an empty or invalid definition: ${JSON.stringify(definition)}`
        );
      }
    }

    expect(
      missingOrInvalid,
      `Missing/invalid definitions:\n${missingOrInvalid.join('\n')}`
    ).toEqual([]);
  });

  test('DEFINITIONS contains no keys outside DAILY_WORDS', () => {
    const dailySet = new Set(DAILY_WORDS);
    const extraDefinitions = Object.keys(DEFINITIONS).filter(
      (word) => !dailySet.has(word)
    );

    expect(
      extraDefinitions,
      `DEFINITIONS contains words absent from DAILY_WORDS:\n${extraDefinitions
        .map((word) => `"${word}"`)
        .join('\n')}`
    ).toEqual([]);
  });
});

describe('facts integrity', () => {
  test('FACTS is a non-empty array of non-empty strings', () => {
    expect(Array.isArray(FACTS), 'FACTS must be an array').toBe(true);
    expect(FACTS.length, 'FACTS must contain at least one entry').toBeGreaterThan(0);

    const invalidFacts = FACTS.flatMap((fact, index) => {
      const problems = [];

      if (typeof fact !== 'string') {
        problems.push(`FACTS[${index}] is not a string: ${JSON.stringify(fact)}`);
      } else if (fact.trim().length === 0) {
        problems.push(`FACTS[${index}] is an empty/whitespace-only string`);
      }

      return problems;
    });

    expect(
      invalidFacts,
      `Invalid FACTS entries:\n${invalidFacts.join('\n')}`
    ).toEqual([]);
  });
});
