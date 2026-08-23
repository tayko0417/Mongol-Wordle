/* ============================================================
   reminder-logic.js — цэвэр сануулгын логик
   Node/Vitest дээр шууд ажиллана: DOM, jsdom, SW шаардахгүй.
   Бүх цагийг гараар өгнө — бодит одоогийн цагаас хамаарахгүй.
   ============================================================ */

import { describe, expect, test } from 'vitest';

import {
  nextLocalMidnight,
  localDayKey,
  checkReminder
} from '../reminder-logic.js';

// Тогтмол лавлах цэг (орон нутгийн цагаар). Цагийн бүсийг хатуу
// бичихгүй — JS-ийн орон нутгийн Date логик өөрөө шийднэ.
const BASE = new Date(2026, 7, 20, 15, 30, 0, 0);   // 2026-08-20 15:30 local

describe('localDayKey', () => {
  test('нэг өдрийн өөр цагууд ижил түлхүүр өгнө', () => {
    const morning = new Date(2026, 7, 20, 0, 0, 1).getTime();
    const noon    = new Date(2026, 7, 20, 12, 0, 0).getTime();
    const night   = new Date(2026, 7, 20, 23, 59, 59).getTime();

    expect(localDayKey(noon)).toBe(localDayKey(morning));
    expect(localDayKey(night)).toBe(localDayKey(morning));
  });

  test('дараагийн өдөр өөр түлхүүр өгнө', () => {
    const today    = new Date(2026, 7, 20, 23, 59, 59).getTime();
    const tomorrow = new Date(2026, 7, 21, 0, 0, 1).getTime();

    expect(localDayKey(tomorrow)).not.toBe(localDayKey(today));
  });
});

describe('nextLocalMidnight', () => {
  test('оролтоос ХОЙШ байна', () => {
    expect(nextLocalMidnight(BASE.getTime())).toBeGreaterThan(BASE.getTime());
  });

  test('яг орон нутгийн шөнө дунд байна', () => {
    const d = new Date(nextLocalMidnight(BASE.getTime()));
    expect(d.getHours()).toBe(0);
    expect(d.getMinutes()).toBe(0);
    expect(d.getSeconds()).toBe(0);
    expect(d.getMilliseconds()).toBe(0);
  });

  test('дараагийн хуанлийн өдөрт хамаарна', () => {
    const d = new Date(nextLocalMidnight(BASE.getTime()));
    expect(localDayKey(d.getTime())).not.toBe(localDayKey(BASE.getTime()));
    expect(d.getDate()).toBe(BASE.getDate() + 1);
  });
});

