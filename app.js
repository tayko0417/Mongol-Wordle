/* ============================================================
   Монгол Wordle — application logic
   1 daily word · 2 seeded RNG · 3 adaptive keyboard · 4 settings
   5 i18n · 6 sound · 7 storage · 8 board/keyboard · 9 game flow
   10 hints · 11 modals · 12 stats · 13 share · 14 countdown · 15 init
   ============================================================ */

import { DAILY_WORDS, EXTRA_GUESSES, DEFINITIONS, FACTS } from './words.js';
import {
  evaluateGuess,
  makeRng,
  seedFor,
  seededShuffle,
  buildDailyKeyboard,
  balanceRows,
  playableCount,
  wordMask,
  isSubset,
  ALPHABET,
  WORD_LEN,
  KB_SIZE,
  LETTER_BIT,
  DAILY_ORDER_SEED,
  dailyOrder,
  pickDailyWord
} from './logic.js';


const ROWS = 5;                   // оролдлогын тоо (5x5 тор)
const MIN_PLAYABLE = 25;
const HINTS_PER_DAY = 2;
const FLIP_STAGGER = 260;
const FLIP_HALF = 210;
const SITE_URL = 'https://tayko0417.github.io/Mongol-Wordle/';

const VALID_GUESSES = new Set(DAILY_WORDS.concat(EXTRA_GUESSES));

/* ============================================================
   1. Daily word
   ============================================================ */

const EPOCH = new Date(2026, 0, 1);
const now = new Date();
const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
const GAME_NO = Math.round((today - EPOCH) / 86400000);
// Дарааллын цэвэр логик нь logic.js-д шилжсэн (тусад нь тест хийх боломжтой).
// Seed болон алгоритм өөрчлөгдөөгүй тул өнгөрсөн өдрүүдийн хариулт хэвээр.
const ORDER = dailyOrder(DAILY_WORDS.length, DAILY_ORDER_SEED);
const TARGET = pickDailyWord(DAILY_WORDS, ORDER, GAME_NO);

/* ============================================================
   2. Seeded RNG — deterministic per puzzle
   ============================================================ */

/* ============================================================
   3. Daily Adaptive Keyboard
   ============================================================ */

const DICT_WORDS = Array.from(VALID_GUESSES);

const LETTER_FREQ = (() => {
  const freq = {};
  for (const ch of ALPHABET) freq[ch] = 0;
  for (const w of DICT_WORDS) for (const ch of new Set(w)) if (ch in freq) freq[ch]++;
  return freq;
})();

const MAX_FREQ = Math.max(...Object.values(LETTER_FREQ), 1);

const DICT_MASKS = DICT_WORDS.map(wordMask);

// Толиос гаралтай өгөгдлийг цэвэр логик рүү ил дамжуулна
const DICT = { masks: DICT_MASKS, freq: LETTER_FREQ, maxFreq: MAX_FREQ };

const DAILY_KB = buildDailyKeyboard(TARGET, GAME_NO, DICT);
const TODAY_LETTERS = new Set(DAILY_KB.letters);
const TODAY_BITS = new Set(DAILY_KB.letters.map(ch => LETTER_BIT[ch]));
const TODAY_PLAYABLE = DICT_WORDS.filter((w, i) => isSubset(DICT_MASKS[i], TODAY_BITS));

/* ============================================================
   4. Storage + settings
   ============================================================ */

const store = {
  ok: true,
  get(key, def) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : def; }
    catch (e) { this.ok = false; return def; }
  },
  set(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); }
    catch (e) { this.ok = false; }
  }
};

try { localStorage.setItem('mw-probe', '1'); localStorage.removeItem('mw-probe'); }
catch (e) { store.ok = false; }

const prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;

let settings = Object.assign({
  theme: prefersLight ? 'light' : 'dark',
  lang: 'mn',
  sound: false,
  animations: true,
  hardMode: false,
  remind: false
}, store.get('mw-settings', {}));

// Хуучин хувилбарын theme түлхүүрийг зөөнө
const legacyTheme = store.get('mw-theme', null);
if (legacyTheme && !store.get('mw-settings', null)) settings.theme = legacyTheme;

function saveSettings() { store.set('mw-settings', settings); }

function applySettings() {
  document.documentElement.setAttribute('data-theme', settings.theme);
  if (settings.animations) document.documentElement.removeAttribute('data-anim');
  else document.documentElement.setAttribute('data-anim', 'off');
  document.documentElement.lang = settings.lang;
}

/* ============================================================
   5. i18n — Mongolian default, English optional
   ============================================================ */

