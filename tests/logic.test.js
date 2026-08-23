/* ============================================================
   logic.js — цэвэр логикийн unit test
   Vitest/Node дээр шууд ажиллана: DOM, jsdom, app.js шаардахгүй.
   Үгийн сангийн тоо хэмжээг хатуу бичээгүй тул шинэ үг нэмэхэд
   тестүүд хэвээр ажиллана.
   ============================================================ */

import { describe, expect, test } from 'vitest';

import {
  WORD_LEN,
  ALPHABET,
  KB_SIZE,
  evaluateGuess,
  makeRng,
  seedFor,
  seededShuffle,
  buildDailyKeyboard,
  wordMask,
  DAILY_ORDER_SEED,
  dailyOrder,
  pickDailyWord
} from '../logic.js';

import { DAILY_WORDS, EXTRA_GUESSES } from '../words.js';

/* Төлөв: 'green' = зөв байрлалд · 'gold' = үгэнд бий, байрлал буруу
          'absent' = үгэнд байхгүй */

describe('evaluateGuess', () => {
  test('A. таалт хариулттай яг тэнцвэл бүх байрлал green', () => {
    expect(evaluateGuess('салхи', 'салхи'))
      .toEqual(['green', 'green', 'green', 'green', 'green']);
  });

  test('B. таалтад «а» 3 удаа, хариултад 1 удаа — зөвхөн ЭХНИЙ тохиолдол gold, бусад нь absent', () => {
    const result = evaluateGuess('аваав', 'салхи');
    expect(result).toEqual(['gold', 'absent', 'absent', 'absent', 'absent']);

    // Дүрмийг тодорхой хамгаална: хариултын «а» ганц тул нэг л gold байна
    expect(result[0]).toBe('gold');     // эхний «а» — үгэнд байгаа ганцыг эзэлнэ
    expect(result[2]).toBe('absent');   // хоёр дахь «а» — үлдэгдэлгүй
    expect(result[3]).toBe('absent');   // гурав дахь «а» — үлдэгдэлгүй
    expect(result.filter((s) => s === 'gold')).toHaveLength(1);
  });

  test('C. хариултад давхардсан үсэгтэй — бүх зөв байрлал green, бусад нь absent', () => {
    expect(evaluateGuess('бороо', 'тогоо'))
      .toEqual(['absent', 'green', 'absent', 'green', 'green']);
  });

  test('D. хариултад «у» давхардсан — бүх таарсан байрлал green', () => {
    expect(evaluateGuess('нуруу', 'хуруу'))
      .toEqual(['absent', 'green', 'green', 'green', 'green']);
  });

  test('E. холимог тохиолдол — green, gold, absent зэрэг гарна', () => {
    expect(evaluateGuess('гахай', 'тахиа'))
      .toEqual(['absent', 'green', 'green', 'gold', 'absent']);
  });

  test('F. нийтлэг үсэггүй бол бүх байрлал absent', () => {
    // «салхи» = с,а,л,х,и · «бөгжү» = б,ө,г,ж,ү — огт давхцахгүй
    for (const ch of [...'бөгжү']) {
      expect(ALPHABET.includes(ch), `"${ch}" нь ALPHABET-д байх ёстой`).toBe(true);
    }
    expect(evaluateGuess('бөгжү', 'салхи'))
      .toEqual(['absent', 'absent', 'absent', 'absent', 'absent']);
  });

  test('РЕГРЕСС: нэг үсэг нэг таалтад absent БА green хоёулаа байж болно', () => {
    // босох = б-о-с-о-х · хатах = х-а-т-а-х
    // «х» нь 0-р байранд absent, 4-р байранд green. Гарын кодыг энэ
    // тохиолдолд товчийг хаачихаад буцааж нээхгүй байснаас болж
    // тоглоом бөглөрдөг байсан — colorKeyboard() үүнийг давах ёстой.
    const result = evaluateGuess('хатах', 'босох');

    expect(result).toEqual(['absent', 'absent', 'absent', 'absent', 'green']);
    expect(result[0], 'эхний «х» absent байх ёстой').toBe('absent');
    expect(result[4], 'сүүлийн «х» green байх ёстой').toBe('green');

    // Ижил үсэг зэрэг хоёр төлөвтэй гарч байгааг тодорхой батална
    const statusesForKh = [...'хатах']
      .map((ch, i) => (ch === 'х' ? result[i] : null))
      .filter(Boolean);
    expect(new Set(statusesForKh)).toEqual(new Set(['absent', 'green']));
  });

  test('G. үр дүн үргэлж WORD_LEN ширхэг төлөв буцаана', () => {
    const cases = [
      ['салхи', 'салхи'],
      ['аваав', 'салхи'],
      ['бороо', 'тогоо'],
      ['нуруу', 'хуруу'],
      ['гахай', 'тахиа'],
      ['бөгжү', 'салхи']
    ];
    for (const [guess, target] of cases) {
      expect(
        evaluateGuess(guess, target),
        `"${guess}" vs "${target}" нь ${WORD_LEN} төлөв буцаах ёстой`
      ).toHaveLength(WORD_LEN);
    }
  });
});

