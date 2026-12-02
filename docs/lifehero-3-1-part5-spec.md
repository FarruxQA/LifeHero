# LifeHero 3.1, часть 5: карточка героя и дуэль без сервера

Владение файлами: только новые `share.js`, `duel.js`, `test-part5.js`. Не трогать: logic.js, test.js, app.js, index.html, sw.js, style.css, sound.js.
Нет сетевых запросов, Math.random, eval, innerHTML, сохранения в состоянии.

## 1. Подключение модулей
- Обёртка: `(function (root) { ... })(typeof window !== 'undefined' ? window : globalThis)`. В Node — `module.exports`, в браузере — `root.Share`, `root.Duel`.
- Правила: `G = typeof module !== 'undefined' ? require('./logic.js') : root.Game`.
- На верхнем уровне нельзя обращаться к document и window.
- `validDate` в logic.js не экспортируется: в duel.js своя копия `/^\d{4}-\d{2}-\d{2}$/.test(d) && G.shiftDay(d, 0) === d`.

## 2. share.js: карточка PNG
**buildShareData(s, state, today)** — чистая функция, s = G.summary(...). Возвращает:
`{ name, title: s.title, level: s.levels, totalXp: floor(s.totalXp), streak: s.streak.current, best: s.streak.best, pet: { name, stage }, boss: { name: s.bossTheme?.name || 'Робо-босс', damage, hp, defeated }, raid: s.raid ? { damage, hp, trophy: s.raid.trophy?.name || null } : null, date: today }`.
- pet.name из PETS[state.pet].name (фолбэк 'Котёнок-хакер'); pet.stage = G.petStage(s.petXp[state.pet] || 0).name.
- **name** — единственная строка от игрока: `String(state.name || 'Герой')`, удалить управляющие и bidi-символы `/[\u0000-\u001f\u007f‎‏‪-‮⁦-⁩]/g`, trim, `[...name].slice(0, 24).join('')`; пусто → 'Герой'.
- Название рейда в карточку не попадает; трофей — из RAID_TROPHIES (уже вычислен в summary).
- Числа: `Math.max(0, Math.floor(Number(x) || 0))`.

**async renderShareCard(data, canvas, sceneSvg)** — 1080×1080 через canvas.getContext('2d').
- Фон-градиент; текст только fillText: имя, звание, уровень, серия, питомец и стадия, полоса босса недели, полоса рейда (если есть), дата, подпись «LifeHero». Шрифт `system-ui, sans-serif` (веб-шрифты CSP запрещает). Длинное имя ужимать maxWidth.
- sceneSvg — строка из Avatar.render. Без xmlns Image её не загрузит: `svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')` если нет. Blob(type 'image/svg+xml') → URL.createObjectURL → Image → drawImage с imageSmoothingEnabled = false → revokeObjectURL. При onerror карточка рисуется без героя, без исключения.
- downloadCard(canvas, today): canvas.toBlob → a.download = 'lifehero-' + today + '.png' → click → setTimeout revoke 1000 мс.

## 3. duel.js: дуэль на 7 дней
Формат: `{ v: 1, start: 'YYYY-MM-DD', days: [7 × { minutes: { [key]: int } }] }`.
- DUEL_KEYS = ['код', 'учеба', 'спорт', 'свои']. Свои категории сводятся в 'свои' (лимит G.CUSTOM_DAY_LIMIT = 120). Названия, заметки, имя и питомец в данных не входят.
- **buildDuel(log, map, start)**: для i 0..6 d = G.shiftDay(start, i); G.byDay(log, map)[d]; ключ = CATS[cat] ? cat : (map[cat]?.custom ? 'свои' : пропуск); минуты суммируются и clamp. Будущие дни пустые.
- **encodeDuel(data)**: JSON.stringify → TextEncoder (UTF-8) → двоичная строка → btoa → base64url (`+/` → `-_`, без `=`). TextEncoder обязателен: ключи кириллические.
- **decodeDuel(str)**: граница доверия, возвращает объект или null.
  1. typeof string, длина 1..4096, `/^[A-Za-z0-9_-]+$/`, иначе null.
  2. try/catch: обратная замена, дополнение '=', atob, TextDecoder('utf-8', {fatal: true}), JSON.parse.
  3. o object, o.v === 1, validDate(o.start), Array.isArray(o.days) && length === 7.
  4. Новый объект собирается обходом DUEL_KEYS (защита от __proto__); значение берётся только при hasOwnProperty и проходит clampMin.
  5. clampMin(x) = Number.isFinite(+x) ? min(480, max(0, floor(+x))) : 0. Лишние поля молча отбрасываются.