const STRINGS = {
  mn: {
    brandName: 'Монгол Wordle', tagline: 'Өдөр бүр нэг монгол үг',
    help: 'Хэрхэн тоглох вэ', stats: 'Статистик', settings: 'Тохиргоо',
    todayLabel: 'Өнөөдрийн Wordle', todaySub: 'Дараагийн үг хүртэл',
    hintAria: 'Санамж авах', streak: 'Streak', winRate: 'Хожил', played: 'Тоглосон',
    kbCaption: 'Өнөөдрийн 23 үсэг — өдөр бүр өөрчлөгдөнө',
    kbEnter: 'Таалтаа шалгах', kbBack: 'Сүүлийн үсгийг устгах',
    kbEnterLabel: 'ШАЛГАХ',
    brandMessage: 'Монгол үгсийн сангаар бүтээгдсэн өдөр тутмын таавар.',
    helpNav: 'Заавар', statsNav: 'Статистик', settingsNav: 'Тохиргоо',
    footerNote: 'Монгол хэлээ өдөр бүр нэг үгээр 🇲🇳',
    helpTitle: 'Хэрхэн тоглох вэ',
    helpLead: 'Өдрийн 5 үсэгтэй монгол үгийг <strong>5 оролдлогоор</strong> тааж ол. Оролдлого бүрийн дараа нүднүүдийн өнгө хэр ойртсоныг чинь хэлж өгнө.',
    helpGreen: '<strong>С</strong> — үгэнд бий, байрлал нь зөв',
    helpGold: '<strong>О</strong> — үгэнд бий, гэхдээ өөр байранд',
    helpAbsent: '<strong>Р</strong> — үгэнд огт байхгүй',
    helpKbTitle: 'Өдрийн гар',
    helpKbBody: 'Өнөөдрийн үгнээс хамаарч товчлуурууд өдөр бүр өөрчлөгдөнө. Гар дээр үргэлж <strong>яг 23 үсэг</strong> байх ба өнөөдрийн үгийг таахад шаардлагатай бүх үсэг заавал багтсан байдаг.',
    helpKbNote: 'Аль үсэг нь хариулт болох нь эхэндээ мэдэгдэхгүй — өөрөө нээ.',
    helpHintTitle: 'Санамж',
    helpHintBody: 'Өдөрт <strong>2 санамж</strong> авах боломжтой. Санамж нэг үсгийг үгэнд байхгүй гэж хасах эсвэл нэг үсгийн байрлалыг хэлж өгнө. Санамж хэрэглэсэн бол үр дүнд чинь 💡 тэмдэг гарна.',
    helpFootnote: 'Шинэ үг өдөр бүр шөнө 00:00 цагт гарна. Бүх тоглогч нэг өдөр ижил үг, ижил гартай тоглоно.',
    statsTitle: 'Статистик', distTitle: 'Таалтын тархалт', historyTitle: 'Сүүлийн тоглолтууд',
    settingsTitle: 'Тохиргоо',
    setTheme: 'Харагдац', setThemeDesc: 'Гэрэлтэй эсвэл харанхуй горим',
    themeLight: 'Гэрэлтэй', themeDark: 'Харанхуй',
    setLang: 'Хэл / Language', setLangDesc: 'Интерфейсийн хэл',
    setSound: 'Дуу', setSoundDesc: 'Товч дарах, илчлэх үеийн зөөлөн дуу',
    setAnim: 'Хөдөлгөөн', setAnimDesc: 'Animation-ыг унтраах боломжтой',
    setHard: 'Хатуу горим', setHardDesc: 'Илчлэгдсэн үсгийг дараагийн таалтад заавал ашиглана',
    setRemind: 'Өдрийн сануулга', setRemindDesc: 'Шинэ үг гарахад хөтчийн мэдэгдэл илгээнэ',
    setRemindNo: 'Энэ хөтөч дээр мэдэгдэл дэмжигдэхгүй',
    setRemindDescFg: 'Сануулах мэдэгдэл зөвхөн хуудсыг нээлттэй байхад ажиллана.',
    setRemindDescInstalled: 'Суулгасан апп дээр арын сануулга ажиллана.',
    setRemindDescInstallHint: 'Апп суулгавал цаанаас сануулга авах боломжтой.',
    setFootnote: 'Тохиргоо энэ төхөөрөмж дээр хадгалагдана.',
    todaysWord: 'Өнөөдрийн үг', wordMeaning: 'Үгийн тайлбар',
    copyResult: 'Үр дүн хуулах',
    played4: 'Тоглосон', winPct: 'Хожсон', streak4: 'Streak', maxStreak: 'Дээд streak',
    // toasts / runtime
    tooShort: '5 үсэг гүйцэд биш',
    notInDict: 'Энэ үг тольд алга байна.',
    notOnKb: (l) => '«' + l.toUpperCase() + '» өнөөдрийн гарт байхгүй',
    copied: 'Үр дүн хууллаа ✓',
    copyFailed: 'Хуулж чадсангүй — гараар хуулна уу',
    noStorage: 'Анхаар: хөтөч хадгалалт хаалттай тул явц хадгалагдахгүй',
    newWord: 'Шинэ үг гарлаа — хуудсаа шинэчлээрэй',
    newWordShort: 'Шинэ үг!', newWordReady: 'Шинэ үг бэлэн!',
    hintNone: 'Өнөөдрийн санамж дууссан',
    hintOver: 'Тоглоом дууссан байна',
    hintEliminated: (l) => '💡 «' + l.toUpperCase() + '» үсэг өнөөдрийн үгэнд байхгүй',
    hintRevealed: (p, l) => '💡 ' + p + '-р үсэг нь «' + l.toUpperCase() + '»',
    hardOn: 'Хатуу горим асаалаа',
    hardOff: 'Хатуу горим унтраалаа',
    hardLocked: 'Тоглоом эхэлсэн тул хатуу горимыг солих боломжгүй',
    hardNeedGreen: (p, l) => p + '-р үсэг нь «' + l.toUpperCase() + '» байх ёстой',
    hardNeedLetter: (l) => '«' + l.toUpperCase() + '» үсгийг заавал ашиглана уу',
    remindOn: 'Сануулга асаалаа',
    remindDenied: 'Мэдэгдлийн зөвшөөрөл олгогдоогүй',
    remindTitle: 'Монгол Wordle', remindBody: 'Өнөөдрийн шинэ үг бэлэн боллоо!',
    win: 'Хожлоо!', lose: 'Дараагийн удаа таана даа', restored: 'Өнөөдрийн үгийг таасан!',
    praise: ['Гайхалтай!', 'Суут ухаантан!', 'Маш гоё!', 'Сайн байна!', 'Арайхийж!'],
    historyEmpty: 'Одоогоор тоглолтын түүх алга. Өнөөдрийн үгээ тааж эхлээрэй!',
    stateGreen: 'зөв байрлалтай', stateGold: 'үгэнд бий, байрлал буруу', stateAbsent: 'үгэнд байхгүй',
    streakLine: (n) => '🔥 ' + n + ' өдрийн streak'
  },
  en: {
    brandName: 'Mongol Wordle', tagline: 'One Mongolian word a day',
    help: 'How to play', stats: 'Statistics', settings: 'Settings',
    todayLabel: "Today's Wordle", todaySub: 'Until the next word',
    hintAria: 'Get a hint', streak: 'Streak', winRate: 'Win rate', played: 'Played',
    kbCaption: "Today's 23 letters — they change daily",
    kbEnter: 'Submit guess', kbBack: 'Delete last letter',
    kbEnterLabel: 'ENTER',
    brandMessage: 'A daily puzzle built from the Mongolian vocabulary.',
    helpNav: 'How to play', statsNav: 'Stats', settingsNav: 'Settings',
    footerNote: 'One Mongolian word every day 🇲🇳',
    helpTitle: 'How to play',
    helpLead: "Guess today's 5-letter Mongolian word in <strong>5 tries</strong>. After each guess the tile colours tell you how close you were.",
    helpGreen: '<strong>С</strong> — in the word and in the right spot',
    helpGold: '<strong>О</strong> — in the word but in another spot',
    helpAbsent: '<strong>Р</strong> — not in the word at all',
    helpKbTitle: 'Daily keyboard',
    helpKbBody: "The keys change every day based on today's word. There are always <strong>exactly 23 letters</strong>, and every letter needed to solve the word is guaranteed to be there.",
    helpKbNote: 'Which ones belong to the answer is not shown — discover it yourself.',
    helpHintTitle: 'Hints',
    helpHintBody: 'You get <strong>2 hints</strong> per day. A hint either rules out a letter or reveals one letter position. Using a hint adds a 💡 mark to your shared result.',
    helpFootnote: 'A new word appears every day at midnight. Everyone plays the same word with the same keyboard.',
    statsTitle: 'Statistics', distTitle: 'Guess distribution', historyTitle: 'Recent games',
    settingsTitle: 'Settings',
    setTheme: 'Appearance', setThemeDesc: 'Light or dark mode',
    themeLight: 'Light', themeDark: 'Dark',
    setLang: 'Language / Хэл', setLangDesc: 'Interface language',
    setSound: 'Sound', setSoundDesc: 'Soft tones on key press and reveal',
    setAnim: 'Animation', setAnimDesc: 'Turn animations off if you prefer',
    setHard: 'Hard mode', setHardDesc: 'Revealed letters must be used in later guesses',
    setRemind: 'Daily reminder', setRemindDesc: 'Notify me when a new word is ready',
    setRemindNo: 'Notifications are not supported in this browser',
    setRemindDescFg: 'Reminders only work while the page is open.',
    setRemindDescInstalled: 'Background reminders are available in the installed app.',
    setRemindDescInstallHint: 'Install the app to enable background reminders.',
    setFootnote: 'Settings are stored on this device.',
    todaysWord: "Today's word", wordMeaning: 'Word meaning',
    copyResult: 'Copy result',
    played4: 'Played', winPct: 'Win %', streak4: 'Streak', maxStreak: 'Best streak',
    tooShort: 'Not enough letters',
    notInDict: 'Not in the word list.',
    notOnKb: (l) => '"' + l.toUpperCase() + '" is not on today’s keyboard',
    copied: 'Result copied ✓',
    copyFailed: 'Could not copy — please copy manually',
    noStorage: 'Note: browser storage is blocked, progress will not be saved',
    newWord: 'A new word is out — refresh the page',
    newWordShort: 'New word!', newWordReady: 'New word ready!',
    hintNone: 'No hints left today',
    hintOver: 'The game is already over',
    hintEliminated: (l) => '💡 "' + l.toUpperCase() + '" is not in today’s word',
    hintRevealed: (p, l) => '💡 Letter ' + p + ' is "' + l.toUpperCase() + '"',
    hardOn: 'Hard mode on',
    hardOff: 'Hard mode off',
    hardLocked: 'Cannot change hard mode after the game has started',
    hardNeedGreen: (p, l) => 'Letter ' + p + ' must be "' + l.toUpperCase() + '"',
    hardNeedLetter: (l) => 'Your guess must use "' + l.toUpperCase() + '"',
    remindOn: 'Reminder enabled',
    remindDenied: 'Notification permission was not granted',
    remindTitle: 'Mongol Wordle', remindBody: "Today's new word is ready!",
    win: 'You got it!', lose: 'Better luck tomorrow', restored: "You solved today's word!",
    praise: ['Genius!', 'Magnificent!', 'Impressive!', 'Splendid!', 'Phew!'],
    historyEmpty: 'No games yet. Start with today’s word!',
    stateGreen: 'correct spot', stateGold: 'in the word, wrong spot', stateAbsent: 'not in the word',
    streakLine: (n) => '🔥 ' + n + '-day streak'
  }
};

