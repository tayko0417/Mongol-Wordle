# Mongol Wordle — AI-д өгөх даалгаврын дараалал

## Алтан дүрэм
1. Нэг prompt = нэг жижиг ажил. "Бүхлээр нь хий" гэж хэзээ ч бүү хэл.
2. Алхам бүрийн дараа browser дээр өөрөө туршина. Ажиллахгүй бол дараагийн алхам руу ОРОХГҮЙ.
3. Алдаа гарвал алдааны текстийг (F12 → Console) яг хуулж AI-д өгнө.
4. Алхам бүрийн дараа файлаа хуулж хадгал (index.html → index_step3.html гэх мэт) — эвдэрвэл буцаж болно.
5. Ойлгоогүй мөр байвал "Explain what this line does" гэж асуу.

## Даалгаврууд (дарааллаар нь)

### 1. Суурь файл
> "Create a single index.html file with inline CSS and JS. When opened in a browser it should show the title 'Монгол Wordle'. Do not use any external libraries."
Шалгах: файлыг 2 дарахад хуудас нээгдэж гарчиг харагдана.

### 2. Тоглоомын тор (grid)
> "Add a 6-row by 5-column grid of empty square tiles, centered on the page. No game logic yet, just the visual layout."
Шалгах: 30 хоосон нүд эмх цэгцтэй харагдана.

### 3. Кирилл гар (keyboard UI)
> "Add an on-screen keyboard at the bottom of the page with all 35 Mongolian Cyrillic letters (а б в г д е ё ж з и й к л м н о ө п р с т у ү ф х ц ч ш щ ъ ы ь э ю я) arranged in 3-4 rows, plus a 'Backspace' key and an 'Enter' key. For now, clicking a key should only console.log the letter."
Шалгах: товч дарахад Console дээр үсэг гарна.

### 4. Бичих logic
> "Make the keyboard functional: clicking a letter fills the next empty tile in the current row, Backspace deletes the last letter, and no more than 5 letters can be typed per row. Also support typing with a physical keyboard (Mongolian Cyrillic input)."
Шалгах: үсэг бичигдэж, арилгаж болно.

### 5. Үгийн жагсаалт
> "Create a JS array called WORDS containing 100 common 5-letter Mongolian Cyrillic words. Also create a TARGET variable set to one word for testing."
АНХААР: AI монгол үг зохиож магадгүй! Жагсаалтыг ӨӨРӨӨ заавал уншиж, буруу үгсийг нь засна. Энэ бол чиний хамгийн чухал гар ажил.

### 6. Шалгах logic (гол хэсэг)
> "When Enter is pressed and the row has 5 letters, compare the guess to TARGET and color the tiles: correct letter in correct position = green, letter exists in the word but wrong position = yellow, letter not in the word = gray. Handle duplicate letters exactly like the official Wordle rules. Also color the on-screen keyboard keys accordingly."
Шалгах: өөрөө хэд хэдэн үгээр туршиж, ялангуяа давхар үсэгтэй үгээр шалга.

### 7. Хожих / хожигдох
> "Add win and lose states: if the guess matches TARGET show a congratulations message; after 6 failed attempts reveal the correct word. Disable all input once the game is over."

### 8. Өдрийн үг
> "Make TARGET deterministic based on today's date: compute the number of days since 2026-01-01 and use it modulo WORDS.length as the index. Everyone should get the same word on the same day."

### 9. Статистик + streak
> "Track games played, win percentage, and current/max streak in localStorage. Show these stats in a popup when the game ends."

### 10. Share товч
> "After the game ends, add a 'Хуваалцах' (Share) button that copies a result summary to the clipboard: a line like 'Монгол Wordle 12 — 4/6' followed by an emoji grid (🟩🟨⬜) showing the colors of each guess without revealing the letters."

### 11. Гоё болгох
> Утсан дээр сайхан харагдах, нүд будагдах animation, dark mode гэх мэт — нэг нэгээр нь англиар prompt өгнө (ж: "Add a flip animation when tiles are revealed", "Add a dark mode that follows the system setting", "Make the layout responsive for mobile screens").

### 12. Deploy
> GitHub Pages эсвэл Vercel дээр үнэгүй байршуулж, линкээ найзууддаа тараана. ("Explain step by step how to deploy this single index.html to GitHub Pages for free.")