describe('makeRng / seedFor', () => {
  test('A. ижил seed — яг ижил дараалал', () => {
    const rngA = makeRng(123456);
    const rngB = makeRng(123456);

    const seqA = Array.from({ length: 20 }, () => rngA());
    const seqB = Array.from({ length: 20 }, () => rngB());

    expect(seqA).toEqual(seqB);
  });

  test('B. өөр seed — өөр дараалал', () => {
    const rngA = makeRng(123456);
    const rngB = makeRng(987654);

    const seqA = Array.from({ length: 20 }, () => rngA());
    const seqB = Array.from({ length: 20 }, () => rngB());

    expect(seqA).not.toEqual(seqB);
  });

  test('C. бүх утга [0, 1) завсарт байна', () => {
    const rng = makeRng(2468);
    for (let i = 0; i < 200; i++) {
      const value = rng();
      expect(value, `${i}-р утга 0-ээс багагүй байх ёстой`).toBeGreaterThanOrEqual(0);
      expect(value, `${i}-р утга 1-ээс бага байх ёстой`).toBeLessThan(1);
    }
  });

  test('seedFor — ижил оролт нь ижил seed өгнө', () => {
    expect(seedFor(10, 'салхи')).toBe(seedFor(10, 'салхи'));
  });

  test('seedFor — тоглоомын дугаар өөрчлөгдвөл seed өөрчлөгдөнө', () => {
    expect(seedFor(10, 'салхи')).not.toBe(seedFor(11, 'салхи'));
  });

  test('seedFor — үг өөрчлөгдвөл seed өөрчлөгдөнө', () => {
    expect(seedFor(10, 'салхи')).not.toBe(seedFor(10, 'бороо'));
  });
});

describe('seededShuffle', () => {
  const input = ['а', 'б', 'в', 'г', 'д', 'е'];

  test('A. жинхэнэ сэлгэмэл — урт ба элементүүд хэвээр', () => {
    const result = seededShuffle(input, makeRng(1234));

    expect(result).toHaveLength(input.length);
    expect([...result].sort()).toEqual([...input].sort());
  });

  test('B. эх массивыг өөрчлөхгүй', () => {
    const original = [...input];
    seededShuffle(input, makeRng(555));
    expect(input).toEqual(original);
  });

  test('C. ижил seed — ижил эрэмбэ', () => {
    const rngA = makeRng(1234);
    const rngB = makeRng(1234);

    const first = seededShuffle(input, rngA);
    const second = seededShuffle(input, rngB);

    expect(first).toEqual(second);
  });
});

/* ------------------------------------------------------------
   Нэмэлт: өдрийн гарын бүрэн бүтэн байдал.
   DAILY_WORDS-ийн уртыг хатуу бичээгүй тул шинэ үг нэмэхэд
   автоматаар хамрагдана.
   ------------------------------------------------------------ */
