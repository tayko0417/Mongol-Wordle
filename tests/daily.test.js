/* ============================================================
   Өдрийн хариултын дараалал — dailyOrder() ба pickDailyWord()
   Node/Vitest дээр шууд ажиллана: DOM, jsdom шаардахгүй.
   Үгийн сангийн тоог хатуу бичээгүй тул шинэ үг нэмэхэд
   тестүүд хэвээр ажиллана.
   ============================================================ */

import { describe, expect, test } from 'vitest';

import {
  DAILY_ORDER_SEED,
  dailyOrder,
  pickDailyWord
} from '../logic.js';

import { DAILY_WORDS } from '../words.js';

describe('dailyOrder', () => {
  // Үгийн сангаас хамааралгүй, тусгаарлагдсан урт
  const LENGTH = 17;
  const SEED = 123456;

  test('0 … length-1 индексүүдийн бүрэн сэлгэмэл буцаана', () => {
    const order = dailyOrder(LENGTH, SEED);

    expect(order).toHaveLength(LENGTH);
    expect(new Set(order).size, 'индекс давхардсан байна').toBe(LENGTH);
    expect(Math.min(...order)).toBe(0);
    expect(Math.max(...order)).toBe(LENGTH - 1);
    expect([...order].sort((a, b) => a - b))
      .toEqual(Array.from({ length: LENGTH }, (_, i) => i));
  });

  test('ижил (length, seed) нь яг ижил дараалал өгнө', () => {
    const first = dailyOrder(LENGTH, SEED);
    const second = dailyOrder(LENGTH, SEED);   // тусдаа дуудалт

    expect(second).toEqual(first);
  });

  test('өөр seed нь өөр дараалал өгнө', () => {
    const a = dailyOrder(LENGTH, SEED);
    const b = dailyOrder(LENGTH, SEED + 1);

    expect(b).not.toEqual(a);
  });
});

describe('pickDailyWord', () => {
  const order = dailyOrder(DAILY_WORDS.length, DAILY_ORDER_SEED);

  test('ямар ч тоглоомын дугаарт жинхэнэ үг буцаана (0, 1, маш том, сөрөг)', () => {
    for (const gameNo of [0, 1, 1_000_000, -1]) {
      const word = pickDailyWord(DAILY_WORDS, order, gameNo);

      expect(word, `gameNo ${gameNo}: үр дүн undefined байна`).toBeDefined();
      expect(typeof word, `gameNo ${gameNo}: төрөл буруу`).toBe('string');
      expect(DAILY_WORDS, `gameNo ${gameNo}: "${word}" нь жагсаалтад алга`).toContain(word);
    }
  });

  test('сөрөг тоглоомын дугаарыг зөв боловсруулна', () => {
    // Модулийн логикийг энд давтахгүй — зөвхөн pickDailyWord-ийг шалгана
    for (const gameNo of [-1, -2, -37, -1_000_000]) {
      const word = pickDailyWord(DAILY_WORDS, order, gameNo);

      expect(word, `gameNo ${gameNo}: үр дүн undefined`).toBeDefined();
      expect(DAILY_WORDS, `gameNo ${gameNo}: "${word}" нь жагсаалтад алга`).toContain(word);
    }
  });

  test('нэг бүтэн мөчлөгт үг бүр яг нэг удаа гарна', () => {
    const length = DAILY_WORDS.length;
    const cycle = Array.from(
      { length },
      (_, gameNo) => pickDailyWord(DAILY_WORDS, order, gameNo)
    );

    expect(cycle).toHaveLength(length);
    expect(new Set(cycle).size, 'мөчлөг дуусахаас өмнө үг давтагдсан').toBe(length);
    expect([...cycle].sort()).toEqual([...DAILY_WORDS].sort());
  });

  test('дараагийн мөчлөг ижил дарааллаар давтагдана', () => {
    const length = DAILY_WORDS.length;
    const lap1 = Array.from({ length }, (_, g) => pickDailyWord(DAILY_WORDS, order, g));
    const lap2 = Array.from({ length }, (_, g) => pickDailyWord(DAILY_WORDS, order, g + length));

    expect(lap2).toEqual(lap1);
  });

  test('РЕГРЕСС: хариултууд DAILY_WORDS-ийг эх дарааллаар нь дагахгүй', () => {
    // Хуучин алдаа: DAILY_WORDS[gameNo % DAILY_WORDS.length] — ангиллаар
    // бүлэглэсэн жагсаалтыг шууд гүйлгэдэг байсан.
    const days = Array.from(
      { length: DAILY_WORDS.length },
      (_, gameNo) => pickDailyWord(DAILY_WORDS, order, gameNo)
    );

    const followsSourceOrder = days.every(
      (word, index) => word === DAILY_WORDS[index]
    );

    expect(
      followsSourceOrder,
      'Daily answers are still walking DAILY_WORDS in source order'
    ).toBe(false);

    // Санамсаргүй тохиолдох зэргэлдээ таарлыг хориглохгүй — зөвхөн
    // БҮХ дараалал эх дараалал биш гэдгийг батална.
    const sourceNextMatches = days.slice(0, -1).filter(
      (word, index) => word === DAILY_WORDS[index + 1]
    ).length;

    expect(
      sourceNextMatches,
      `Sequence tracks source order too closely (${sourceNextMatches}/${days.length - 1} adjacent matches)`
    ).toBeLessThan(days.length - 1);
  });
});
