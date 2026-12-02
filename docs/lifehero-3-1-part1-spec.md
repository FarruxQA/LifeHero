# LifeHero 3.1 — PART 1: стадии питомцев, пробуждение, вылазки по локациям

База: HEAD 909d6e4. Всё ниже — визуал и забава: ни одна функция не меняет XP, монеты, комбо, криты и урон.
Проверка: `summary(log)` до и после 3.1 даёт одинаковые `stats`, `coinsEarned`, `crits`, `boss` (тест 13).

## (a) Стадии питомца: Малыш → Адепт → Легенда

**Пороги (XP профиля при активном питомце):** `PET_STAGES = [{id:'baby',name:'Малыш',from:0}, {id:'adept',name:'Адепт',from:500}, {id:'legend',name:'Легенда',from:2000}]`.
Обоснование: 500 XP в одной категории — около 4-го уровня навыка героя. 2000 XP — около 6–8 недель регулярной учёбы или спорта. Быстрее дневных лимитов стадию не поднять.

**Профиль питомца** (`logic.js`, `petProfile(petId, catId, map)`):
- kitten → `код`; cyberowl → `учеба`; firefox → `спорт`;
- robot → только свои категории (`map[cat].custom`);
- robodog, focusdragon, axolotl → все категории (осознанное упрощение: эффект только визуальный).

**Подсчёт в `summary`:** после вычисления `x` записи:
`if (PET_BY[e.pet] && petProfile(e.pet, e.category, map)) petXp[e.pet] += x;`
- `x` уже учитывает лимиты, дедуп, late cap и бонусы; дробление записей не помогает, лимит общий на день.
- Записи без `entry.pet` (Python-версия, старые) никому не засчитываются.
- Смена `state.pet` не влияет на `petXp`: `summary` читает только `entry.pet`.
- Результат: `s.petXp = { [petId]: number }` для всех `PETS`, по умолчанию 0. В состоянии ничего нового не хранится.

**`petStage(xp)`** → `{ stage: 0|1|2, id, name, into, need, next }`. `next` — порог следующей стадии, на Легенде `null`. Стадия влияет только на спрайт и подписи.

## (b) Пробуждение без наказаний

- `WAKE_MIN = 2`. `petAwake(log, today, wokeOn)` → `true`, если `wokeOn === today` или в `log` есть запись с `date === today` и `minutes >= WAKE_MIN` (любая категория).
- Тап по спящему питомцу: `state.petWokeOn = today()`, `save()`, звук `wake`, настроение `tap`. Опыта и монет нет.
- Новое поле `petWokeOn: null | 'YYYY-MM-DD'` в `emptyState`. В `parseState` принимается только `validDate`, иначе `null`.
- Наказаний нет: стадия не падает, `petXp` не убывает. Тексты без вины: «Сладко спит. Погладь или сделай дело на 2 минуты — проснётся».
- Запись на 1 минуту больше не будит питомца (порог 2 минуты, осознанно).
- `app.js:petState`: `if (!G.petAwake(state.log, today(), state.petWokeOn)) return 'sleep';`.

## (c) Вылазки по локациям

`EXPEDITION_LOCATIONS` (порядок фиксирован, первая — по умолчанию):

| id | name | пулы (минимум) |
|---|---|---|
| `forest` | Кибер-лес | opens ≥4, events ≥4, endings ≥3, souvenirs ≥6 |
| `archive` | Архив Древнего Кода | то же |
| `peak` | Пик Выносливости | то же |

Строки — короткие константы на русском, до 80 символов, без имени игрока. Пример (archive): opens «Питомец нашёл пыльную дверь с надписью README.»; events «Внутри шептали старые перфокарты.»; endings «Обратно шёл, мурлыча забытый алгоритм.»; souvenirs «Бит чётности», «Перфокарта №42».

`expeditionTale(x)` → `{ location: {id, name}, lines: string[2..3], souvenir }`:
- `loc = LOC_BY[x.location] ?? EXPEDITION_LOCATIONS[0]`; `h = fnv1a32(`${x.date}|${x.petId}|${loc.id}`)`;
- `lines = [opens[h % n1], events[(h >>> 8) % n2]]`, плюс `endings[(h >>> 16) % n3]`, если `((h >>> 24) & 1) === 1`;
- `souvenir = souvenirs[(h >>> 4) % n4]`. Ничего из этого не хранится.
- Экономика не меняется: 60 монет (`EXPEDITION_COST`), одна в день (дедуп по дате в `parseState`), без XP. `coins()` не трогаем.
- `expeditionFind` оставить экспортом (тесты и обратная совместимость); в UI заменить на `expeditionTale`.

**parseState (вылазки):** к объекту добавляется `location: LOC_BY[x.location] ? x.location : 'forest'`. Старый формат `{id,date,petId,cost,note}` валиден. `cost` по-прежнему принудительно `EXPEDITION_COST`.

## Контракт между пакетами