function t(key) {
  const pack = STRINGS[settings.lang] || STRINGS.mn;
  return pack[key] !== undefined ? pack[key] : STRINGS.mn[key];
}

function applyLanguage() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const v = t(el.dataset.i18n);
    if (typeof v === 'string') el.textContent = v;
  });
  document.querySelectorAll('[data-i18n-html]').forEach(el => {
    const v = t(el.dataset.i18nHtml);
    if (typeof v === 'string') el.innerHTML = v;
  });
  document.querySelectorAll('[data-i18n-aria]').forEach(el => {
    const v = t(el.dataset.i18nAria);
    if (typeof v === 'string') el.setAttribute('aria-label', v);
  });
  // Зөвхөн ШАЛГАХ товчны бичээсийг шинэчилнэ — гарыг дахин барихгүй тул
  // үсгийн өнгө, төлөв, тоглолтын явц хэвээр хадгалагдана
  const enterKey = keyButtons['ШАЛГАХ'];
  if (enterKey) enterKey.textContent = t('kbEnterLabel');

  renderDash();
  renderShareCard();
  if (gameOver) {
    document.getElementById('end-title').textContent = state.won ? t('restored') : t('lose');
  }
}

/* ============================================================
   6. Sound — synthesised, no assets
   ============================================================ */

let audioCtx = null;

function tone(freq, dur, type, vol) {
  if (!settings.sound) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol || 0.05, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + dur);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + dur);
  } catch (e) { /* дуу боломжгүй бол чимээгүй өнгөрнө */ }
}

const sfx = {
  key:    () => tone(320, 0.05, 'triangle', 0.04),
  del:    () => tone(200, 0.05, 'triangle', 0.035),
  reveal: (i) => tone(360 + i * 55, 0.12, 'sine', 0.045),
  error:  () => { tone(150, 0.16, 'sawtooth', 0.035); },
  win:    () => [0, 1, 2, 3].forEach(i => setTimeout(() => tone([523, 659, 784, 1047][i], 0.28, 'sine', 0.05), i * 110)),
  lose:   () => { tone(280, 0.3, 'sine', 0.04); setTimeout(() => tone(200, 0.4, 'sine', 0.04), 180); },
  hint:   () => { tone(700, 0.1, 'sine', 0.045); setTimeout(() => tone(950, 0.14, 'sine', 0.04), 90); },
  copy:   () => { tone(650, 0.08, 'sine', 0.04); setTimeout(() => tone(880, 0.12, 'sine', 0.04), 70); }
};

/* ============================================================
   7. Game state + stats
   ============================================================ */

let state = store.get('mw-state', null);
if (!state || state.gameNo !== GAME_NO) {
  state = { gameNo: GAME_NO, guesses: [], done: false, won: false, hints: { used: 0, eliminated: [], revealed: {} } };
}
if (!state.hints) state.hints = { used: 0, eliminated: [], revealed: {} };

let stats = Object.assign(
  { played: 0, wins: 0, streak: 0, maxStreak: 0, lastWonGame: -99, dist: new Array(ROWS).fill(0), history: [] },
  store.get('mw-stats', {})
);
if (!Array.isArray(stats.dist)) stats.dist = new Array(ROWS).fill(0);
// Хуучин 6 оролдлоготой хувилбараас шилжүүлэх: илүү савнуудыг сүүлийнхэд нэгтгэнэ
if (stats.dist.length > ROWS) {
  const extra = stats.dist.slice(ROWS).reduce((a, b) => a + b, 0);
  stats.dist = stats.dist.slice(0, ROWS);
  stats.dist[ROWS - 1] += extra;
}
while (stats.dist.length < ROWS) stats.dist.push(0);
if (!Array.isArray(stats.history)) stats.history = [];

