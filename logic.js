/* ============================================================
   Монгол Wordle — цэвэр тоглоомын логик
   DOM, browser API-д огт хамаарахгүй. Тусад нь import хийж
   шалгах (test) боломжтой.
   Хэрэгжүүлэлтүүд app.js-ээс хэвээр нь зөөгдсөн — алгоритм өөрчлөгдөөгүй.
   ============================================================ */

export const ALPHABET = 'абвгдеёжзийклмноөпрстуүфхцчшщъыьэюя';
const VOWELS = 'аеёиоөуүыэюя';
export const WORD_LEN = 5;               // үгийн урт
export const KB_SIZE = 23;               // өдрийн гарын үсгийн тоо
const POOL_SIZE = 5;

export const LETTER_BIT = {};
[...ALPHABET].forEach((ch, i) => { LETTER_BIT[ch] = i; });

/* ============================================================
   Таалтыг үнэлэх — Wordle-ийн жинхэнэ дүрэм (давхар үсгийг зөв тооцно)
   ============================================================ */

export function evaluateGuess(guess, target) {
  const statuses = new Array(WORD_LEN).fill('absent');
  const targetLetters = target.split('');
  for (let i = 0; i < WORD_LEN; i++) {
    if (guess[i] === targetLetters[i]) { statuses[i] = 'green'; targetLetters[i] = null; }
  }
  for (let i = 0; i < WORD_LEN; i++) {
    if (statuses[i] === 'green') continue;
    const idx = targetLetters.indexOf(guess[i]);
    if (idx !== -1) { statuses[i] = 'gold'; targetLetters[idx] = null; }
  }
  return statuses;
}

/* ============================================================
   Seed-тэй санамсаргүй тоо — тогтмол үр дүнтэй
   ============================================================ */

export function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seedFor(gameNo, word) {
  let h = 2166136261 ^ gameNo;
  for (let i = 0; i < word.length; i++) {
    h ^= word.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function seededShuffle(arr, rng) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/* ============================================================
   Өдрийн хариултын дараалал
   Тогтмол seed ашигладаг тул бүх тоглогч, бүх төхөөрөмж дээр яг ижил
   дараалал үүснэ. DAILY_WORDS нь ангиллаар бүлэглэгдсэн байдаг тул эх
   дарааллаар нь явуулбал ижил сэдвийн үгс дараалан таарна — холих нь
   үүнээс сэргийлнэ. Шинэ үг нэмбэл цаашдын дараалал дахин холигдоно;
   энэ нь хүлээгдсэн зүйл бөгөөд асуудалгүй.

   АНХААР: seed-ийг өөрчилвөл ӨНГӨРСӨН бүх өдрийн хариулт өөрчлөгдөнө.
   ============================================================ */

export const DAILY_ORDER_SEED = 0x4D4F4E47; // тогтмол "MONG" — GAME_NO-оос хамаарахгүй

// 0 … length-1 индексүүдийн сэлгэмэл. Зөвхөн дотоод массиваа үүсгэж
// ашиглана — гаднаас өгсөн өгөгдлийг өөрчлөхгүй.
export function dailyOrder(length, seed) {
  return seededShuffle(
    Array.from({ length }, (_, i) => i),
    makeRng(seed)
  );
}

// gameNo сөрөг байсан ч зөв индекс өгөх модуль (эх кодтой яг ижил).
// words болон order массивуудыг өөрчлөхгүй.
export function pickDailyWord(words, order, gameNo) {
  return words[order[((gameNo % words.length) + words.length) % words.length]];
}

/* ============================================================
   Толийн bitmask туслахууд
   ============================================================ */

export function wordMask(word) {
  const mask = new Set();
  for (const ch of word) mask.add(LETTER_BIT[ch]);
  return mask;
}

export function isSubset(wordSet, letterSet) {
  for (const b of wordSet) if (!letterSet.has(b)) return false;
  return true;
}

// dictMasks — толийн үг бүрийн mask. Өмнө нь модулийн түвшний
// DICT_MASKS байсныг ил дамжуулдаг болгосон (логикийг цэвэр байлгах).
export function playableCount(letterSet, dictMasks) {
  let n = 0;
  for (const m of dictMasks) if (isSubset(m, letterSet)) n++;
  return n;
}

/* ============================================================
   Өдрийн дасан зохицох гар
   dict = { masks, freq, maxFreq } — толиос гаралтай өгөгдөл
   ============================================================ */

export function buildDailyKeyboard(answer, gameNo, dict) {
  const rng = makeRng(seedFor(gameNo, answer));

  const chosen = [];
  const chosenSet = new Set();
  for (const ch of answer) {
    if (!chosenSet.has(ch) && ALPHABET.includes(ch)) { chosen.push(ch); chosenSet.add(ch); }
  }
  if (chosen.length > KB_SIZE) return finishKeyboard(chosen.slice(0, KB_SIZE), rng, dict);

  let currentBits = new Set(chosen.map(ch => LETTER_BIT[ch]));
  let currentPlayable = playableCount(currentBits, dict.masks);
  const candidates = [...ALPHABET].filter(ch => !chosenSet.has(ch));

  while (chosen.length < KB_SIZE && candidates.length) {
    const scored = candidates.map(ch => {
      const trial = new Set(currentBits);
      trial.add(LETTER_BIT[ch]);
      const gain = playableCount(trial, dict.masks) - currentPlayable;
      const prior = (dict.freq[ch] / dict.maxFreq) * 4;
      return { ch, score: gain + prior };
    }).sort((a, b) => b.score - a.score);

    // Дээд K-аас seed-ээр сонгоно — чанараа алдалгүй өдөр бүр өөр байна
    const pool = scored.slice(0, Math.min(POOL_SIZE, scored.length));
    const weights = pool.map((_, i) => pool.length - i);
    let t = rng() * weights.reduce((a, b) => a + b, 0);
    let best = pool[0].ch;
    for (let i = 0; i < pool.length; i++) {
      t -= weights[i];
      if (t <= 0) { best = pool[i].ch; break; }
    }

    chosen.push(best);
    chosenSet.add(best);
    currentBits.add(LETTER_BIT[best]);
    currentPlayable = playableCount(currentBits, dict.masks);
    candidates.splice(candidates.indexOf(best), 1);
  }

  return finishKeyboard(chosen, rng, dict);
}

function finishKeyboard(letters, rng, dict) {
  const rows = balanceRows(seededShuffle(letters, rng));
  return {
    letters: rows.flat(),
    rows: rows,
    playable: playableCount(new Set(letters.map(ch => LETTER_BIT[ch])), dict.masks)
  };
}

export function balanceRows(letters) {
  const rows = [letters.slice(0, 8), letters.slice(8, 16), letters.slice(16, 23)];
  const vowelsIn = (row) => row.filter(ch => VOWELS.includes(ch));
  for (let r = 0; r < rows.length; r++) {
    if (vowelsIn(rows[r]).length > 0) continue;
    const donor = rows.findIndex(row => vowelsIn(row).length > 1);
    if (donor === -1) break;
    const donorVowels = vowelsIn(rows[donor]);
    const vowel = donorVowels[donorVowels.length - 1];
    const consonant = rows[r].find(ch => !VOWELS.includes(ch));
    rows[donor][rows[donor].indexOf(vowel)] = consonant;
    rows[r][rows[r].indexOf(consonant)] = vowel;
  }
  return rows;
}