- **scoreDay(day)** = Σ по DUEL_KEYS от min(minutes[k], limit(k)); limit(k) = CATS[k]?.limit ?? CUSTOM_DAY_LIMIT. Веса rate не используются.
- **compareDuel(mine, theirs, today)** → `{ me: {total, days}, them: {...}, winner, status, mismatch }`.
  - status: today < start → 'upcoming'; today > shiftDay(start, 6) → 'finished'; иначе 'active'.
  - winner заполняется только при 'finished', иначе null. mismatch: mine.start !== theirs.start → winner null.
- **duelLink(data, base)** = base.split('#')[0] + '#duel=' + encodeDuel(data).
- Ограничение: сервера нет, подделку ссылки не остановить. Дружеская дуэль на доверии, в интерфейсе одна строка об этом.

## 4. Интеграция (сделает интегратор после части 4)
- Кнопка «Поделиться»: data = Share.buildShareData(s, state, today); await Share.renderShareCard(data, canvas, Avatar.render(s, sceneOpts(s))); Share.downloadCard(canvas, today). canvas через document.createElement, в DOM не вставлять.
- «Вызвать на дуэль»: d = Duel.buildDuel(state.log, G.catalog(state.customCategories), G.weekStart(today)); ссылка Duel.duelLink(d, location.href) — в `<input readonly>` через .value, копирование через navigator.clipboard.writeText.
- Загрузка дуэли: код из /#duel=([A-Za-z0-9_-]+)/ (из поля или location.hash при загрузке и hashchange); Duel.decodeDuel(code); null → тост «Ссылка дуэли повреждена»; иначе compareDuel(buildDuel(state.log, map, their.start), their, today) и вывод через textContent; затем history.replaceState(null, '', location.pathname). Дуэль в state не сохраняется.
- Интегратор: index.html — `<script src="share.js">`, `<script src="duel.js">` перед app.js; sw.js — оба файла в FILES и CACHE_NAME +1; test.js — `require('./test-part5.js')` в конце.

## 5. test-part5.js (assert, только Node, минимум 12 проверок)
1. encode/decode дают deepStrictEqual, включая кириллические ключи.
2. encodeDuel подходит под `/^[A-Za-z0-9_-]+$/`.
3. decodeDuel → null для '', '!!', не-JSON, v: 2, start '2026-02-30', 6 и 8 дней, days не массив, строка длиной 5000.
4. -5 → 0, 1e9 → 480, 'abc' → 0, NaN → 0, 12.7 → 12.
5. Ключи __proto__, c1, <img> выбрасываются; Object.prototype.polluted === undefined.
6. buildDuel сводит c1 и c2 в 'свои'; неизвестная категория отбрасывается; будущие дни пустые.
7. scoreDay({код: 480, спорт: 300}) === 330.
8. 10 записей по 30 мин кода и одна на 300 мин дают одинаковый счёт.
9. compareDuel: до конца winner === null; после — 'me'/'them'/'draw'; разный start → mismatch.
10. buildShareData: имя 40 символов → 24 кодовые точки; ‮ и \n удаляются; пустое → 'Герой'.
11. JSON.stringify(buildShareData(...)) не содержит название рейда.
12. В share.js и duel.js нет Math.random, innerHTML, eval, fetch, XMLHttpRequest (проверка текста файла).
13. Детерминизм: два вызова buildShareData и buildDuel с одинаковыми входами равны.
renderShareCard и downloadCard требуют DOM — проверяются в браузере вручную.
