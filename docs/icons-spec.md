# Пиксельные иконки вместо эмодзи

Цель: в интерфейсе нет эмодзи. Пиксельный герой, pets.js и русский текст не меняются.
Миграций нет: `icon` не хранится в состоянии, `parseState` не трогаем.

## 1. Контракт `icons.js` (пакет A)

IIFE по образцу logic.js: `module.exports = api` в Node, `root.Icons = api` в браузере.

    Icons.svg(name: string) => string   // '' для неизвестного имени
    Icons.NAMES: string[]               // все имена

- Данные: `const B = { name: ['8 символов 0/1' x 8], ... }`, сверху вниз. Object.freeze.
- Проверка имени: `Object.hasOwn(B, name)`, чтобы 'constructor' и '__proto__' давали ''.
- Вывод (кэшировать по имени), один `<path>`, на каждый пиксель `M{x} {y}h1v1h-1z`:
  `<svg class="px" viewBox="0 0 8 8" width="1em" height="1em" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true" focusable="false"><path d="..."/></svg>`
- Анимаций и inline-style нет (CSP `default-src 'self'` это допускает).
- Битмапы ниже — эскизы. Можно править пиксели, но не имена и не формат 8x8.

### Нужно сейчас (44)
    code     01111110 01000010 01000010 01000010 01111110 11111111 11111111 00000000
    book     11100111 10011001 10011001 10011001 10011001 10011001 11100111 00011000
    muscle   00000000 11000011 11000011 11111111 11111111 11000011 11000011 00000000
    home     00011000 00111100 01111110 11111111 01111110 01100110 01100110 00000000
    pencil   00000110 00001111 00011110 00111100 01111000 11110000 11100000 11000000
    tasks    11011111 00000000 11011111 00000000 11011111 00000000 11011111 00000000
    theater  01111110 11111111 10011001 11111111 11111111 10111101 11000011 01111110
    timer    00111100 00011000 01111110 11101111 11101111 11100111 11111111 01111110
    paw      01100110 01100110 00000000 11000011 00111100 01111110 01111110 00111100
    target   00111100 01000010 10011001 10100101 10100101 10011001 01000010 00111100
    chart    00000000 00000011 00000011 00011011 00011011 11011011 11011011 11111111
    coin     00111100 01111110 11100111 11011011 11011011 11100111 01111110 00111100
    flame    00010000 00110000 00111000 01111100 01101110 11000110 11000110 01111100
    bolt     00001110 00011100 00111000 01111110 00011100 00111000 00110000 01100000
    skull    01111110 11111111 10011001 10011001 11111111 11100111 01111110 01011010
    boss     10000001 11000011 11111111 10011001 11111111 10000001 11011011 01111110
    sword    00000011 00000111 00001110 01011100 00111000 00110000 01001000 10000000
    gem      00000000 01111110 11011011 11111111 01111110 00111100 00011000 00000000
    star     00011000 00111100 11111111 01111110 00111100 01100110 01000010 00000000
    lock     00111100 01000010 01000010 11111111 11100111 11100111 11111111 00000000
    check    00000000 00000001 00000011 10000110 11001100 01111000 00110000 00000000
    save     11111110 11000111 11000111 11111111 10000001 10000001 10000001 11111111
    down     00011000 00011000 00011000 00011000 11111111 01111110 00111100 00011000
    up       00011000 00111100 01111110 11111111 00011000 00011000 00011000 00011000
    gear     00011000 11011011 11111111 01100110 01100110 11111111 11011011 00011000
    sound    00010000 00110010 11110001 11110101 11110101 11110001 00110010 00010000
    vibrate  00111100 00100100 10100101 10100101 10100101 00100100 00111100 00000000
    sun      00011000 01000010 00111100 10111101 10111101 00111100 01000010 00011000
    dice     11111111 10000001 10100101 10000001 10000001 10100101 10000001 11111111
    refresh  00111101 01000011 10000111 10000000 10000001 10000001 01000010 00111100
    cart     11000000 01111111 01000001 01111110 01000000 01111110 00100100 00000000
    clover   01100110 11100111 11100111 00011000 11100111 11100111 01100110 00000000
    ice      10011001 01011010 00111100 11111111 11111111 00111100 01011010 10011001
    bag      00111100 00011000 01111110 11111111 11100111 11111111 11100111 01111110
    sprout   00000000 11000011 11100111 01111110 00011000 00011000 00011000 01111110
    mountain 00011000 00111100 00100100 01111110 01111110 11111111 11111111 00000000
    crit     10001001 01001010 00111100 01111111 11111110 00111100 01010010 10010001
    rocket   00011000 00111100 00100100 00111100 00111100 01111110 11011011 00011000
    kitten   10000001 11000011 11111111 10011001 11111111 11100111 01111110 00111100
    owl      01000010 01111110 10011001 10011001 11111111 11100111 01111110 00100100
    fox      10000001 11000011 11111111 11011011 11111111 01111110 00111100 00011000
    dog      11000011 11111111 11011011 11111111 01100110 01111110 00111100 00000000
    dragon   00000110 00001111 00111111 01111100 11111000 11111110 01100111 01000001
    axolotl  10000001 01111110 11011011 11111111 11100111 01111110 00100100 00000000