function recordFinish(won, tries) {
  const prevStreak = stats.streak;
  stats.played++;
  if (won) {
    stats.wins++;
    stats.streak = (stats.lastWonGame === GAME_NO - 1) ? stats.streak + 1 : 1;
    stats.lastWonGame = GAME_NO;
    if (stats.streak > stats.maxStreak) stats.maxStreak = stats.streak;
    stats.dist[tries - 1]++;
  } else {
    stats.streak = 0;
  }
  stats.history.unshift({
    n: GAME_NO,
    won: won,
    tries: tries,
    streak: stats.streak,
    hints: state.hints.used,
    date: `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  });
  stats.history = stats.history.slice(0, 30);
  store.set('mw-stats', stats);
  renderDash(stats.streak > prevStreak);
}

/* ============================================================
   8. Board & keyboard construction
   ============================================================ */

const board = document.getElementById('board');
const tiles = [];

for (let r = 0; r < ROWS; r++) {
  const row = document.createElement('div');
  row.className = 'row';
  row.setAttribute('role', 'row');
  const rowTiles = [];
  for (let c = 0; c < WORD_LEN; c++) {
    const tile = document.createElement('div');
    tile.className = 'tile';
    tile.setAttribute('role', 'gridcell');
    tile.setAttribute('aria-label', `${r + 1}-${c + 1}`);
    row.appendChild(tile);
    rowTiles.push(tile);
  }
  board.appendChild(row);
  tiles.push(rowTiles);
}

const keyboard = document.getElementById('keyboard');
const keyButtons = {};

function makeSpacer(cls) {
  const span = document.createElement('span');
  span.className = cls || 'kb-spacer';
  span.setAttribute('aria-hidden', 'true');
  return span;
}

function makeActionKey(key, label) {
  const btn = document.createElement('button');
  btn.className = 'key key-action' + (key === 'ШАЛГАХ' ? ' key-enter' : ' key-back');
  btn.type = 'button';
  btn.textContent = key;
  btn.dataset.key = key;
  // Хэл солиход applyLanguage() энэ шошгыг шинэчилнэ
  btn.dataset.i18nAria = key === 'ШАЛГАХ' ? 'kbEnter' : 'kbBack';
  btn.setAttribute('aria-label', label);
  btn.addEventListener('click', () => handleKey(key));
  keyButtons[key] = btn;
  return btn;
}

function renderKeyboard() {
  keyboard.innerHTML = '';
  let index = 0;

  // 23 үсэг: 8 / 8 / 7. Мөр бүр ижил 8 нэгжийн өргөнтэй байхын тулд
  // 7 үсэгтэй мөрөнд хоёр талд нь хагас зай тавина — товч бүр ижил өргөнтэй.
  DAILY_KB.rows.forEach(rowLetters => {
    const kbRow = document.createElement('div');
    kbRow.className = 'kb-row';
    const needsPad = rowLetters.length < 8;

    if (needsPad) kbRow.appendChild(makeSpacer('kb-spacer-half'));

    rowLetters.forEach(ch => {
      const btn = document.createElement('button');
      btn.className = 'key';
      btn.type = 'button';
      btn.textContent = ch;
      btn.dataset.key = ch;
      btn.style.setProperty('--i', index++);
      btn.addEventListener('click', () => handleKey(ch));
      kbRow.appendChild(btn);
      keyButtons[ch] = btn;
    });

    if (needsPad) kbRow.appendChild(makeSpacer('kb-spacer-half'));
    keyboard.appendChild(kbRow);
  });

  // Үйлдлийн товчнууд — цагаан толгойн товчнуудаас тусад нь, том бай
  const actionRow = document.createElement('div');
  actionRow.className = 'kb-row kb-row-actions';
  actionRow.appendChild(makeActionKey('ШАЛГАХ', t('kbEnter')));
  actionRow.appendChild(makeActionKey('⌫', t('kbBack')));
  keyboard.appendChild(actionRow);

  if (document.visibilityState === 'visible' && settings.animations) {
    keyboard.classList.add('kb-animate');
    setTimeout(() => keyboard.classList.remove('kb-animate'), 1300);
  }
}

renderKeyboard();

/* ============================================================
   9. Game flow
   ============================================================ */

let curRow = 0;
let curCol = 0;
let gameOver = false;
let isRevealing = false;
const absentLetters = new Set();

function stateLabel(s) {
  return s === 'green' ? t('stateGreen') : s === 'gold' ? t('stateGold') : t('stateAbsent');
}

function announce(msg) { document.getElementById('announcer').textContent = msg; }

function updateActiveTile() {
  document.querySelectorAll('.tile.active').forEach(el => el.classList.remove('active'));
  if (gameOver || curRow >= ROWS || curCol >= WORD_LEN) return;
  tiles[curRow][curCol].classList.add('active');
}

// Санамжаар нээгдсэн үсгүүдийг идэвхтэй мөрөнд сүүдэр болгож харуулна
function renderGhosts() {
  tiles.forEach((row, r) => row.forEach((tile, c) => {
    const g = state.hints.revealed[c];
    if (g && r === curRow && !gameOver) tile.setAttribute('data-ghost', g);
    else tile.removeAttribute('data-ghost');
  }));
}

function flashKey(letter, cls) {
  const btn = keyButtons[letter];
  if (!btn) return;
  btn.classList.remove(cls);
  void btn.offsetWidth;
  btn.classList.add(cls);
  setTimeout(() => btn.classList.remove(cls), 400);
}

function addLetter(letter) {
  if (curCol >= WORD_LEN) return;
  const tile = tiles[curRow][curCol];
  tile.textContent = letter;
  tile.classList.add('filled');
  tile.setAttribute('aria-label', letter);
  curCol++;
  sfx.key();
  flashKey(letter, 'pressed');
  updateActiveTile();
  renderGhosts();
}

function delLetter() {
  if (curCol <= 0) return;
  curCol--;
  const tile = tiles[curRow][curCol];
  tile.textContent = '';
  tile.classList.remove('filled');
  tile.setAttribute('aria-label', '');
  sfx.del();
  updateActiveTile();
  renderGhosts();
}

const KEY_RANK = { green: 3, gold: 2, absent: 1 };

function colorKeyboard(guess, statuses) {
  for (let i = 0; i < WORD_LEN; i++) {
    const letter = guess[i];
    const btn = keyButtons[letter];
    if (!btn) continue;
    const current = ['green', 'gold', 'absent'].find(c => btn.classList.contains(c));
    if (!current || KEY_RANK[statuses[i]] > KEY_RANK[current]) {
      btn.classList.remove('green', 'gold', 'absent');
      btn.classList.add(statuses[i]);
      btn.setAttribute('aria-label', `${letter} — ${stateLabel(statuses[i])}`);
      if (statuses[i] === 'absent') {
        absentLetters.add(letter);
        btn.disabled = true;
      } else {
        // Нэг таалтад үсэг эхэнд absent, сүүлд green/gold гарч болно
        // (ж: «хатах» vs «босох» — «х» нь absent ба green хоёулаа).
        // Товч зөвхөн ОДООГООР үгэнд байхгүй нь тогтоогдсон үед л хаагдана,
        // тиймээс дэвшихэд заавал буцааж нээнэ.
        absentLetters.delete(letter);
        btn.disabled = false;
      }
    }
  }
}

function rejectRow(msg) {
  showToast(msg);
  announce(msg);
  sfx.error();
  const row = board.children[curRow];
  row.classList.add('shake');
  setTimeout(() => row.classList.remove('shake'), 480);
}

// Хатуу горим: илчлэгдсэн мэдээллийг заавал ашиглах ёстой
function hardModeError(guess) {
  if (!settings.hardMode) return null;
  const known = { greens: {}, required: {} };
  state.guesses.forEach(g => {
    const st = evaluateGuess(g, TARGET);
    st.forEach((s, i) => {
      if (s === 'green') known.greens[i] = g[i];
      else if (s === 'gold') known.required[g[i]] = (known.required[g[i]] || 0) + 1;
    });
  });
  for (const pos in known.greens) {
    if (guess[pos] !== known.greens[pos]) {
      return t('hardNeedGreen')(Number(pos) + 1, known.greens[pos]);
    }
  }
  for (const letter in known.required) {
    const need = known.required[letter];
    const have = [...guess].filter(c => c === letter).length;
    if (have < need) return t('hardNeedLetter')(letter);
  }
  return null;
}

function submitGuess() {
  if (isRevealing) return;
  if (curCol < WORD_LEN) { rejectRow(t('tooShort')); return; }

  let guess = '';
  for (let c = 0; c < WORD_LEN; c++) guess += tiles[curRow][c].textContent;

  if (!VALID_GUESSES.has(guess)) { rejectRow(t('notInDict')); return; }

  const hardErr = hardModeError(guess);
  if (hardErr) { rejectRow(hardErr); return; }

  const statuses = evaluateGuess(guess, TARGET);
  const revealRow = curRow;
  isRevealing = true;

  statuses.forEach((status, c) => {
    const tile = tiles[revealRow][c];
    setTimeout(() => {
      tile.classList.add('flip');
      setTimeout(() => {
        tile.classList.add(status);
        tile.setAttribute('aria-label', `${guess[c]} — ${stateLabel(status)}`);
        sfx.reveal(c);
      }, FLIP_HALF);
    }, c * FLIP_STAGGER);
  });

  setTimeout(() => {
    colorKeyboard(guess, statuses);
    isRevealing = false;
    state.guesses.push(guess);
    announce(statuses.map((s, i) => `${guess[i]} ${stateLabel(s)}`).join(', '));

    if (guess === TARGET) {
      gameOver = true;
      state.done = true;
      state.won = true;
      recordFinish(true, revealRow + 1);
      celebrateRow(revealRow);
      sfx.win();
      announce(t('win'));
      setTimeout(() => showEndScreen(true, t('praise')[revealRow]), 1150);
    } else if (revealRow === ROWS - 1) {
      gameOver = true;
      state.done = true;
      recordFinish(false, ROWS);
      sfx.lose();
      setTimeout(() => showEndScreen(false), 700);
    } else {
      curRow++;
      curCol = 0;
    }
    store.set('mw-state', state);
    updateActiveTile();
    renderGhosts();
  }, 4 * FLIP_STAGGER + 480);
}

function celebrateRow(r) {
  tiles[r].forEach((tile, c) => setTimeout(() => tile.classList.add('win'), c * 80));
}

function handleKey(k) {
  if (isRevealing) return;
  if (gameOver) {
    if (k === 'ШАЛГАХ') openOverlay('overlay-end');
    return;
  }
  if (k === 'ШАЛГАХ') { flashKey(k, 'pressed'); submitGuess(); }
  else if (k === '⌫') { flashKey(k, 'pressed'); delLetter(); }
  else if (TODAY_LETTERS.has(k) && !absentLetters.has(k)) addLetter(k);
}

document.addEventListener('keydown', (e) => {
  if (document.querySelector('.overlay.show')) {
    if (e.key === 'Escape') closeAllOverlays();
    return;
  }
  if (e.key === 'Backspace') { handleKey('⌫'); return; }
  if (e.key === 'Enter') { handleKey('ШАЛГАХ'); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  const letter = e.key.toLowerCase();
  if (letter.length !== 1 || !ALPHABET.includes(letter)) return;
  if (!TODAY_LETTERS.has(letter)) { showToast(t('notOnKb')(letter)); return; }
  if (absentLetters.has(letter)) { flashKey(letter, 'nudge'); return; }
  handleKey(letter);
});

/* ============================================================
   10. Hint system
   ============================================================ */

const hintBtn = document.getElementById('btn-hint');
const hintCount = document.getElementById('hint-count');

function hintsLeft() { return HINTS_PER_DAY - state.hints.used; }

function renderHintButton() {
  hintCount.textContent = hintsLeft();
  hintBtn.disabled = gameOver || hintsLeft() <= 0;
}

function useHint() {
  if (gameOver) { showToast(t('hintOver')); return; }
  if (hintsLeft() <= 0) { showToast(t('hintNone')); return; }

  const rng = makeRng(seedFor(GAME_NO + 977 * (state.hints.used + 1), TARGET));

  // 1-р санамж: үгэнд байхгүй нэг үсгийг хасна (хамгийн "сэтгэл татам" нь)
  const removable = DAILY_KB.letters
    .filter(ch => !TARGET.includes(ch) && !absentLetters.has(ch))
    .sort((a, b) => LETTER_FREQ[b] - LETTER_FREQ[a]);

  // 2-р санамж: хараахан ногоон болоогүй нэг байрлалыг хэлнэ
  const knownGreens = new Set();
  state.guesses.forEach(g => evaluateGuess(g, TARGET).forEach((s, i) => { if (s === 'green') knownGreens.add(i); }));
  const openPositions = [0, 1, 2, 3, 4]
    .filter(i => !knownGreens.has(i) && state.hints.revealed[i] === undefined);

  let done = false;
  if (state.hints.used === 0 && removable.length) {
    const letter = removable[0];
    state.hints.eliminated.push(letter);
    applyEliminated(letter);
    showToast(t('hintEliminated')(letter));
    announce(t('hintEliminated')(letter));
    done = true;
  } else if (openPositions.length) {
    const pos = openPositions[Math.floor(rng() * openPositions.length)];
    state.hints.revealed[pos] = TARGET[pos];
    renderGhosts();
    showToast(t('hintRevealed')(pos + 1, TARGET[pos]));
    announce(t('hintRevealed')(pos + 1, TARGET[pos]));
    done = true;
  } else if (removable.length) {
    const letter = removable[0];
    state.hints.eliminated.push(letter);
    applyEliminated(letter);
    showToast(t('hintEliminated')(letter));
    done = true;
  }

  if (!done) { showToast(t('hintNone')); return; }

  state.hints.used++;
  sfx.hint();
  store.set('mw-state', state);
  renderHintButton();
}

// Санамжаар хассан үсгийг гар дээр саарал болгоно (тоглолтын логикт нөлөөлөхгүй)
function applyEliminated(letter) {
  const btn = keyButtons[letter];
  if (!btn) return;
  btn.classList.remove('green', 'gold');
  btn.classList.add('absent');
  btn.disabled = true;
  btn.setAttribute('aria-label', `${letter} — ${t('stateAbsent')}`);
  absentLetters.add(letter);
}

hintBtn.addEventListener('click', useHint);

/* ============================================================
   11. Toast + modals
   ============================================================ */

let toastTimer = null;

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2100);
}

let lastFocused = null;

function openOverlay(id) {
  closeAllOverlays();
  const overlay = document.getElementById(id);
  lastFocused = document.activeElement;
  overlay.hidden = false;
  setTimeout(() => overlay.classList.add('show'), 20);
  const closeBtn = overlay.querySelector('.modal-close');
  if (closeBtn) closeBtn.focus();
}

function closeOverlay(overlay) {
  overlay.classList.remove('show');
  setTimeout(() => { overlay.hidden = true; }, 260);
  if (lastFocused && lastFocused.focus) lastFocused.focus();
}

function closeAllOverlays() {
  document.querySelectorAll('.overlay.show').forEach(closeOverlay);
}

document.querySelectorAll('.overlay').forEach(overlay => {
  overlay.addEventListener('click', (e) => { if (e.target === overlay) closeOverlay(overlay); });
  overlay.querySelectorAll('[data-close]').forEach(btn =>
    btn.addEventListener('click', () => closeOverlay(overlay))
  );
});

/* ============================================================
   12. Stats rendering
   ============================================================ */

function statCells() {
  const winPct = stats.played ? Math.round(stats.wins / stats.played * 100) : 0;
  return [
    [stats.played, t('played4')],
    [winPct + '%', t('winPct')],
    [stats.streak, t('streak4')],
    [stats.maxStreak, t('maxStreak')]
  ].map(([num, label]) =>
    `<div class="stat-cell"><div class="stat-num">${num}</div><div class="stat-label">${label}</div></div>`
  ).join('');
}

function renderStatsModal() {
  document.getElementById('stat-grid').innerHTML = statCells();

  const maxCount = Math.max(1, ...stats.dist);
  const todayTries = (state.done && state.won) ? state.guesses.length : -1;
  document.getElementById('dist').innerHTML = stats.dist.map((count, i) => {
    const width = Math.max(8, Math.round(count / maxCount * 100));
    const cls = 'dist-bar' + (count > 0 ? ' has-wins' : '') + (i + 1 === todayTries ? ' today' : '');
    return `<div class="dist-row">
      <span class="dist-n">${i + 1}</span>
      <div class="dist-track"><div class="${cls}" style="width:${width}%">${count || ''}</div></div>
    </div>`;
  }).join('');

  const historyEl = document.getElementById('history');
  if (!stats.history.length) {
    historyEl.innerHTML = `<p class="history-empty">${t('historyEmpty')}</p>`;
  } else {
    historyEl.innerHTML = stats.history.slice(0, 10).map(h =>
      `<div class="history-row">
        <span class="history-no">#${h.n}</span>
        <span class="history-date">${h.date}</span>
        ${h.hints ? '<span class="history-no">💡</span>' : ''}
        ${h.won && h.streak > 1 ? `<span class="history-no">🔥${h.streak}</span>` : ''}
        <span class="history-result ${h.won ? 'won' : 'lost'}">${h.won ? h.tries + '/' + ROWS : 'X/' + ROWS}</span>
      </div>`
    ).join('');
  }
}

function renderDash(celebrate) {
  const winPct = stats.played ? Math.round(stats.wins / stats.played * 100) : 0;
  document.getElementById('dash-streak-num').textContent = stats.streak;
  document.getElementById('dash-winrate').textContent = winPct + '%';
  document.getElementById('dash-played').textContent = stats.played;
  if (celebrate && settings.animations) {
    const card = document.getElementById('dash-streak');
    card.classList.remove('celebrate');
    void card.offsetWidth;
    card.classList.add('celebrate');
  }
}

/* ============================================================
   13. Share
   ============================================================ */

function shareGridRows() {
  return state.guesses.map(g =>
    evaluateGuess(g, TARGET).map(s => s === 'green' ? '🟩' : s === 'gold' ? '🟨' : '⬜').join('')
  );
}

function shareScore() {
  return (state.won ? state.guesses.length : 'X') + '/' + ROWS;
}

function buildShareText() {
  const hint = state.hints.used ? ' 💡' : '';
  const streakLine = (state.won && stats.streak > 1) ? '\n' + t('streakLine')(stats.streak) : '';
  return `${t('brandName')} #${GAME_NO} — ${shareScore()}${hint}\n\n${shareGridRows().join('\n')}${streakLine}\n\n${SITE_URL}`;
}

function renderShareCard() {
  if (!state.guesses.length) return;
  document.getElementById('share-head').textContent = `${t('brandName')} #${GAME_NO}`;
  document.getElementById('share-score').textContent = shareScore() + (state.hints.used ? ' 💡' : '');
  document.getElementById('share-grid').innerHTML = shareGridRows().join('<br>');
  document.getElementById('share-streak').textContent =
    (state.won && stats.streak > 1) ? t('streakLine')(stats.streak) : '';
}

const shareBtn = document.getElementById('btn-share');

shareBtn.addEventListener('click', async () => {
  const text = buildShareText();
  if (navigator.share) {
    try { await navigator.share({ text }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  copyText(text);
});

function copyConfirmed() {
  showToast(t('copied'));
  sfx.copy();
  shareBtn.classList.remove('copied');
  void shareBtn.offsetWidth;
  shareBtn.classList.add('copied');
  setTimeout(() => shareBtn.classList.remove('copied'), 600);
}

function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(copyConfirmed).catch(() => fallbackCopy(text));
  } else {
    fallbackCopy(text);
  }
}

function fallbackCopy(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); copyConfirmed(); }
  catch (e) { showToast(t('copyFailed')); }
  document.body.removeChild(ta);
}

/* ============================================================
   14. End screen
   ============================================================ */

function showEndScreen(won, title) {
  document.getElementById('end-emoji').textContent = won ? '🎉' : '😔';
  document.getElementById('end-title').textContent = won ? (title || t('win')) : t('lose');
  document.getElementById('end-answer').textContent = TARGET;

  const def = DEFINITIONS[TARGET];
  const meaningEl = document.getElementById('end-meaning');
  const labelEl = document.getElementById('end-meaning-label');
  if (def) {
    meaningEl.textContent = def.charAt(0).toUpperCase() + def.slice(1);
    labelEl.hidden = false;
    meaningEl.hidden = false;
  } else {
    labelEl.hidden = true;
    meaningEl.hidden = true;
  }

  renderShareCard();
  document.getElementById('end-stats').innerHTML = statCells();
  openOverlay('overlay-end');
}

/* ============================================================
   15. Countdown — drives today card, ring and end modal
   ============================================================ */

const todayCountdown = document.getElementById('today-countdown');
const endCountdown = document.getElementById('end-countdown');
const ringFill = document.getElementById('ring-fill');
const RING_LEN = 2 * Math.PI * 19;
let newWordReady = false;

ringFill.style.strokeDasharray = RING_LEN.toFixed(2);

function tickCountdown() {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const diff = midnight - new Date();

  if (diff <= 0) {
    if (!newWordReady) {
      newWordReady = true;
      todayCountdown.textContent = t('newWordShort');
      endCountdown.textContent = t('newWordReady');
      ringFill.style.strokeDashoffset = '0';
      showToast(t('newWord'));
      notifyNewWord();                 // SW байхгүй орчны нөөц зам ('page')
      // Хуудсыг нээлттэй орхиж шөнө дунд болоход SW-г сэрээх өөр үйл явдал
      // тохиолдохгүй байж болно. Тиймээс зөвхөн ШАЛГУУЛАХ мессеж илгээнэ —
      // 'mw-reminder' бол тохиргооны синк тул хуваарийг маргааш руу түлхэж,
      // яг энэ мөчийн дохиог устгах байсан. Давхардлаас sw.js-ийн
      // lastShownDay хамгаална — энд нэмэлт хамгаалалт хэрэггүй.
      checkReminderInSW();
    }
    return;
  }

  const h = String(Math.floor(diff / 3600000)).padStart(2, '0');
  const m = String(Math.floor(diff % 3600000 / 60000)).padStart(2, '0');
  const s = String(Math.floor(diff % 60000 / 1000)).padStart(2, '0');
  const txt = `${h}:${m}:${s}`;
  todayCountdown.textContent = txt;
  endCountdown.textContent = txt;

  // Ring нь өдрийн үлдсэн хугацааг харуулна
  const fraction = diff / 86400000;
  ringFill.style.strokeDashoffset = (RING_LEN * (1 - fraction)).toFixed(2);

  setTimeout(tickCountdown, 1000);
}

document.querySelector('.today-card').addEventListener('click', () => {
  if (newWordReady) location.reload();
});

/* ------------------------------------------------------------
   Өдрийн сануулгын чадамж:
     'none'       — мэдэгдэл огт байхгүй
     'page'       — SW алга (ж: file://) — хуудас нээлттэй үед л
     'foreground' — SW мэдэгдэнэ, гэхдээ хаалттай үед сэрээх API алга
     'background' — хаалттай үед ч сэрээх боломжтой
   ------------------------------------------------------------ */
function reminderCapability() {
  if (!('Notification' in window)) return 'none';
  if (!('serviceWorker' in navigator)) return 'page';
  if (!('ServiceWorkerRegistration' in window) ||
      !('showNotification' in ServiceWorkerRegistration.prototype)) return 'page';

  // iOS Safari: SW мэдэгдэл дэмждэг ч хаалттай үед сэрээх боломжгүй
  const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) ||
                (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS) return 'foreground';

  // PeriodicSyncManager энгийн табд ч ил гардаг. Арын сануулга нь зөвхөн
  // суулгасан (standalone) апп дээр бодитоор ажилладаг тул хоёуланг шалгана.
  return ('PeriodicSyncManager' in window && isInstalledApp()) ? 'background' : 'foreground';
}

