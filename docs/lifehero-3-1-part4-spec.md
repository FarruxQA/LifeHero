# LifeHero 3.1, часть 4: «соки»

База: HEAD ab7c884. XP и монеты не меняются, кроме монет сундука.
Владение файлами: logic.js, test.js, sound.js, style.css, app.js, index.html. Не трогать: share.js, duel.js, test-part5.js.

## 1. Фон по часам (только визуал)
- logic.js: `skyPhase(hour)`: 'dawn' для 5–7, 'day' для 8–16, 'dusk' для 17–20, 'night' для 21–4. Для нецелого или вне 0–23 — 'day'.
- app.js: `applySky()` ставит на body ровно один класс `sky-<фаза>` по `new Date().getHours()`. Если надет купленный фон (state.equipped.bg), классы `sky-*` снимаются. Вызов из render() и из существующего setInterval только при смене фазы.
- style.css: тонировка героя через `#avatar::after` (pointer-events: none, полупрозрачный градиент). Для sky-day тонировки нет. Reduced-motion и body.calm уже гасят переходы.

## 2. Тряска при крите
- style.css: `@keyframes crit-shake` — сдвиг по X ±4px, 0.35 с. `#hero-card.crit-shake { animation: crit-shake .35s }`. Трясётся только карточка героя.
- app.js, addEntry, ветка crit: `if (!reduceMotion())` → remove / void offsetWidth / add('crit-shake'), как сделано для levelup.

## 3. Растущий тон
- sound.js: `play(name, step)`. step влияет только на 'done' и 'crit'. Пентатоника `OFF = [0,2,4,7,9,12]`: частота × `2 ** (OFF[min(k,5)] / 12)`, k = step − 1. step целое ≥ 1, иначе 1. Без step звучит как раньше.
- app.js: `sfx(name, pattern, step)` передаёт step. В addEntry: `entry.date === today() ? Math.max(1, after.combo.today) : 1`. Сброс на следующий день сам: combo.today пересчитывается из лога за сегодня.

## 4. Сундук дня (logic.js)
- `CHEST_FROM = V3_FROM`. `CHEST_ITEMS` — 8 безделушек (строки, только textContent).
- `chestFor(date)`: h = fnv1a32('chest|' + date). Если h % 4 !== 0 → `{date, coins: 5 + (h>>>8) % 11, item: null}`, иначе `{date, coins: 0, item: CHEST_ITEMS[(h>>>8) % 8]}`. Math.random нет.
- Условие — как у fullDays: q === 3 (закрыты квесты трёх базовых категорий) и date ≥ CHEST_FROM.
- summary, новый параметр extra.chestOpened: монеты сундуков прошлых дней (date < today) засчитываются всегда; монеты сегодняшнего сундука — только если chestOpened?.date === today.
- Результат: `chestToday: { ready, opened, ...chestFor(today) } | null`, `chests: [{date, coins, item}]` по возрастанию даты, `chestCoins` — прибавляется в coinsEarned.
- Бонусы питомца, перка, буста на сундук не действуют: сумма фиксирована.
- Лазейки: дробление не помогает (один сундук на дату); переброс (30 монет) дороже сундука (≤15); записи «за вчера» закрывают вчерашний сундук, как и квесты; удаление записи убирает сундук при пересчёте; купить сундук нельзя.
- emptyState: `chestOpened: null`. parseState: `chestOpened = validDate(data.chestOpened?.date) ? {date} : null`; строка, число, массив → null.
- api: экспорт skyPhase, chestFor, synergy, CHEST_FROM, CHEST_ITEMS, SYNERGIES.
- app.js: summary() передаёт chestOpened. Когда сундук готов — тост «Сундук дня готов!». Кнопка «Открыть сундук» видна при ready && !opened; по нажатию `state.chestOpened = {date: today()}`, save(), вывод «+N монет» или «Находка: X» через textContent.
- index.html: в карточке «Квесты дня» `<div id="chest" hidden>` с `<button id="chest-open">` и `<p id="chest-result">`.

## 5. Синергия — только визуал
Бонус XP или слота нечестен: XP только за минуты; класс меняется бесплатно, предметы не датированы; предметы покупаются за монеты; слот уже продаётся.
- logic.js: `SYNERGIES`: coder + kitten + visor → «Ночной хакер»; scholar + cyberowl + aura-bolt → «Озарение»; athlete + firefox + wings → «Феникс»; universal + axolotl + cape → «Звёздный странник». `synergy(look, petId, equipped)` → `{id, name, color} | null`, color из LOOK.cls. Предмет надет, если `equipped[item.slot] === item.id`.
- app.js: в render() `#hero-card.synergy`, `style.setProperty('--syn', color)`, подпись в `#synergy` через textContent «Синергия: Ночной хакер»; иначе hidden.
- style.css: `#hero-card.synergy { box-shadow: 0 0 0 2px var(--syn), 0 0 14px var(--syn) }`.
- index.html: `<p id="synergy" hidden>` в #hero-card.

## 6. Пакеты
- A: logic.js + test.js (правила: §1 skyPhase, §4 chest, §5 synergy, parseState/emptyState).
- B: sound.js (§3 step).
- C: style.css + index.html + app.js — после A (использует экспорт).

## 7. Тесты (test.js, до финального console.log)
1. skyPhase: [5,8,17,21,4,'x',24] → ['dawn','day','dusk','night','night','day','day'].
2. chestFor одной даты дважды → deepStrictEqual.
3. На 400 датах от CHEST_FROM: coins 0 или 5..15; item null или из CHEST_ITEMS; ровно одно из coins/item непусто; оба типа встречаются.
4. День ≥ CHEST_FROM с тремя закрытыми квестами, today = следующий день: coinsEarned больше на chestFor(d).coins.
5. Тот же лог с today = d без chestOpened: ready true, opened false, chestCoins 0; с chestOpened {date: d} сумма добавляется.
6. Два квеста из трёх, либо квесты своих категорий: ready false, chests пуст.
7. День до CHEST_FROM: chests пуст, coinsEarned как раньше.
8. Дробление: 3 квеста одной записью и 10 записями по частям дают одинаковый chestCoins.
9. pet robodog, перк merchant и boost не меняют chestCoins.
10. parseState: без поля → null; {date:'2026-12-05'} сохраняется; строка, {date:'bad'}, массив → null; Python-лог грузится, chestOpened === null.
11. synergy({cls:'coder'}, 'kitten', {face:'visor'}) → id 'coder', color '#ff5c8a'; чужой питомец, не надетый предмет, неизвестный класс → null.
12. summary одинаков при любых look и equipped; в исходнике summary нет слова synergy.
13. В logic.js нет Math.random и document (даже в комментариях).

Замечание: существующие ассерты с точным coinsEarned для дат ≥ 2026-12-04 с тремя закрытыми квестами могут сдвинуться из-за сундука: пакет A должен их перепроверить и указать в отчёте.