### Запас (не рисовать сейчас)
quest, shield, trophy, sparkle, cross, leaf, heart, cape, wings, visor, moon, sleep,
mute, bell, crown, mask, cat, scroll.

## 2. Правило каналов вывода

| Канал | Действие |
|---|---|
| toast, `#say` (coach), правила (540-548), PET_SAYS, floatNum, `<option>`, текст кнопок через `button()`, bossBlock | эмодзи удалить, иконку не ставить. `🪙` во floatNum заменить на «монет» |
| Заголовки и метки (`b`, `small`, `li`, `h2` онбординга, чипы, бейдж комбо) | `ico(name)` отдельным дочерним узлом; текст игрока — строкой-потомком `el()` (textNode) |
| index.html | `<span data-icon="name"></span>` рядом с текстом, никогда не на самом элементе с текстом или `<input>` |

## 3. Пакет B: logic.js
- CATS: код→code, учеба→book, спорт→muscle. LOOK.cls: coder→code, scholar→book, athlete→muscle, universal→star.
- PETS: kitten→kitten, cyberowl→owl, firefox→fox, robodog→dog, focusdragon→dragon, axolotl→axolotl.
- PERKS: focus→target, merchant→bag, lucky→clover, slayer→sword, iron→ice.
- Награды (302-310): first→sprout, task10→check, streak3→flame, streak7→bolt, streak30→mountain,
  full→star, boss→sword, xp1000→gem, code10→code.
- SHOP.name (39-42): убрать эмодзи и пробел перед текстом: «Кибер-визор», «Плащ героя», «Крылья феникса», «Аура молний».
- `Легенда ★` не трогать (★ — не эмодзи, на нём держится тест).

## 4. Пакет B: app.js
Помощник рядом с `el` (innerHTML получает только константы из icons.js, неизвестное имя даёт ''):

    const ico = (name) => { const s = el('span'); s.innerHTML = Icons.svg(name); return s; };

При старте: `document.querySelectorAll('[data-icon]').forEach((n) => { n.innerHTML = Icons.svg(n.dataset.icon); });`

- 96-103: убрать эмодзи и `${a.icon} ` из строк toast. 107: `+${coins} монет`.
- 149: `phrase = G.coach(...)` без иконки питомца.
- 154/155/157: `replaceChildren(ico('flame'|'coin'|'bolt'), ' ' + текст)`, у combo текст «Комбо ×N».
- 159: `el('b', {}, ico(c.icon), ' ' + stat + ...)`.
- 163-170: buffs `[name, text]`, 168→'bolt', 169→'ice'; рендер `el('span', {}, ico(icon))`.
- 182: `ico(m >= c.quest ? 'check' : c.icon)`; 183: в `small` вместо `🪙` — `ico('coin')`.
- 187-188: убрать `🏆 `. 195: `ico(cat.icon)`, затем `' ' + t.text` как textNode. 196: `ico('timer'), ' ' + t.when`.
- 227: `ico(cat), ` ${minutes} мин`, e.done ? ico('check') : null, e.pet ? ico(petInfo(e.pet).icon) : null`.
- 253: `button(`Купить · ${price}`)`, затем `.prepend(ico('coin'))`. 278-282: убрать эмодзи из `name`.
- 291 optionRow: после создания кнопки `if (x.icon) node.prepend(ico(x.icon))`. 299: label `(x) => x.name`.
- 332: убрать иконку питомца из текста. 342: `how` без `🪙` — узлы `ico('coin'), ' ' + ...`.
- 344: `'Активен'` + `prepend(ico('check'))`. 348/356/380: убрать `${x.icon} ` из toast.
- 360/372: `el('b', {}, ico(x.icon), ' ' + x.name)`. 388: `ico(a.got ? a.icon : 'lock')`. 389: `ico('coin'), ' 50'`.
- 393 row(label, key, on, icon): `el('span', {}, ico(icon), ' ' + label)`; 406-408 → sound / vibrate / sun.
- 431-438: items `[icon, label, text]` → code/book/muscle, bolt «Комбо», crit «Криты», skull «Босс дня»;
  рендер `el('b', {}, ico(i), ' ' + label)`.