// Апп суулгасан (standalone) горимд ажиллаж байгаа эсэх
function isInstalledApp() {
  const standalone = window.matchMedia &&
                     window.matchMedia('(display-mode: standalone)').matches;
  return standalone === true || navigator.standalone === true;
}

// SW байхгүй үеийн нөөц зам — зөвхөн 'page' чадамжтай орчинд ажиллана
function notifyNewWord() {
  if (!settings.remind) return;
  if (reminderCapability() !== 'page') return;   // бусад тохиолдолд SW хариуцна
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try { new Notification(t('remindTitle'), { body: t('remindBody') }); } catch (e) {}
}

// Зөвхөн «мэдэгдэх цаг болсон уу» гэж SW-гээс шалгуулна.
// Тохиргоо, хуваарийг огт хөндөхгүй.
async function checkReminderInSW() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    reg.active && reg.active.postMessage({ type: 'mw-check' });
  } catch (e) { /* SW бэлэн биш бол чимээгүй өнгөрнө */ }
}

// Тохиргоог SW рүү дамжуулна. Текст/дүрсийг байгаа орчуулгаас нь авч
// өгснөөр SW шинэ загвар зохиох шаардлагагүй.
async function syncReminderToSW() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.ready;
    const iconEl = document.querySelector('link[rel="icon"]');
    reg.active && reg.active.postMessage({
      type: 'mw-reminder',
      enabled: !!settings.remind,
      title: t('remindTitle'),
      body: t('remindBody'),
      icon: iconEl ? iconEl.href : undefined
    });

    // Боломжтой бол хаалттай үед сэрээх бүртгэл (Chromium, суулгасан PWA)
    if (settings.remind && 'periodicSync' in reg) {
      try {
        const status = await navigator.permissions.query({ name: 'periodic-background-sync' });
        if (status.state === 'granted') {
          await reg.periodicSync.register('mw-daily-reminder', { minInterval: 12 * 60 * 60 * 1000 });
        }
      } catch (e) {}
    } else if (!settings.remind && 'periodicSync' in reg) {
      try { await reg.periodicSync.unregister('mw-daily-reminder'); } catch (e) {}
    }
  } catch (e) { /* SW бэлэн биш бол чимээгүй өнгөрнө */ }
}