describe('checkReminder', () => {
  const enabledState = (over = {}) => ({
    enabled: true,
    nextAt: nextLocalMidnight(BASE.getTime()),
    lastShownDay: null,
    title: 'Монгол Wordle',
    body: 'Өнөөдрийн шинэ үг бэлэн боллоо!',
    ...over
  });

  test('шөнө дунд болмогц мэдэгдэх ёстой болно', () => {
    const nextMidnight = nextLocalMidnight(BASE.getTime());
    const state = enabledState({ nextAt: nextMidnight });
    const justAfter = new Date(nextMidnight + 1000);

    const result = checkReminder(state, justAfter);

    expect(result.due).toBe(true);
    expect(result.state.lastShownDay).toBe(localDayKey(justAfter.getTime()));
    expect(result.state.nextAt).toBe(nextLocalMidnight(justAfter.getTime()));
  });

  test('нэг өдөрт дахин мэдэгдэхгүй (lastShownDay хамгаална)', () => {
    const nextMidnight = nextLocalMidnight(BASE.getTime());
    const justAfter = new Date(nextMidnight + 1000);

    // Эхний удаа — мэдэгдэнэ
    const first = checkReminder(enabledState({ nextAt: nextMidnight }), justAfter);
    expect(first.due).toBe(true);

    // Тэр өдрийн өөр гурван цагт дахин шалгана
    const laterSameDay = [
      new Date(nextMidnight + 60 * 1000),           // +1 мин
      new Date(nextMidnight + 6 * 3600 * 1000),     // +6 цаг
      new Date(nextMidnight + 23 * 3600 * 1000)     // +23 цаг
    ];

    let state = first.state;
    for (const now of laterSameDay) {
      const again = checkReminder(state, now);
      expect(again.due, `${now.toISOString()} дээр давхар мэдэгдэл гарлаа`).toBe(false);
      expect(again.state.lastShownDay).toBe(localDayKey(nextMidnight));
      state = again.state;
    }
  });

  test('дараагийн шөнө дахин мэдэгдэнэ', () => {
    const firstMidnight = nextLocalMidnight(BASE.getTime());
    const first = checkReminder(
      enabledState({ nextAt: firstMidnight }),
      new Date(firstMidnight + 1000)
    );
    expect(first.due).toBe(true);

    const secondMidnight = nextLocalMidnight(firstMidnight + 1000);
    const nextNight = new Date(secondMidnight + 1000);

    const second = checkReminder(first.state, nextNight);

    expect(second.due).toBe(true);
    expect(second.state.lastShownDay).toBe(localDayKey(nextNight.getTime()));
    expect(second.state.lastShownDay).not.toBe(first.state.lastShownDay);
  });

  test('РЕГРЕСС: хугацаа нь хэтэрсэн nextAt-ыг урагшлуулж дохиог устгахгүй', () => {
    // Энэ бол өмнө засагдсан алдааны хамгаалалт: шөнө дунд тохиргоо
    // синк хийхэд nextAt-ыг маргааш руу түлхэж, мэдэгдлийг алга болгодог байв.
    const now = new Date(2026, 7, 21, 0, 5, 0);            // шөнө дунд өнгөрсөн
    const pastNextAt = new Date(2026, 7, 21, 0, 0, 0).getTime();

    const state = enabledState({
      nextAt: pastNextAt,                                   // ХЭТЭРСЭН
      lastShownDay: localDayKey(new Date(2026, 7, 20).getTime())  // өчигдөр
    });

    const result = checkReminder(state, now);

    expect(result.due, 'past nextAt must remain a valid due signal').toBe(true);
    expect(result.state.lastShownDay).toBe(localDayKey(now.getTime()));
    // Хуваарь нь шийдвэр гарсны ДАРАА л урагшилна
    expect(result.state.nextAt).toBe(nextLocalMidnight(now.getTime()));
    expect(result.state.nextAt).toBeGreaterThan(pastNextAt);
  });

  test('унтраалттай үед хэзээ ч мэдэгдэхгүй, lastShownDay ч хөндөгдөхгүй', () => {
    const past = new Date(2026, 7, 21, 0, 0, 0).getTime();
    const state = { enabled: false, nextAt: past, lastShownDay: null };

    for (const now of [
      new Date(2026, 7, 21, 0, 0, 1),
      new Date(2026, 7, 21, 12, 0, 0),
      new Date(2026, 7, 22, 0, 0, 1)
    ]) {
      const result = checkReminder(state, now);
      expect(result.due).toBe(false);
      expect(result.state.lastShownDay).toBeNull();
    }
  });

  test('хуваарь огт байхгүй бол зөвхөн тавина — мэдэгдэхгүй', () => {
    const state = { enabled: true, nextAt: null, lastShownDay: null };
    const result = checkReminder(state, BASE);

    expect(result.due).toBe(false);
    expect(result.state.nextAt).toBe(nextLocalMidnight(BASE.getTime()));
  });

  test('хугацаа болоогүй бол төлөв огт өөрчлөгдөхгүй', () => {
    const state = enabledState();
    const result = checkReminder(state, BASE);

    expect(result.due).toBe(false);
    expect(result.state).toBe(state);      // ижил объект — хадгалах шаардлагагүй
  });

  test('ижил (state, now) нь үргэлж ижил үр дүн өгнө', () => {
    const nextMidnight = nextLocalMidnight(BASE.getTime());
    const state = enabledState({ nextAt: nextMidnight });
    const now = new Date(nextMidnight + 5000);

    expect(checkReminder(state, now)).toEqual(checkReminder(state, now));
  });
});