- 457: `button(c.name)` + `prepend(ico(c.icon))`. 462/474/485: `el('h2', {}, ico('rocket'|'tasks'|'timer'), ' ' + текст)`.
- 472, 533-534 (`option`): только `c.label`. 533 `span` метки: `ico(c.icon), ' ' + c.label`.
- 487, 489, 539-548, 606-607, 618, 655: эмодзи удалить.
- `✕` (207, 229) — не эмодзи, оставить.

## 5. Пакет B: index.html
- Подключить `<script src="icons.js"></script>` перед `app.js`.
- 17 sword; 31 pencil (только иконка, aria-label уже есть); 41-45 home, tasks, theater, paw, chart —
  `<button data-tab="today"><span data-icon="home"></span><span>Сегодня</span></button>`;
  52 save; 59 chart; 82 timer; 89 target; 91 skull; 92 boss; 112 theater; 115 dice; 117 refresh;
  130 cart; 138 paw; 144 star; 154 gear; 162 down; 163 up (span до текста, `<input>` не трогать).

## 6. Пакет A: icons.js, style.css, sw.js
- style.css:

      .px { width: 1em; height: 1em; vertical-align: -.125em; flex: none; }
      nav button span[data-icon] { font-size: 1.4rem; line-height: 0; }  /* сильнее, чем nav button span */

  Анимаций у `.px` нет, prefers-reduced-motion их не касается. Зоны нажатия уже ≥44px
  (`button { min-height: 44px }`). Проверить кнопку `#rename` без текста: ширина ≥44px.
- sw.js: добавить `'icons.js'` в FILES, `CACHE_NAME = 'lifehero-v7'`. Изменённые logic.js, app.js и index.html
  уже есть в FILES.

Контракт A↔B: имена из §1 и `Icons.svg(name) → string`. B использует только имена из списка «сейчас».

## 7. Тесты (test.js, пакет B)

    const fs = require('fs'); const I = require('./icons.js');
    const PICT = /\p{Extended_Pictographic}/u;
    for (const f of ['logic.js', 'app.js', 'index.html'])
      assert.ok(!PICT.test(fs.readFileSync(f, 'utf8')), `эмодзи в ${f}`);
    assert.ok(!/\$\{[^}]*\.icon\b/.test(fs.readFileSync('app.js', 'utf8')), 'имя иконки попало в текст');
    const used = [...Object.values(G.CATS), ...G.PETS, ...G.PERKS, ...G.LOOK.cls,
      ...G.summary([], '2026-03-10').awards].map((x) => x.icon);
    for (const n of [...used, ...I.NAMES])
      assert.match(I.svg(n), /^<svg [^<]*viewBox="0 0 8 8"[^<]*><path d="(M[0-7] [0-7]h1v1h-1z)+"\/><\/svg>$/, n);
    for (const n of ['nope', 'constructor', '__proto__', '<img>']) assert.strictEqual(I.svg(n), '');

Ручная проверка: светлая и тёмная темы, 360px и ПК, нижняя навигация, импорт файла работает.

Порядок слияния: пакет A должен быть готов раньше B, иначе тест с `require('./icons.js')` упадёт.