**P1-A `logic.js` экспортирует:** `PET_STAGES`, `WAKE_MIN`, `EXPEDITION_LOCATIONS` (`[{id,name}]` + пулы), `petStage(xp)`, `petAwake(log, today, wokeOn)`, `expeditionTale(x)`. `summary(...).petXp`, `emptyState().petWokeOn === null`, `expeditions[i].location ∈ {'forest','archive','peak'}`.

**P1-B `pets.js`:** `Pets.render(id, state, stage = 0)`. `stage` приводится к `0|1|2`. В корневой `<g>` добавляется класс `pet-stage-<n>`.
- Малыш: `transform="translate(4 8) scale(3.5)"`.
- Адепт: `scale(4)` + медальон цвета `c` (2×2 px на груди) + полоса шарфа цвета `c`.
- Легенда: как Адепт + пиксельная корона `#ffd34d` над головой + ореол `<g class="pet-aura">` (мерцание через CSS).
- Все значения — константы, данных игрока в SVG нет.
- `avatar.js:14` (тоже P1-B): передать `opts.petStage` третьим аргументом в `Pets.render`.

**P1-B `sound.js`:** `TUNES.wake = [N(440,0,0.08,'triangle'), N(660,0.08,0.08,'triangle'), N(880,0.16,0.16,'triangle')]`.

**P1-C `app.js` / `index.html` / `style.css` / `sw.js`:**
- `sceneOpts`: `petStage: G.petStage(s.petXp[state.pet] || 0).stage`. `petSvg(id, mood, stage)` в сетке питомцев.
- Карточка питомца: «Стадия: Адепт · 820 / 2000 XP» и полоска прогресса (`aria-valuenow`). Только `textContent`. Для robot без своих категорий — подсказка «Растёт от своих категорий».
- `petTap`: если спит → `state.petWokeOn = today()`, `save()`, `sfx('wake', 20)`, тост «Проснулся! …»; иначе как сейчас. Обработчик `keydown` (Enter/Space) сохранить.
- Вылазки: три кнопки-радио локаций (`role="radiogroup"`, по умолчанию `forest`). Запись `{ id, date, petId, cost, note:'', location }`. После отправки — блок «Последняя вылазка»: строки истории через `textContent` и «Сувенир: …». Список последних 5: `дата · локация · сувенир`.
- `style.css`: `.pet-aura` анимация; в `@media (prefers-reduced-motion: reduce)` и `.calm` — `animation: none`.
- `sw.js`: `CACHE_NAME 'lifehero-v11' → 'lifehero-v12'`. Убедиться, что `logic.js`, `pets.js`, `avatar.js`, `sound.js`, `app.js`, `index.html`, `style.css` в `FILES`.

Порядок: P1-A и P1-B параллельно. P1-C после P1-A.

## Тест-кейсы (`test.js`, P1-A)
1. `petStage`: 0, 499 → 0; 500, 1999 → 1; 2000, 99999 → 2; `petStage(2000).next === null`; `petStage(120).need === 500`.
2. `[rec(d,'код',100,{pet:'kitten'})]` → `petXp.kitten === 165` (150·1.1).
3. Та же запись без `pet` → `petXp.kitten === 0`, `stats['код'].xp === 150`.
4. `rec(d,'код',60,{pet:'cyberowl'})` → `petXp.cyberowl === 0`.
5. Дробление: 30 записей код по 10 мин с kitten === одна на 300 мин (лимит 240 → 396).
6. `petXp` складывается по `entry.pet` разных питомцев; смена `extra.pet` не меняет `petXp`.
7. robot: запись в своей категории `c1` с `pet:'robot'` → > 0; запись в `код` → 0.
8. axolotl: записи в код + спорт с `pet:'axolotl'` → сумма их `x`.
9. `petAwake`: пусто → false; запись 1 мин сегодня → false; 2 мин → true; запись вчера → false; `wokeOn === today` → true; `wokeOn` вчера → false.
10. `expeditionTale` детерминирован: два вызова deepEqual; `lines.length ∈ [2,3]`; `souvenir` — непустая строка из пула локации.
11. `tale({...x, location:'peak'}).location.name === 'Пик Выносливости'`; без `location` → `'forest'`.
12. `parseState` вылазок: старый `{id,date,petId,cost:5,note}` → `location 'forest'`, `cost 60`; `'mars'` → `'forest'`; `'archive'` сохраняется; две в одну дату → одна.
13. Экономика не тронута: `coins(s, owned, exps)` одинаков для вылазок разных локаций; `stats`, `coinsEarned` зафиксированы числами.
14. `parseState`: `petWokeOn` `'2026-13-40'`, `123`, отсутствует → `null`; `'2026-12-05'` → сохраняется.
15. Python `character.json` (`{log:[{date,category:'Код',minutes,note,done}]}`) грузится, `petXp` везде 0, `expeditions []`.
16. `expeditionFind` экспортирован и для старой вылазки возвращает строку из `EXPEDITION_FINDS`.
17. `logic.js` не содержит `Math.random` и `document`.
