/* ============================================================
   Өдрийн сануулгын ЦЭВЭР логик
   Огноо/төлөвийн тооцоолол л энд байна. IndexedDB, showNotification,
   self.registration, мессеж, SW-ийн амьдралын мөчлөг — бүгд sw.js-д
   үлдэнэ. Тиймээс энэ файлыг browser-гүйгээр шууд тест хийж болно.

   Хэрэгжүүлэлтүүд sw.js-ээс хэвээр нь зөөгдсөн — алгоритм өөрчлөгдөөгүй.
   ============================================================ */

'use strict';

// Дараагийн ОРОН НУТГИЙН шөнө дунд (timestamp).
// Date-ийг орон нутгийн бүрдлээр байгуулснаар цагийн бүс болон
// зуны цагийн шилжилтийг хөтөч өөрөө тооцно.
export function nextLocalMidnight(fromTs) {
  const d = new Date(fromTs);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0).getTime();
}

// Нэг өдөрт нэг л удаа мэдэгдэхийн тулд орон нутгийн өдрийн түлхүүр
export function localDayKey(ts) {
  const d = new Date(ts);
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}

/**
 * Сануулга мэдэгдэх цаг болсон эсэхийг шийднэ.
 * Гаж нөлөөгүй: ижил (state, now) нь үргэлж ижил үр дүн өгнө.
 *
 * @param {object|null} state  { enabled, nextAt, lastShownDay, title, body, icon }
 * @param {Date|number} now
 * @returns {{ due: boolean, state: object|null }}
 *          due   — мэдэгдэл ХАРУУЛАХ ёстой эсэх
 *          state — хадгалах шинэ төлөв (өөрчлөгдөөгүй бол ижил объект)
 *
 * ЧУХАЛ: хугацаа нь ХЭТЭРСЭН nextAt бол «одоо мэдэгдэх ёстой» гэсэн дохио.
 * Түүнийг урагшлуулах ажлыг ЗӨВХӨН шийдвэр гарсны ДАРАА хийнэ.
 */
export function checkReminder(state, now) {
  const ts = now instanceof Date ? now.getTime() : now;

  // Унтраалттай — хэзээ ч мэдэгдэхгүй, төлөв ч хөндөгдөхгүй
  if (!state || !state.enabled) {
    return { due: false, state: state };
  }

  // Хуваарь огт байхгүй — зөвхөн анхны хуваарийг тавина, мэдэгдэхгүй
  if (!state.nextAt) {
    return { due: false, state: { ...state, nextAt: nextLocalMidnight(ts) } };
  }

  // Хугацаа болоогүй — юу ч өөрчлөхгүй
  if (ts < state.nextAt) {
    return { due: false, state: state };
  }

  // Хугацаа болсон. Өнөөдөр аль хэдийн мэдэгдсэн эсэхийг lastShownDay шийднэ —
  // энэ бол давхардлаас хамгаалах ЦОРЫН ГАНЦ механизм.
  const dayKey = localDayKey(ts);
  const alreadyShownToday = state.lastShownDay === dayKey;

  return {
    due: !alreadyShownToday,
    state: {
      ...state,
      lastShownDay: alreadyShownToday ? state.lastShownDay : dayKey,
      nextAt: nextLocalMidnight(ts)     // шийдвэр гарсны ДАРАА урагшилна
    }
  };
}