/* ============================================================
   16. Settings UI
   ============================================================ */

function syncSettingsUI() {
  document.querySelectorAll('[data-theme-choice]').forEach(btn =>
    btn.setAttribute('aria-pressed', String(btn.dataset.themeChoice === settings.theme))
  );
  document.querySelectorAll('[data-lang-choice]').forEach(btn =>
    btn.setAttribute('aria-pressed', String(btn.dataset.langChoice === settings.lang))
  );
  document.getElementById('set-sound').setAttribute('aria-checked', String(!!settings.sound));
  document.getElementById('set-anim').setAttribute('aria-checked', String(!!settings.animations));
  document.getElementById('set-hard').setAttribute('aria-checked', String(!!settings.hardMode));
  document.getElementById('set-remind').setAttribute('aria-checked', String(!!settings.remind));

  const remindBtn = document.getElementById('set-remind');
  const remindDesc = document.getElementById('remind-desc');
  const cap = reminderCapability();
  if (cap === 'none') {
    remindBtn.disabled = true;
    remindBtn.style.opacity = '0.4';
    remindDesc.textContent = t('setRemindNo');
  } else if (cap === 'background') {
    remindDesc.textContent = t('setRemindDescInstalled');
  } else {
    // Хаалттай үед сэрээх боломжгүйг нуухгүй, шууд хэлнэ.
    // Суулгах зөвлөмжийг зөвхөн үнэхээр тус болох үед л нэмнэ —
    // periodic sync огт байхгүй орчинд (ж: iOS) амлалт өгөхгүй.
    const installWouldHelp = ('PeriodicSyncManager' in window) && !isInstalledApp();
    remindDesc.textContent = installWouldHelp
      ? t('setRemindDescFg') + ' ' + t('setRemindDescInstallHint')
      : t('setRemindDescFg');
  }
}

