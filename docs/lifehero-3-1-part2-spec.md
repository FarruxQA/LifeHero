# LifeHero 3.1, часть 2: таймер фокуса как бой и личный рейд

## 0. Решения
- Блок 5 минут — единица отображения. Урон по рейду считается только из записей с `entry.raid === raid.id`. Таймер ничего не начисляет.
- Урон за день: `raw = Σ counted` (минуты после дневного лимита), `blocks5 = floor(raw / 5) * 5`. Дробление записей не даёт выгоды (3×7 и 1×21 → 20).
- Отмена таймера в режиме рейда = «Закончить раньше»: минуты подставляются в форму, урон не теряется. Теряется только шаг комбо (записи короче `DONE_MIN = 15` не дают комбо).
- Бонусы питомцев и перков на урон рейда не действуют.
- Урон и трофей не хранятся, пересчитываются из лога (инвариант 1). Поля `damage`, `trophy` из файла отбрасываются.
- Броня не задним числом: `doneOn: null | 'YYYY-MM-DD'`. `armorAt(d) = max(0, raid.armor - count(subtasks: doneOn && doneOn <= d))`.
- Экономика: урон рейда не даёт XP и монет. Трофей — только запись.

## 1. Схема (P2-A)
`emptyState()`: `raids: []`, `raidSeq: 0`.
Рейд: `{ id: /^r[1-9]\d{0,2}$/, name: 1..40, targetMinutes: 60..2400 шаг 15, armor: 0..3, subtasks: [{ id: /^s[1-9]$/, text: 1..60, doneOn }] ≤5, archived?: true }`.
- `entry.raid` (необязательно, по `RAID_ID`), `state.timer.raid` (по `RAID_ID`).
- Константы: `RAID_MIN=60`, `RAID_MAX_MIN=2400`, `RAID_STEP=15`, `RAID_ARMOR_MAX=3`, `RAID_SUBTASKS=5`, `RAID_MAX=50`, `BLOCK_MIN=5`, `RAID_TROPHIES` (8–10 русских названий).
- `nextRaidId(raids, seq)` → `r${max(seq, ids)+1}` или `null` при 50 рейдах.

**parseState:** `raids` — массив, первые 50; невалидные id, повторы и пустое имя отбрасываются. `name.trim().slice(0,40)`. `targetMinutes` clamp и шаг 15, по умолчанию 600. `armor` clamp 0..3. Подзадачи: уникальный id, текст ≤60, первые 5, `doneOn = validDate ? x : null`. `archived` только `=== true`. `damage`, `trophy` игнорируются. `raidSeq = max(seq ∈ [0,1e6], ids)`.
Запись не теряется: если `entry.raid` не проходит `RAID_ID`, поле удаляется, запись остаётся. Если рейда нет в списке, поле остаётся, `summary` его игнорирует.
Таймер: `raid` сохраняется только при валидном id.

## 2. Правила (P2-A, `logic.js`)
- `focusBlocks(min) = Math.floor(min / BLOCK_MIN)`.
- `summary(log, today, extra)`, `extra.raids` (по умолчанию `[]`):
  - в цикле по записям: `raidDay[e.raid][date] += counted` для рейдов из `extra.raids`;
  - после цикла для каждого рейда даты по возрастанию; `dmg = floor(floor(raw/5)*5*(4 - armorAt(date)) / 4)`;
  - `damage = min(targetMinutes, Σ dmg)`; первая дата, где сумма достигла цели → `trophy = { name: RAID_TROPHIES[fnv1a32(raid.id + date) % RAID_TROPHIES.length], date }`.
  - записи после победы XP дают, урон рейду не добавляют.
- Выход: `summary.raids = { [id]: { hp, damage, armor: armorAt(today), phase: bossPhase(damage, hp), trophy, active } }`, `active = !archived && !trophy`; `summary.raid` — первый активный или `null`.
- `armorAt` и трофей считаются только по данным лога и `extra.raids`.

## 3. Таймер (P2-C)
- Старт с рейдом: `state.timer = { category, start, raid }`. Экран: «Блок N · до следующего m:ss», превью урона с подписью «засчитается при сохранении записи».
- «Закончить раньше» подставляет минуты в форму, а не сбрасывает их.
- Тост при коротком фокусе: «Урон засчитан. Комбо начисляется за записи от 15 минут».
- `prefers-reduced-motion` и `calmMotion`: без тряски и анимации удара.

## 4. Пакеты
- **P2-A — `logic.js`, `test.js`**: экспорт `RAID_*`, `BLOCK_MIN`, `RAID_TROPHIES`, `focusBlocks`, `nextRaidId`, `makeEntry({..., raid})`, `summary(..., {raids})` → `raids`, `raid`; `parseState` с `raids`, `raidSeq`, `timer.raid`, `entry.raid`.
- **P2-C — `app.js`, `index.html`, `style.css`, `sw.js`**: карточка рейда (форма: название, цель select 60–2400 шаг 15, броня 0–3, до 5 подзадач), полоска HP, иконки брони, чекбоксы подзадач (отметить: `doneOn = today`; снять — только если `doneOn === today`; отмеченную удалить нельзя), трофей, «В архив» и «Удалить» (только без записей), select «Рейд» в форме записи, блок 5 минут в таймере. Текст только `textContent`/`el()`. `CACHE_NAME` поднимается ровно один раз, в P2-C.

## 5. Тест-кейсы (`test.js`, даты ≥ V3_FROM)
Обозначения: `R(o) = { id:'r1', name:'Диплом', targetMinutes:600, armor:0, subtasks:[], ...o }`, `S(log, raids) = summary(log, '2026-12-10', { raids })`.
1. Запись код 25 мин, `raid:'r1'`, 12-05 → `damage === 25`.
2. 3×7 мин за день → 20; 1×21 мин → 20.
3. 4×4 мин за день → 15.
4. учеба 100+100 мин за день → 120 (лимит).
5. Без `raid` или `raid:'r9'` → 0; после `parseState` у записи остаётся `raid === 'r9'`.
6. Броня 2, 40 мин → 20; броня 3, 25 мин → 6.
7. Не задним числом: броня 1, подзадача `doneOn:'2026-12-06'`, по 40 мин 12-05 и 12-06 → 70.
8. Цель 60, 30 мин 12-05 и 45 мин 12-07 → `damage === 60`, `trophy.date === '2026-12-07'`, имя из `RAID_TROPHIES[fnv1a32('r1'+'2026-12-07') % len]`.
9. Перевёрнутый лог из 8 даёт тот же `trophy`.
10. Для одного лога с `raid` и без него совпадают `totalXp`, `coinsEarned`, `boss.damage`.
11. Питомцы `focusdragon` и `kitten` дают одинаковый `damage`.
12. Фикстура Python и `{log:[...]}` → `raids: []`, `raidSeq: 0`, записи на месте.
13. Санитизация: имя 50 → 40; `targetMinutes` 10→60, 5000→2400, 100→105; `armor` 7→3, -1→0; 7 подзадач → 5; `doneOn:'bad'` → null; `damage`/`trophy` из файла отсутствуют; дубль `r1` и id `'x1'` отброшены; `raidSeq` = max.
14. `makeEntry({..., raid:'r1'}).raid === 'r1'`; `raid:'<b>'` → поля нет.
15. Архивный рейд и рейд с трофеем: `active === false`, `summary.raid === null`.
16. `focusBlocks(4)===0`, `focusBlocks(5)===1`, `focusBlocks(29)===5`; `nextRaidId([],3)==='r4'`; 50 рейдов → null.
17. `timer.raid: 'r2'` сохраняется, `'zz'` отбрасывается.