describe('buildDailyKeyboard', () => {
  const DICT_WORDS = Array.from(new Set([...DAILY_WORDS, ...EXTRA_GUESSES]));
  const LETTER_FREQ = (() => {
    const freq = {};
    for (const ch of ALPHABET) freq[ch] = 0;
    for (const w of DICT_WORDS) for (const ch of new Set(w)) if (ch in freq) freq[ch]++;
    return freq;
  })();
  const dict = {
    masks: DICT_WORDS.map(wordMask),
    freq: LETTER_FREQ,
    maxFreq: Math.max(...Object.values(LETTER_FREQ), 1)
  };

  test('өдрийн үг бүрд KB_SIZE ширхэг өвөрмөц товч гарч, хариултын үсэг бүр багтана', () => {
    expect(DAILY_WORDS.length).toBeGreaterThan(0);

    DAILY_WORDS.forEach((word, gameNo) => {
      const kb = buildDailyKeyboard(word, gameNo, dict);

      expect(kb.letters, `${word}: товчны тоо`).toHaveLength(KB_SIZE);
      expect(new Set(kb.letters).size, `${word}: давхардсан товч`).toBe(KB_SIZE);

      for (const letter of new Set(word)) {
        expect(kb.letters, `${word}: «${letter}» дутуу — шийдэгдэхгүй болно`).toContain(letter);
      }
    });
  });

  test('ижил үг + ижил дугаар нь яг ижил гар өгнө (эрэмбэ хүртэл)', () => {
    DAILY_WORDS.forEach((word, gameNo) => {
      const first = buildDailyKeyboard(word, gameNo, dict);
      const second = buildDailyKeyboard(word, gameNo, dict);
      expect(second, `${word}: тогтмол биш`).toEqual(first);
    });
  });
});

describe('dailyOrder / pickDailyWord', () => {
  test('dailyOrder нь ижил seed-д тогтмол сэлгэмэл өгнө', () => {
    const a = dailyOrder(DAILY_WORDS.length, DAILY_ORDER_SEED);
    const b = dailyOrder(DAILY_WORDS.length, DAILY_ORDER_SEED);
    expect(a).toEqual(b);
  });

  test('dailyOrder нь бүх индексийг яг нэг удаа агуулна', () => {
    const order = dailyOrder(DAILY_WORDS.length, DAILY_ORDER_SEED);
    expect(order).toHaveLength(DAILY_WORDS.length);
    expect([...order].sort((x, y) => x - y)).toEqual([...DAILY_WORDS.keys()]);
  });

  test('pickDailyWord нь дарааллын индексийг дагана', () => {
    const order = dailyOrder(DAILY_WORDS.length, DAILY_ORDER_SEED);
    expect(pickDailyWord(DAILY_WORDS, order, 0)).toBe(DAILY_WORDS[order[0]]);
    expect(pickDailyWord(DAILY_WORDS, order, 1)).toBe(DAILY_WORDS[order[1]]);
  });

  test('сөрөг gameNo-г эх кодтой ижилхэн боловсруулна', () => {
    const order = dailyOrder(DAILY_WORDS.length, DAILY_ORDER_SEED);
    const n = DAILY_WORDS.length;
    for (const gameNo of [-1, -2, -n, -n - 1, -500]) {
      const expected = DAILY_WORDS[order[((gameNo % n) + n) % n]];
      expect(pickDailyWord(DAILY_WORDS, order, gameNo), `gameNo ${gameNo}`).toBe(expected);
    }
  });

  test('оролтын массивуудыг өөрчлөхгүй', () => {
    const order = dailyOrder(DAILY_WORDS.length, DAILY_ORDER_SEED);
    const wordsCopy = [...DAILY_WORDS];
    const orderCopy = [...order];
    pickDailyWord(DAILY_WORDS, order, 7);
    expect(DAILY_WORDS).toEqual(wordsCopy);
    expect(order).toEqual(orderCopy);
  });
});