document.querySelectorAll('[data-theme-choice]').forEach(btn =>
  btn.addEventListener('click', () => {
    settings.theme = btn.dataset.themeChoice;
    applySettings(); saveSettings(); syncSettingsUI();
  })
);

document.querySelectorAll('[data-lang-choice]').forEach(btn =>
  btn.addEventListener('click', () => {
    settings.lang = btn.dataset.langChoice;
    applySettings(); saveSettings(); applyLanguage(); syncSettingsUI();
  })
);

document.getElementById('set-sound').addEventListener('click', () => {
  settings.sound = !settings.sound;
  saveSettings(); syncSettingsUI();
  if (settings.sound) sfx.key();
});

document.getElementById('set-anim').addEventListener('click', () => {
  settings.animations = !settings.animations;
  applySettings(); saveSettings(); syncSettingsUI();
});

document.getElementById('set-hard').addEventListener('click', () => {
  // Тоглоом эхэлсэн бол дунд нь солиход шударга бус болно
  if (state.guesses.length && !state.done) { showToast(t('hardLocked')); return; }
  settings.hardMode = !settings.hardMode;
  saveSettings(); syncSettingsUI();
  showToast(settings.hardMode ? t('hardOn') : t('hardOff'));
});

document.getElementById('set-remind').addEventListener('click', async () => {
  if (!('Notification' in window)) return;
  if (settings.remind) {
    settings.remind = false;
    saveSettings(); syncSettingsUI();
    syncReminderToSW();
    return;
  }
  let perm = Notification.permission;
  if (perm === 'default') {
    try { perm = await Notification.requestPermission(); } catch (e) { perm = 'denied'; }
  }
  if (perm === 'granted') {
    settings.remind = true;
    showToast(t('remindOn'));
  } else {
    settings.remind = false;
    showToast(t('remindDenied'));
  }
  saveSettings(); syncSettingsUI();
  syncReminderToSW();
});

/* ============================================================
   17. Header / footer wiring
   ============================================================ */

function openHelp() { openOverlay('overlay-help'); playHelpDemo(); }
function openStats() { renderStatsModal(); openOverlay('overlay-stats'); }
function openSettings() { syncSettingsUI(); openOverlay('overlay-settings'); }

function playHelpDemo() {
  if (!settings.animations) return;
  document.querySelectorAll('.mini-tile.demo-green, .mini-tile.demo-gold, .mini-tile.demo-absent')
    .forEach((tile, i) => {
      tile.classList.remove('reveal');
      void tile.offsetWidth;
      setTimeout(() => tile.classList.add('reveal'), 300 + i * 350);
    });
}

document.getElementById('btn-help').addEventListener('click', openHelp);
document.getElementById('footer-help').addEventListener('click', openHelp);
document.getElementById('btn-stats').addEventListener('click', openStats);
document.getElementById('footer-stats').addEventListener('click', openStats);
document.getElementById('btn-end-stats').addEventListener('click', openStats);
document.getElementById('btn-settings').addEventListener('click', openSettings);
document.getElementById('footer-settings').addEventListener('click', openSettings);

/* ============================================================
   18. Init
   ============================================================ */

function restoreState() {
  state.guesses.forEach((guess, r) => {
    const statuses = evaluateGuess(guess, TARGET);
    for (let c = 0; c < WORD_LEN; c++) {
      const tile = tiles[r][c];
      tile.textContent = guess[c];
      tile.classList.add('filled', statuses[c]);
      tile.setAttribute('aria-label', `${guess[c]} — ${stateLabel(statuses[c])}`);
    }
    colorKeyboard(guess, statuses);
  });
  (state.hints.eliminated || []).forEach(applyEliminated);
  curRow = Math.min(state.guesses.length, ROWS - 1);
  curCol = 0;
  if (state.done) {
    gameOver = true;
    setTimeout(() => showEndScreen(state.won, t('restored')), 500);
  }
}

function maybeShowOnboarding() {
  if (state.guesses.length || stats.played) return;
  if (store.get('mw-onboarded', false)) return;
  setTimeout(() => { openHelp(); store.set('mw-onboarded', true); }, 600);
}

applySettings();
applyLanguage();
syncSettingsUI();

document.getElementById('today-num').textContent = GAME_NO;
document.getElementById('footer-gameno').textContent = GAME_NO;
document.getElementById('daily-fact').textContent =
  FACTS[((GAME_NO % FACTS.length) + FACTS.length) % FACTS.length];

if (!store.ok) setTimeout(() => showToast(t('noStorage')), 1200);

restoreState();
updateActiveTile();
renderGhosts();
renderDash();
renderHintButton();
tickCountdown();
maybeShowOnboarding();

/* ============================================================
   19. Dev audit — console: auditKeyboards()
   ============================================================ */

function auditKeyboards() {
  const problems = [];
  DAILY_WORDS.forEach((word, i) => {
    if (word.length !== 5) problems.push(`${word}: 5 үсэг биш (${word.length})`);
    if ([...word].some(ch => !ALPHABET.includes(ch))) problems.push(`${word}: танихгүй тэмдэгт`);
    const kb = buildDailyKeyboard(word, i, DICT);
    const set = new Set(kb.letters);
    if (kb.letters.length !== KB_SIZE) problems.push(`${word}: ${kb.letters.length} товч`);
    if (set.size !== KB_SIZE) problems.push(`${word}: давхардсан товч`);
    for (const ch of word) if (!set.has(ch)) problems.push(`${word}: «${ch}» гарт байхгүй — ШИЙДЭГДЭХГҮЙ!`);
    if (kb.playable < MIN_PLAYABLE) problems.push(`${word}: зөвхөн ${kb.playable} үг бичих боломжтой`);
  });
  const dups = DAILY_WORDS.filter((w, i) => DAILY_WORDS.indexOf(w) !== i);
  if (dups.length) problems.push('Давхардсан үгс: ' + [...new Set(dups)].join(', '));
  if (problems.length) console.warn('⚠ Асуудлууд:\n' + problems.join('\n'));
  else console.log(`✓ ${DAILY_WORDS.length} өдрийн үг бүгд зөв.`);
  return problems;
}

/* ============================================================
   20. PWA — service worker (progressive enhancement)
   Дэмжигдээгүй, эсвэл file:// дээр нээсэн, эсвэл хөтөч хориглосон
   тохиолдолд чимээгүй өнгөрнө — тоглоом хэвийн ажиллана.
   ============================================================ */

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { type: 'module' })
    .then(() => { if (settings.remind) syncReminderToSW(); })
    .catch(() => {});
}

// Development-only console hook: app.js is an ES module, so auditKeyboards() is
// module-scoped and cannot be called from DevTools. This is the one deliberate
// global exposure — no other app function or variable is put on window.
window.auditKeyboards = auditKeyboards;
