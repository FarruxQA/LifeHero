// node test.js
const assert = require('assert');
const G = require('./logic.js');

const rec = (date, category, minutes, extra = {}) => ({ date, category, minutes, ...extra });
const sum = (log, today = '2026-03-10') => G.summary(log, today);

// лимит дня общий для всех записей дня
assert.strictEqual(sum([rec('2026-03-10', 'код', 200), rec('2026-03-10', 'код', 100)]).stats['код'].xp, 360);
// бонус: не больше 3 в день и только от 15 минут
const done = rec('2026-03-10', 'код', 15, { done: true });
assert.strictEqual(sum(Array(4).fill(done)).stats['код'].xp, 60 * 1.5 + 60);
assert.strictEqual(sum([{ ...done, minutes: 10 }]).stats['код'].xp, 15);
// уровни и звания
assert.deepStrictEqual([0, 99.5, 100, 299.5, 300, 600].map(G.level), [1, 1, 2, 2, 3, 4]);
assert.deepStrictEqual([5, 6, 30, 55, 56].map(G.title), ['Новичок', 'Ученик', 'Практик', 'Мастер', 'Легенда ★1']);
// даты через границы месяца, года и високосный день
assert.strictEqual(G.shiftDay('2026-01-01', -1), '2025-12-31');
assert.strictEqual(G.shiftDay('2028-02-28', 1), '2028-02-29');
assert.strictEqual(G.weekStart('2026-03-08'), '2026-03-02'); // воскресенье
assert.strictEqual(G.weekStart('2026-03-09'), '2026-03-09'); // понедельник
// серия: один день отдыха прощается, два подряд обрывают
const dates = ['2026-03-07', '2026-03-08', '2026-03-09'];
assert.deepStrictEqual(G.streaks(dates, '2026-03-10'), { current: 3, best: 3 });
assert.deepStrictEqual(G.streaks(dates, '2026-03-11'), { current: 3, best: 3 });
assert.deepStrictEqual(G.streaks(dates, '2026-03-12'), { current: 0, best: 3 });
assert.deepStrictEqual(G.streaks(['2026-03-05', '2026-03-07', '2026-03-09'], '2026-03-09'), { current: 3, best: 3 });
assert.deepStrictEqual(G.streaks(['2026-03-05', '2026-03-08'], '2026-03-08'), { current: 1, best: 1 });
assert.deepStrictEqual(G.streaks([], '2026-03-08'), { current: 0, best: 0 });
// подсказки котёнка
const say = (log, day = '2026-03-11') => G.coach(sum(log, day), log, day);
assert.match(say([]), /Начни с малого/);
assert.match(say([rec('2026-03-01', 'код', 30)]), /С возвращением/);
assert.match(say([rec('2026-03-10', 'код', 30)]), /Что сделаем/);
assert.match(say([rec('2026-03-08', 'код', 30)], '2026-03-09'), /Новая неделя/);
assert.match(say([rec('2026-03-11', 'код', 240), rec('2026-03-11', 'учеба', 120)]), /Отдых/);
assert.match(say([rec('2026-03-11', 'учеба', 70)]), /всего 30 XP/);
assert.match(say([rec('2026-03-11', 'код', 20)]), /осталось 10 мин/);
assert.strictEqual(G.parseState(JSON.stringify({ log: [], tasks: [{ id: 1, category: 'код', text: 'a', when: 'утром' }] })).tasks[0].when, 'утром');
// квесты, монеты, покупки
const full = sum([rec('2026-03-10', 'код', 30), rec('2026-03-10', 'учеба', 30), rec('2026-03-10', 'спорт', 20)]);
assert.strictEqual(full.comboCoins, 0 + 2 + 4); // три записи ≥15 минут: комбо 2 и 4
assert.strictEqual(full.coinsEarned, 30 + 2 * 50 + full.comboCoins + full.crits.coins); // 3 квеста + «Первый шаг» и «Гармония»
assert.strictEqual(G.coins(full, []), full.coinsEarned);
assert.strictEqual(G.coins(full, ['visor']), Math.max(0, full.coinsEarned - 180));
// облик: старое сохранение без look получает облик по умолчанию, мусор отбрасывается,
// снятые с продажи футболки исчезают из покупок, и монеты за них возвращаются
const old = G.parseState(JSON.stringify({ log: [], owned: ['shirt-red', 'cape'], equipped: { shirt: 'shirt-red' } }));
assert.deepStrictEqual(old.look, G.emptyState().look);
assert.deepStrictEqual(old.owned, ['cape']);
assert.deepStrictEqual(old.equipped, {});
const look = G.parseState(JSON.stringify({ log: [], look: { cls: 'coder', outfit: '#24262d', hair: '"/><script>', skin: 'red' } })).look;
assert.deepStrictEqual(look, { style: 'pixel', cls: 'coder', outfit: '#24262d', hair: G.LOOK.hair[0][0], skin: G.LOOK.skin[0][0], figure: 'standard', hairStyle: 'short' });
assert.strictEqual(G.parseState(JSON.stringify({ log: [], look: { cls: 'god' } })).look.cls, 'universal');
// стиль рисовки и номер лица: только из списка и в пределах
const st = (look) => G.parseState(JSON.stringify({ log: [], look })).look;
// 3.0: остался только пиксельный герой, старые стили переводятся в pixel, номер лица отбрасывается
assert.strictEqual(st({ style: '3d' }).style, 'pixel');
assert.strictEqual(st({ style: 'classic' }).style, 'pixel');
assert.deepStrictEqual([st({ style: 'peeps', seed: 42 }).style, 'seed' in st({ style: 'peeps', seed: 42 })], ['pixel', false]);
assert.deepStrictEqual([st({ style: '<svg>', seed: -1 }).style, 'seed' in st({ seed: 99999 })], ['pixel', false]);
assert.strictEqual(G.coins(full, ['wings']), 0);
// босс недели считает только текущую неделю
assert.strictEqual(sum([rec('2026-03-02', 'код', 240)]).boss.damage, 0);
assert.strictEqual(sum([rec('2026-03-09', 'код', 240)]).boss.damage, 360);
// проверка ввода
for (const bad of [
  { minutes: 0 }, { minutes: 481 }, { minutes: 1.5 }, { minutes: 'abc' }, { category: 'сон' },
  { date: '2026-02-30' }, { done: true }, { done: true, minutes: 5, note: 'x' },
]) {
  assert.throws(() => G.makeEntry({ category: 'код', minutes: 30, date: '2026-03-10', ...bad }), JSON.stringify(bad));
}
assert.strictEqual(G.makeEntry({ category: 'Учёба', minutes: '30', date: '2026-03-10' }).category, 'учеба');
// импорт: формат Python-версии читается, мусор отклоняется, чужие предметы выкидываются
const imported = G.parseState(JSON.stringify({
  log: [rec('2026-03-10', 'код', 60, { note: '', done: true })],
  owned: ['cape', 'hack'], equipped: { cape: 'cape', pet: 'pet-cat' },
}));
assert.strictEqual(imported.log[0].done, false);
assert.deepStrictEqual(imported.owned, ['cape']);
assert.deepStrictEqual(imported.equipped, { cape: 'cape' });
assert.throws(() => G.parseState('{"a":1}'));
assert.throws(() => G.parseState('не json'));
assert.throws(() => G.parseState('{"log":[{"category":"код","minutes":-5,"date":"2026-03-10"}]}'));

// ---------- v2: питомцы, комбо, криты, боссы, перки, заморозки ----------
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg || ''} ${a} != ${b}`);
const D = '2026-03-10';
const xpOf = (log, cat) => sum(log).stats[cat].xp;
// каждый питомец с бонусом к XP: бонус только у записи с этим pet
for (const [pet, cat, mult] of [['kitten', 'код', 1.1], ['cyberowl', 'учеба', 1.15], ['firefox', 'спорт', 1.15], ['axolotl', 'код', 1.1], ['axolotl', 'спорт', 1.1]]) {
  const base = xpOf([rec(D, cat, 30)], cat);
  near(xpOf([rec(D, cat, 30, { pet })], cat), base * mult, pet);
  near(xpOf([rec(D, cat, 30, { pet }), rec(D, cat, 10)], cat), base * mult + xpOf([rec(D, cat, 10)], cat), `${pet} без питомца`);
}
near(xpOf([rec(D, 'учеба', 30, { pet: 'kitten' })], 'учеба'), 30, 'котёнок только «Код»');
near(xpOf([rec(D, 'код', 30, { pet: 'cyberowl' })], 'код'), 45, 'сова только «Учёба»');
// смена активного питомца не трогает старые записи
const switched = G.parseState(JSON.stringify({ log: [rec('2026-03-09', 'код', 60, { pet: 'kitten' })], owned: ['firefox'], pet: 'firefox' }));
assert.strictEqual(switched.pet, 'firefox');
near(G.summary(switched.log, D).stats['код'].xp, 60 * 1.5 * 1.1, 'смена питомца');
// робо-пёс: квест, закрытый записью с робо-псом, даёт 12 монет (с «Торговцем» 13)
const plainQ = G.summary([rec(D, 'код', 20), rec(D, 'код', 10)], D).coinsEarned;
assert.strictEqual(G.summary([rec(D, 'код', 20), rec(D, 'код', 10, { pet: 'robodog' })], D).coinsEarned - plainQ, 2);
assert.strictEqual(G.summary([rec(D, 'код', 20, { pet: 'robodog' }), rec(D, 'код', 10)], D).coinsEarned - plainQ, 0);
assert.strictEqual(G.summary([rec(D, 'код', 30, { pet: 'robodog' })], D, { perks: [{ id: 'merchant', date: D }] }).coinsEarned
  - G.summary([rec(D, 'код', 30)], D).coinsEarned, 3);
// дракон: урон по боссу ×1.15 и больше шанс крита
near(G.summary([rec(D, 'код', 60, { pet: 'focusdragon' })], D).boss.damage, 90 * 1.15, 'урон дракона');
near(G.summary([rec(D, 'код', 60)], D).boss.damage, 90);
const roll = (m) => G.fnv1a32(`${D}|код|${m}||1`) / 2 ** 32;
const mid = Array.from({ length: 200 }, (_, i) => i + 15).find((m) => roll(m) >= 0.10 && roll(m) < 0.15);
assert.ok(mid, 'нашлась запись с roll между 0.10 и 0.15');
assert.strictEqual(G.summary([rec(D, 'код', mid)], D).crits.total, 0);
assert.strictEqual(G.summary([rec(D, 'код', mid, { pet: 'focusdragon' })], D).crits.total, 1);
assert.strictEqual(G.summary([rec(D, 'код', mid)], D, { perks: [{ id: 'lucky', date: D }] }).crits.total, 1); // 0.10 + 0.05
// аксолотль: серия 14 открывает его бесплатно
const streakLog = (start, n) => Array.from({ length: n }, (_, i) => rec(G.shiftDay(start, i), 'код', 20));
const s14 = G.summary(streakLog('2026-03-01', 14), '2026-03-14');
assert.ok(s14.petsUnlocked.includes('axolotl'));
assert.ok(!G.summary(streakLog('2026-03-01', 13), '2026-03-13').petsUnlocked.includes('axolotl'));
assert.deepStrictEqual(G.summary([], D, { owned: ['cyberowl'] }).petsUnlocked, ['kitten', 'cyberowl']);
assert.strictEqual(G.coins(s14, []), s14.coinsEarned);
assert.strictEqual(G.coins(s14, ['axolotl']), Math.max(0, s14.coinsEarned - 1000));
// заморозка: два пропуска подряд (15 и 16 марта) спасают серию, но только после даты источника
const gapLog = [...streakLog('2026-03-01', 14), rec('2026-03-17', 'код', 20)];
const frozen = G.summary(gapLog, '2026-03-17');
assert.deepStrictEqual([frozen.streak.current, frozen.freezesUsed], [15, 1]);
assert.strictEqual(G.summary(gapLog.slice(1), '2026-03-17').streak.current, 1); // серия 13: аксолотль закрыт
const late = G.summary(gapLog, '2026-03-17', { owned: ['axolotl'], ownedAt: { axolotl: '2026-03-16' } }); // куплен уже после пропуска
assert.deepStrictEqual([late.freezesUsed, late.streak.current], [0, 1]);
const iron = (date) => G.summary([rec('2026-03-01', 'код', 20), rec('2026-03-04', 'код', 20)], '2026-03-04', { perks: [{ id: 'iron', date }] });
assert.strictEqual(iron('2026-03-01').streak.current, 2);
assert.strictEqual(iron('2026-03-02').streak.current, 1);
// одна заморозка на ISO-неделю: два двойных пропуска в одной неделе не прощаются дважды
const twice = G.summary([rec('2026-03-02', 'код', 20), rec('2026-03-05', 'код', 20), rec('2026-03-08', 'код', 20)], '2026-03-08', { perks: [{ id: 'iron', date: '2026-03-01' }] });
assert.deepStrictEqual([twice.freezesUsed, twice.streak.current], [1, 1]);
// комбо: 5 записей по 15 минут = 2+4+6+8; 10 записей — всё равно 20; короткие записи не считаются
const many = (n, minutes) => Array.from({ length: n }, (_, i) => rec(D, 'код', minutes, { note: `n${i}` }));
assert.strictEqual(sum(many(5, 15)).comboCoins, 20);
assert.strictEqual(sum(many(10, 15)).comboCoins, 20);
assert.deepStrictEqual(sum(many(5, 15)).combo, { today: 5, coinsToday: 20 });
const short = sum(many(8, 14));
assert.deepStrictEqual([short.comboCoins, short.combo.today, short.crits.total], [0, 0, 0]);
// крит детерминирован, не больше 3 в день
const lucky = { perks: [{ id: 'lucky', date: D }] };
const manyLog = Array.from({ length: 40 }, (_, i) => rec(D, 'код', 15, { note: `n${i}`, pet: 'focusdragon' }));
const wins = manyLog.filter((e, i) => G.fnv1a32(`${D}|код|15|n${i}|${i + 1}`) / 2 ** 32 < 0.25).length;
assert.ok(wins > 3, 'без лимита крит выпал бы чаще 3 раз');
const cr = G.summary(manyLog, D, lucky);
assert.deepStrictEqual(cr.crits, { total: 3, today: 3, coins: 45 });
assert.deepStrictEqual(G.summary(manyLog, D, lucky), cr);
// перки: бонус только с даты выбора; очки перков по формуле
const pl = [rec('2026-03-09', 'код', 60), rec(D, 'код', 60)];
near(G.summary(pl, D, { perks: [{ id: 'focus', date: D }] }).stats['код'].xp, 90 + 90 * 1.05, 'перк с даты');
near(G.summary(pl, D, { perks: [{ id: 'slayer', date: D }] }).boss.damage, 90 + 90 * 1.1, 'охотник');
const grind = [];
for (let i = 0; i < 30; i++) for (const [c, m] of [['код', 240], ['учеба', 120], ['спорт', 60]]) grind.push(rec(G.shiftDay('2026-02-01', i), c, m));
const pp = G.summary(grind, '2026-03-02', { perks: [{ id: 'focus', date: '2026-02-01' }] });
assert.strictEqual(pp.perkPoints.total, Math.floor((pp.levels - 3) / 4));
assert.ok(pp.perkPoints.total > 0);
assert.deepStrictEqual([pp.perkPoints.used, pp.perkPoints.free], [1, pp.perkPoints.total - 1]);
assert.strictEqual(sum([]).perkPoints.total, 0);
// боссы: дневной (150 HP, +20 монет) и недельный с флагом defeated
assert.deepStrictEqual(sum([rec(D, 'код', 100)]).dailyBoss, { hp: 150, damage: 150, defeated: true });
assert.deepStrictEqual(sum([rec(D, 'код', 99)]).dailyBoss, { hp: 150, damage: 148.5, defeated: false });
assert.strictEqual(sum([rec(D, 'код', 100)]).coinsEarned - sum([rec(D, 'код', 99)]).coinsEarned, 20 + sum([rec(D, 'код', 100)]).comboCoins - sum([rec(D, 'код', 99)]).comboCoins
  + sum([rec(D, 'код', 100)]).crits.coins - sum([rec(D, 'код', 99)]).crits.coins);
assert.strictEqual(sum([rec('2026-03-09', 'код', 240)]).boss.defeated, false);
assert.strictEqual(sum(Array.from({ length: 3 }, (_, i) => rec(G.shiftDay('2026-03-09', i), 'код', 240))).boss.defeated, true);
// миграция: старые сохранения грузятся, мусор отбрасывается
const v1 = G.parseState(JSON.stringify({ log: [rec(D, 'код', 30, { note: '', done: false })], owned: ['cape'], equipped: { cape: 'cape' }, name: 'Аня' }));
assert.deepStrictEqual([v1.pet, v1.perks, v1.ownedAt, v1.settings], ['kitten', [], {}, { sound: true, vibrate: true, theme: 'dark' }]);
assert.strictEqual('pet' in v1.log[0], false);
const withPets = G.parseState(JSON.stringify({ log: [rec(D, 'код', 30)], owned: ['pet-dog', 'pet-dragon'], equipped: { pet: 'pet-dog' } }));
assert.deepStrictEqual(withPets.owned, []);
assert.strictEqual(G.coins(full, withPets.owned), full.coinsEarned);
const junk = G.parseState(JSON.stringify({
  log: [rec(D, 'код', 30, { pet: '"><script>' }), rec(D, 'код', 30, { pet: 'robodog' })],
  pet: '<svg>', owned: ['firefox', 'cape'], ownedAt: { firefox: '2026-03-01', cape: 'вчера', robodog: '2026-03-01' },
  perks: [{ id: 'focus', date: D }, { id: 'focus', date: '2026-03-11' }, { id: 'hack', date: D }, { id: 'lucky', date: '2026-13-45' }, null, 'x'],
  settings: { sound: 'yes', vibrate: false, theme: 'neon' },
  look: { figure: 'giant', hairStyle: '<b>' },
}));
assert.deepStrictEqual([junk.log[0].pet, junk.log[1].pet, junk.pet], [undefined, 'robodog', 'kitten']);
assert.deepStrictEqual(junk.ownedAt, { firefox: '2026-03-01' });
assert.deepStrictEqual(junk.perks, [{ id: 'focus', date: D }]);
assert.deepStrictEqual(junk.settings, { sound: true, vibrate: false, theme: 'dark' });
assert.deepStrictEqual([junk.look.figure, junk.look.hairStyle], ['standard', 'short']);
const good = G.parseState(JSON.stringify({ log: [], owned: ['firefox'], pet: 'firefox', settings: { sound: false, vibrate: true, theme: 'light' }, look: { figure: 'slim', hairStyle: 'bun' } }));
assert.deepStrictEqual([good.pet, good.settings.theme, good.look.figure, good.look.hairStyle], ['firefox', 'light', 'slim', 'bun']);
assert.strictEqual(G.parseState(JSON.stringify({ log: [], pet: 'cyberowl' })).pet, 'kitten'); // не куплен
assert.strictEqual(G.parseState(JSON.stringify({ log: streakLog('2026-03-01', 14), pet: 'axolotl' })).pet, 'axolotl'); // открыт серией
assert.strictEqual(G.makeEntry({ category: 'код', minutes: 20, date: D, pet: 'robodog' }).pet, 'robodog');
assert.strictEqual('pet' in G.makeEntry({ category: 'код', minutes: 20, date: D, pet: 'dog' }), false);
assert.deepStrictEqual(G.emptyState().perks, []);

// резервная копия и быстрый старт
const withLog = (n, extra = {}) => ({ log: Array(n).fill(rec('2026-03-10', 'код', 20)), ...extra });
assert.strictEqual(G.backupDue(withLog(2), '2026-03-10'), false);                                   // нечего терять
assert.strictEqual(G.backupDue(withLog(3, { lastBackup: null }), '2026-03-10'), true);              // копии не было
assert.strictEqual(G.backupDue(withLog(3, { lastBackup: '2026-03-01' }), '2026-03-10'), false);     // 9 дней назад
assert.strictEqual(G.backupDue(withLog(3, { lastBackup: '2026-02-24' }), '2026-03-10'), true);      // 14 дней назад
assert.strictEqual(G.parseState(JSON.stringify({ log: [], lastBackup: '2026-02-30' })).lastBackup, null);
assert.strictEqual(G.parseState(JSON.stringify({ log: [], lastBackup: '2026-03-01' })).lastBackup, '2026-03-01');
assert.strictEqual(G.parseState(JSON.stringify({ log: [] })).onboarded, false);                     // новичок
assert.strictEqual(G.parseState(JSON.stringify({ log: [rec('2026-03-10', 'код', 20)] })).onboarded, true); // старый игрок
assert.strictEqual(G.parseState(JSON.stringify({ log: [], onboarded: true })).onboarded, true);
// статус дня: остатки лимитов, бонусов задач, критов и следующее комбо
{
  const day = '2026-03-10';
  const log = [rec(day, 'код', 200, { done: true, note: 'x' }), rec(day, 'код', 15), rec(day, 'спорт', 10)];
  const st = G.dayStatus(G.summary(log, day), day, log);
  assert.strictEqual(st.cats['код'].minutesLeft, 25);
  assert.strictEqual(st.cats['код'].doneLeft, 2);
  assert.strictEqual(st.cats['спорт'].minutesLeft, 50);
  assert.strictEqual(st.nextCombo, 4);            // две записи от 15 минут: следующая даст 4 монеты
  assert.ok(st.critsLeft <= 3 && st.critsLeft >= 0);
  const empty = G.dayStatus(G.summary([], day), day, []);
  assert.deepStrictEqual([empty.nextCombo, empty.critsLeft, empty.comboLeft], [0, 3, 20]);
}

// ---------- v3 ----------
const N = '2026-12-08', O = '2026-12-01'; // новая и старая даты
const xpS = (d) => sum([rec(d, 'спорт', 80), rec(d, 'спорт', 30)], d).stats['спорт'].xp;
assert.deepStrictEqual([xpS(N), xpS(O)], [90, 60]);
assert.deepStrictEqual([G.CATS['спорт'].quest, G.questFor('спорт', O)], [25, 20]); // 25 только с V3_FROM
assert.deepStrictEqual([G.limitFor('спорт', O), G.limitFor('спорт', N), G.limitFor('код', O)], [60, 90, 240]);
// повтор заметки: регистр, ё и пробелы
const notes = (d) => ['фикс', 'Фикс ', 'тест', 'доки'].map((note) => rec(d, 'код', 15, { done: true, note }));
assert.strictEqual(sum(notes(N), N).stats['код'].xp, 90 + 60);
assert.strictEqual(sum(notes('2026-03-10')).stats['код'].xp, 90 + 60); // старая дата: 4 записи, бонус ×3
assert.strictEqual(sum(['Ёлка', 'елка  ', 'ЕЛКА'].map((note) => rec(N, 'код', 15, { done: true, note })), N).stats['код'].xp, 22.5 + 20 + 22.5 * 2);
assert.strictEqual(G.noteKey('  Ёж   Ёж '), 'еж еж');
// крит новой даты не зависит от заметки и минут
const cl = (f) => Array.from({ length: 30 }, (_, i) => rec(N, 'код', f(i).m, { note: f(i).n }));
const ca = G.summary(cl((i) => ({ m: 15, n: `a${i}` })), N, { perks: [{ id: 'lucky', date: N }] });
const cb = G.summary(cl((i) => ({ m: 15 + (i % 7), n: `zz${i * 3}` })), N, { perks: [{ id: 'lucky', date: N }] });
assert.deepStrictEqual(ca.crits, cb.crits);
const wantCrits = Math.min(3, Array.from({ length: 30 }, (_, i) => i + 1).filter((n) => G.fnv1a32(`${N}|${n}`) / 2 ** 32 < 0.15).length);
assert.strictEqual(ca.crits.total, wantCrits);
// звания Легенда
assert.deepStrictEqual([55, 56, 67, 68, 80].map(G.title), ['Мастер', 'Легенда ★1', 'Легенда ★1', 'Легенда ★2', 'Легенда ★3']);
// тема босса
const th = (d) => G.bossTheme(d)?.name ?? null;
assert.deepStrictEqual(['2026-12-04', '2026-12-06', '2026-12-07', '2026-12-28', '2026-12-03'].map(th),
  ['Сборщик', 'Сборщик', 'Хроно-Дрон', 'Сборщик', null]);
assert.strictEqual(G.bossTheme('2026-12-14').name, 'Архитектор');
assert.strictEqual(G.bossTheme('2026-12-21').name, 'Ядро Ритма');
assert.strictEqual(G.summary([], '2026-12-05').bossTheme.name, 'Сборщик');
near(G.summary([rec('2026-12-05', 'спорт', 60)], '2026-12-05').boss.damage, 60 * 1.1, 'голем: спорт +10%');
near(G.summary([rec('2026-12-05', 'код', 60)], '2026-12-05').boss.damage, 90, 'голем: код без бонуса');
near(G.summary([rec('2026-12-05', 'спорт', 60)], '2026-12-05').dailyBoss.damage, 66, 'бонус и в боссе дня');
// главы
assert.deepStrictEqual(G.chapter([rec('2026-12-09', 'код', 20)], '2027-01-06'), { num: 2, week: 1, name: 'Лабиринт сложности' });
assert.deepStrictEqual(G.chapter([], '2026-12-09'), { num: 1, week: 1, name: 'Холодный старт' });
assert.deepStrictEqual(G.chapter([rec('2026-12-09', 'код', 20)], '2026-12-30'), { num: 1, week: 4, name: 'Холодный старт' });
// монеты и вылазки
assert.strictEqual(G.coins(full, [], [{}, {}]), Math.max(0, full.coinsEarned - 120));
assert.strictEqual(G.coins(full, [], Array(100).fill({})), 0);
assert.strictEqual(G.coins(full, []), full.coinsEarned);
// parseState: вылазки
const ex = G.parseState(JSON.stringify({ log: [], expeditions: [
  { date: N, pet: 'kitten' }, { date: N, pet: 'firefox' }, { date: '2026-12-09', pet: 'dog' },
  { date: '2026-02-30', pet: 'kitten' }, null, 'x', { date: '2026-12-10', pet: 'firefox' }] }));
assert.deepStrictEqual(ex.expeditions, [
  { id: `x-${N}`, date: N, petId: 'kitten', cost: 60, location: 'forest', note: '' }, { id: 'x-2026-12-10', date: '2026-12-10', petId: 'firefox', cost: 60, location: 'forest', note: '' }]);
assert.deepStrictEqual(G.parseState(JSON.stringify({ log: [] })).expeditions, []);
assert.deepStrictEqual(G.emptyState().expeditions, []);
// coach: тёплая встреча
const away = (days) => { const t = '2026-12-20'; return say([rec(G.shiftDay(t, -days), 'код', 30)], t); };
assert.match(away(8), /8 дн\./);
assert.match(away(8), /15 минут/);
assert.match(away(7), /7 дн\./);
assert.match(away(2), /Что сделаем/);
assert.match(away(6), /С возвращением! Весь опыт на месте/);
// находка вылазки детерминирована
const fx = { date: N, pet: 'kitten' };
assert.strictEqual(G.expeditionFind(fx), G.expeditionFind({ ...fx }));
assert.strictEqual(typeof G.expeditionFind(fx), 'string');
// dayStatus и dayXp учитывают дату
assert.strictEqual(G.dayStatus(G.summary([], N), N, []).cats['спорт'].minutesLeft, 90);
assert.strictEqual(G.dayXp({ 'спорт': { minutes: 100, done: 0 } }, O)['спорт'], 60);
assert.strictEqual(G.dayXp({ 'спорт': { minutes: 100, done: 0 } })['спорт'], 90);
// PWA (инвариант 5): каждый локальный файл из index.html есть в FILES sw.js
{
  const fs = require('fs'), read = (f) => fs.readFileSync(require('path').join(__dirname, f), 'utf8');
  const sw = read('sw.js');
  for (const [, ref] of read('index.html').matchAll(/(?:src|href)="(?!https?:|#|data:)([^"]+)"/g)) {
    assert.ok(sw.includes(`'${ref}'`), `sw.js FILES без ${ref}: добавь и подними CACHE_NAME`);
  }
}

// Пиксельные иконки вместо эмодзи
{
  const fs = require('fs'); const I = require('./icons.js');
  const PICT = /\p{Extended_Pictographic}/u;
  for (const f of ['logic.js', 'app.js', 'index.html'])
    assert.ok(!PICT.test(fs.readFileSync(f, 'utf8')), `эмодзи в ${f}`);
  assert.ok(!/\$\{[^}]*\.icon\b/.test(fs.readFileSync('app.js', 'utf8')), 'имя иконки попало в текст');
  const used = [...Object.values(G.CATS), ...G.PETS, ...G.PERKS, ...G.LOOK.cls,
    ...G.summary([], '2026-03-10').awards].map((x) => x.icon);
  for (const n of [...used, ...G.CUSTOM_ICONS, ...I.NAMES])
    assert.match(I.svg(n), /^<svg [^<]*viewBox="0 0 8 8"[^<]*><path d="(M[0-7] [0-7]h1v1h-1z)+"\/><\/svg>$/, n);
  for (const n of ['nope', 'constructor', '__proto__', '<img>']) assert.strictEqual(I.svg(n), '');
}

// ---------- 3.0, дельта: свои категории, «вчера», роботы ----------
{
  const V = '2026-12-10', cus = (id, o = {}) => ({ id, name: 'Моя', weight: 1, dailyLimit: 240, questMinutes: 10, colorKey: 'mint', icon: 'rocket', ...o });
  const cm = (n, o) => G.catalog(Array.from({ length: n }, (_, i) => cus(`c${i + 1}`, o)));
  const sm = (log, map, d = V, extra = {}) => G.summary(log, d, { cats: map, ...extra });
  // 1-2. квест «Спорта»
  assert.deepStrictEqual([G.questFor('спорт', '2026-12-03'), G.questFor('спорт', '2026-12-04')], [20, 25]);
  const qc = (d) => { const s = G.summary([rec(d, 'спорт', 22)], d); return s.coinsEarned - s.crits.coins - s.comboCoins - G.AWARD_COINS; };
  assert.deepStrictEqual([qc('2026-11-20'), qc('2026-12-10')], [G.QUEST_COINS, 0]);
  // 3. карта категорий
  assert.strictEqual(G.catalog([cus('c1', { weight: 1.2 })]).c1.rate, 1.2);
  assert.strictEqual(G.catalog().код, G.CATS.код);
  // 4. общий пул минут
  assert.strictEqual(sm([rec(V, 'c1', 100), rec(V, 'c2', 100)], cm(2)).totalXp, 120);
  // 5. общий пул бонусов задач
  const tasks = (d) => Array.from({ length: 18 }, (_, i) => rec(V, `c${i % 6 + 1}`, 15, { done: d, note: `n${i}` }));
  near(sm(tasks(true), cm(6)).totalXp - sm(tasks(false), cm(6)).totalXp, 3 * G.DONE_XP, 'пул задач');
  // 6. монеты за квесты: не больше двух категорий
  assert.strictEqual(sm([1, 2, 3, 4].map((i) => rec(V, `c${i}`, 10)), cm(4)).coinsEarned, 2 * G.QUEST_COINS + G.AWARD_COINS);
  // 7. уровни и очки перков не растут от пустой категории
  const baseLog = [rec(V, 'код', 30)];
  assert.deepStrictEqual([sm(baseLog, cm(1)).levels, sm(baseLog, cm(1)).perkPoints.total], [sm(baseLog).levels, sm(baseLog).perkPoints.total]);
  assert.strictEqual(sm([...baseLog, rec(V, 'c1', 20)], cm(1)).levels, sm(baseLog).levels);
  // 8. «Гармония» только по базовым квестам
  const harm = sm([rec(V, 'код', 30), rec(V, 'учеба', 30), rec(V, 'спорт', 25)], cm(1));
  assert.ok(harm.awards.find((a) => a.id === 'full').got);
  // 9-11. parseState
  const pc = (customCategories, log = []) => G.parseState(JSON.stringify({ log, customCategories }));
  const bad = pc([{ id: 'c1', name: ' Х ', weight: 9, dailyLimit: 1, questMinutes: 99, icon: '<script>', colorKey: 'x', archived: 'yes' }]).customCategories[0];
  assert.deepStrictEqual(bad, { id: 'c1', name: 'Х', weight: 1.5, dailyLimit: 30, questMinutes: 60, colorKey: 'ruby', icon: G.CUSTOM_ICONS[0] });
  assert.strictEqual(pc(Array.from({ length: 8 }, (_, i) => cus(`c${i + 1}`))).customCategories.length, 6);
  assert.deepStrictEqual(pc([cus('c1'), cus('c1'), cus('x1'), cus('c2', { name: '  ' })]).customCategories.map((c) => c.id), ['c1']);
  const stub = pc([], [rec(V, 'c3', 20)]);
  assert.deepStrictEqual([stub.log.length, stub.customCategories[0].name, stub.customCategories[0].archived], [1, 'Без названия', true]);
  // 12-13. «вчера»: третья и дальше запись без бонуса, комбо и крита
  const four = (extra) => Array.from({ length: 4 }, (_, i) => rec(N, 'код', 20, { done: true, note: `z${i}`, ...extra }));
  const lt = G.summary(four({ late: true }), N), pl4 = G.summary(four(), N);
  assert.strictEqual(lt.totalXp, 80 * 1.5 + 2 * G.DONE_XP);
  assert.strictEqual(pl4.totalXp, 80 * 1.5 + 3 * G.DONE_XP);
  assert.deepStrictEqual([lt.comboCoins, pl4.comboCoins, lt.combo.today], [2, 2 + 4 + 6, 2]);
  const crit = (k) => Math.min(3, [1, 2, 3, 4].slice(0, k).filter((n) => G.fnv1a32(`${N}|${n}`) / 2 ** 32 < 0.10).length);
  assert.deepStrictEqual([lt.crits.total, pl4.crits.total], [crit(2), crit(4)]);
  assert.strictEqual(G.makeEntry({ category: 'код', minutes: 20, date: N, late: true }).late, true);
  assert.strictEqual('late' in G.makeEntry({ category: 'код', minutes: 20, date: N, late: 'yes' }), false);
  const nx = G.shiftDay(N, 1), ds = G.dayStatus(G.summary(four({ late: true }), nx), nx, four({ late: true }), cm(1));
  assert.deepStrictEqual([ds.lateLeft, ds.customMinutesLeft], [0, 120]);
  // 14-15. вылазки (в игре id питомца «firefox», «fox» — только имя иконки)
  const px = G.parseState(JSON.stringify({ log: [], expeditions: [{ date: '2026-12-05', pet: 'firefox', cost: 0, note: 'x'.repeat(200) }] })).expeditions;
  assert.deepStrictEqual([px[0].id, px[0].petId, px[0].cost, px[0].note.length], ['x-2026-12-05', 'firefox', 60, 120]);
  assert.strictEqual(G.expeditionFind(px[0]), G.expeditionFind({ date: '2026-12-05', pet: 'firefox' }));
  assert.strictEqual(G.coins(full, [], px), Math.max(0, full.coinsEarned - 60));
  // 16-17. облик, Python-фикстура, настройки
  assert.strictEqual('seed' in G.parseState(JSON.stringify({ log: [], look: { style: '3d', seed: 5 } })).look, false);
  const py = G.parseState('{"log":[{"date":"2025-01-02","category":"учёба","minutes":30}]}');
  assert.deepStrictEqual([py.log.length, py.customCategories, py.uiPrefs.calmMotion, py.uiPrefs.highContrast], [1, [], false, false]);
  assert.deepStrictEqual(G.parseState(JSON.stringify({ log: [], uiPrefs: { calmMotion: 1, highContrast: true } })).uiPrefs, { highContrast: true, calmMotion: false });
  // 18-19. роботы
  assert.strictEqual(G.bossTheme('2026-12-04').id, 'C-01');
  assert.strictEqual(G.bossTheme('2026-12-25').id, 'X-00');
  assert.deepStrictEqual([[0, 800], [300, 800], [600, 800], [800, 800]].map(([d, h]) => G.bossPhase(d, h)), [1, 2, 3, 'down']);
  assert.strictEqual(G.summary([rec('2026-12-05', 'спорт', 60)], '2026-12-05').boss.phase, 1);
  // ритм: бонус только если накануне был активный день
  near(G.summary([rec('2026-12-25', 'код', 60)], '2026-12-25').boss.damage, 90, 'ритм без вчера');
  near(G.summary([rec('2026-12-24', 'код', 60), rec('2026-12-25', 'код', 60)], '2026-12-25').boss.damage, 90 + 90 * 1.1, 'ритм');
  assert.strictEqual(G.bossCaption(G.bossTheme('2026-12-04')), 'Робо-босс недели: C-01 Сборщик — цель 800 XP; мягкий бонус +10% урона в категории «Спорт».');
  // 20. робо-компаньон только для своих категорий
  near(sm([rec(V, 'c1', 30, { pet: 'robot' })], cm(1)).totalXp, 33, 'робот в своей');
  near(sm([rec(V, 'код', 30, { pet: 'robot' })], cm(1)).totalXp, 45, 'робот в «Код»');
  // 21. makeEntry с картой
  assert.throws(() => G.makeEntry({ category: 'c1', minutes: 20, date: V }), /Неизвестная категория/);
  assert.strictEqual(G.makeEntry({ category: 'c1', minutes: 20, date: V }, cm(1)).category, 'c1');
  // тексты и id
  assert.match(away(8), /Прогресс бережно сохранён, штрафов нет\. Сегодня хватит 15 минут в любой категории, чтобы спокойно войти в ритм\./);
  assert.deepStrictEqual([G.nextCustomId([]), G.nextCustomId([cus('c1'), cus('c4')]), G.nextCustomId(Array.from({ length: 6 }, (_, i) => cus(`c${i + 1}`)))], ['c1', 'c5', null]);
  // customSeq: id не переиспользуется после удаления
  assert.strictEqual(G.nextCustomId([cus('c1')], 3), 'c4');
  assert.strictEqual(pc([cus('c2')]).customSeq, 2);
  assert.strictEqual(G.parseState(JSON.stringify({ log: [], customSeq: 5, customCategories: [cus('c2')] })).customSeq, 5);
  assert.strictEqual(G.parseState(JSON.stringify({ log: [], customSeq: 'x' })).customSeq, 0);
  // 7 категорий: заглушка сверх лимита 6 не теряет запись
  const seven = pc(Array.from({ length: 6 }, (_, i) => cus(`c${i + 1}`)), [rec(V, 'c7', 20)]);
  assert.deepStrictEqual([seven.customCategories.length, seven.log.length, seven.customCategories[6].archived], [7, 1, true]);
  // (3) byDay = summary: late cap, пул задач своих категорий, остаток в dayStatus
  const cl = Array.from({ length: 5 }, (_, i) => rec(V, `c${i % 2 + 1}`, 15, { done: true, note: `q${i}` }));
  const cs = sm(cl, cm(2)), cdn = Object.values(G.summary(cl, V, { cats: cm(2) }).today).reduce((a, t) => a + t.done, 0);
  assert.strictEqual(cdn, G.CUSTOM_DONE_LIMIT);
  assert.strictEqual(G.dayStatus(cs, V, cl, cm(2)).cats.c1.doneLeft, 0);
  const lateLog = [rec(N, 'код', 20, { late: true }), rec(N, 'код', 20, { late: true }), rec(N, 'код', 20, { late: true }), rec(N, 'код', 20, { done: true, note: 'a', late: true })];
  assert.strictEqual(G.summary(lateLog, N).today.код.done, 0);
  // (4) своя категория до V3_FROM: правила 3.0 (дедуп заметки, пул задач)
  const old = '2026-11-20', dup = [rec(old, 'c1', 20, { done: true, note: 'a' }), rec(old, 'c1', 20, { done: true, note: 'a' })];
  near(sm(dup, cm(1), old).totalXp - sm(dup.map((e) => ({ ...e, done: false })), cm(1), old).totalXp, G.DONE_XP, 'дедуп до V3');
  // (8) ритм: вчера меньше DONE_MIN минут не считается активным днём
  near(G.summary([rec('2026-12-24', 'код', 10), rec('2026-12-25', 'код', 60)], '2026-12-25').boss.damage, 90 + 15, 'ритм: вчера 10 минут (без бонуса)');
}
// ===== 3.1 часть 1: стадии питомцев, пробуждение, вылазки по локациям =====
{
  const d = '2026-12-10', pxp = (log, id, ex) => G.summary(log, d, ex).petXp[id];
  const ps = (o) => G.parseState(JSON.stringify({ log: [], ...o }));
  // 1
  assert.deepStrictEqual([0, 499, 500, 1999, 2000, 99999].map((v) => G.petStage(v).stage), [0, 0, 1, 1, 2, 2]);
  assert.strictEqual(G.petStage(2000).next, null);
  assert.strictEqual(G.petStage(120).need, 500);
  // 2-3
  assert.ok(Math.abs(pxp([rec(d, 'код', 100, { pet: 'kitten' })], 'kitten') - 165) < 1e-9);
  const nopet = G.summary([rec(d, 'код', 100)], d);
  assert.strictEqual(nopet.petXp.kitten, 0);
  assert.ok(Math.abs(nopet.stats['код'].xp - 150) < 1e-9);
  // 4
  assert.strictEqual(pxp([rec(d, 'код', 60, { pet: 'cyberowl' })], 'cyberowl'), 0);
  // 5: дробление не помогает
  const split = pxp(Array.from({ length: 30 }, (_, i) => rec(d, 'код', 10, { pet: 'kitten', note: `n${i}` })), 'kitten');
  assert.ok(Math.abs(split - pxp([rec(d, 'код', 300, { pet: 'kitten' })], 'kitten')) < 1e-9);
  assert.ok(Math.abs(split - 396) < 1e-9);
  // 6: petXp по entry.pet; смена extra.pet не влияет
  const two = G.summary([rec(d, 'код', 30, { pet: 'kitten' }), rec(d, 'учеба', 30, { pet: 'cyberowl' })], d, { pet: 'firefox' });
  assert.ok(two.petXp.kitten > 0 && two.petXp.cyberowl > 0 && two.petXp.firefox === 0);
  assert.deepStrictEqual(G.summary([rec(d, 'код', 30, { pet: 'kitten' })], d, { pet: 'robot' }).petXp, G.summary([rec(d, 'код', 30, { pet: 'kitten' })], d).petXp);
  // 7: robot только свои категории
  const cats = G.catalog([{ id: 'c1', name: 'Своя', weight: 1, dailyLimit: 60, questMinutes: 30, colorKey: 'ruby', icon: 'star' }]);
  const rb = G.summary([rec(d, 'c1', 30, { pet: 'robot' }), rec(d, 'код', 30, { pet: 'robot' })], d, { cats });
  assert.ok(rb.petXp.robot > 0);
  assert.strictEqual(G.summary([rec(d, 'код', 30, { pet: 'robot' })], d, { cats }).petXp.robot, 0);
  // 8: axolotl во всех
  const ax = G.summary([rec(d, 'код', 30, { pet: 'axolotl' }), rec(d, 'спорт', 30, { pet: 'axolotl' })], d);
  assert.ok(Math.abs(ax.petXp.axolotl - ax.totalXp) < 1e-9 && ax.petXp.axolotl > 0);
  // 9
  const y = '2026-12-09';
  assert.strictEqual(G.petAwake([], d, null), false);
  assert.strictEqual(G.petAwake([rec(d, 'код', 1)], d, null), false);
  assert.strictEqual(G.petAwake([rec(d, 'спорт', 2)], d, null), true);
  assert.strictEqual(G.petAwake([rec(y, 'код', 60)], d, null), false);
  assert.strictEqual(G.petAwake([], d, d), true);
  assert.strictEqual(G.petAwake([], d, y), false);
  // 10-11
  const x = { id: 'x-1', date: '2026-12-05', petId: 'kitten', cost: 60, note: '' };
  const t1 = G.expeditionTale(x);
  assert.deepStrictEqual(t1, G.expeditionTale(x));
  assert.ok(t1.lines.length >= 2 && t1.lines.length <= 3 && t1.lines.every((l) => l && l.length <= 80));
  assert.ok(G.EXPEDITION_LOCATIONS.find((l) => l.id === t1.location.id).souvenirs.includes(t1.souvenir));
  assert.strictEqual(G.expeditionTale({ ...x, location: 'peak' }).location.name, 'Пик Выносливости');
  assert.strictEqual(t1.location.id, 'forest');
  assert.deepStrictEqual(G.EXPEDITION_LOCATIONS.map((l) => l.id), ['forest', 'archive', 'peak']);
  for (const l of G.EXPEDITION_LOCATIONS) assert.ok(l.opens.length >= 4 && l.events.length >= 4 && l.endings.length >= 3 && l.souvenirs.length >= 6);
  // 12
  const ex = (...a) => ps({ expeditions: a }).expeditions;
  const o = ex({ id: 'q', date: '2026-12-01', petId: 'kitten', cost: 5, note: 'a' })[0];
  assert.deepStrictEqual([o.location, o.cost], ['forest', 60]);
  assert.strictEqual(ex({ date: '2026-12-01', petId: 'kitten', location: 'mars' })[0].location, 'forest');
  assert.strictEqual(ex({ date: '2026-12-01', petId: 'kitten', location: 'archive' })[0].location, 'archive');
  assert.strictEqual(ex({ date: '2026-12-01', petId: 'kitten', location: 'peak' }, { date: '2026-12-01', petId: 'kitten' }).length, 1);
  // 13: экономика не зависит от локации; цифры зафиксированы
  const fx = G.summary([rec(d, 'код', 100, { pet: 'kitten' }), rec(d, 'спорт', 30)], d);
  near(fx.stats['код'].xp, 165, 'xp код'); near(fx.stats['спорт'].xp, 30, 'xp спорт');
  assert.strictEqual(fx.coinsEarned, 92); assert.strictEqual(fx.crits.total, 0); near(fx.boss.damage, 211.5, 'урон');
  const mk = (location) => [{ id: 'x-1', date: y, petId: 'kitten', cost: 60, location }];
  assert.strictEqual(G.coins(fx, [], mk('forest')), G.coins(fx, [], mk('peak')));
  // 14
  for (const v of ['2026-13-40', 123, undefined]) assert.strictEqual(ps(v === undefined ? {} : { petWokeOn: v }).petWokeOn, null);
  assert.strictEqual(ps({ petWokeOn: '2026-12-05' }).petWokeOn, '2026-12-05');
  assert.strictEqual(G.emptyState().petWokeOn, null);
  // 15: Python character.json
  const py = G.parseState(JSON.stringify({ log: [{ date: '2026-03-01', category: 'Код', minutes: 30, note: 'x', done: true }] }));
  assert.strictEqual(py.log.length, 1);
  assert.ok(Object.values(G.summary(py.log, '2026-03-02').petXp).every((v) => v === 0));
  assert.deepStrictEqual(py.expeditions, []);
  // 16
  assert.ok(G.expeditionFind({ date: '2026-03-01', petId: 'kitten' }).length > 0);
  assert.strictEqual(typeof G.expeditionFind({ date: '2026-03-01', pet: 'kitten' }), 'string');
  // 17
  const src = require('fs').readFileSync(require('path').join(__dirname, 'logic.js'), 'utf8');
  assert.ok(!src.includes('Math.random') && !src.includes('document'));
}
// ===== 3.1 часть 2: личный рейд =====
{
  const R = (o) => ({ id: 'r1', name: 'Диплом', targetMinutes: 600, armor: 0, subtasks: [], ...o });
  const S = (log, raids) => G.summary(log, '2026-12-10', { raids });
  const rr = (date, cat, min, raid = 'r1', x = {}) => ({ date, category: cat, minutes: min, note: '', done: false, raid, ...x });
  const D = (log, raids = [R()]) => S(log, raids).raids.r1.damage;
  const ps2 = (o) => G.parseState(JSON.stringify({ log: [], ...o }));
  assert.strictEqual(D([rr('2026-12-05', 'код', 25)]), 25);                                   // 1
  assert.strictEqual(D([7, 7, 7].map((m) => rr('2026-12-05', 'код', m))), 20);                // 2
  assert.strictEqual(D([rr('2026-12-05', 'код', 21)]), 20);
  assert.strictEqual(D([1, 2, 3, 4].map(() => rr('2026-12-05', 'код', 4))), 15);              // 3
  assert.strictEqual(D([rr('2026-12-05', 'учеба', 100), rr('2026-12-05', 'учеба', 100)]), 120); // 4
  assert.strictEqual(D([rr('2026-12-05', 'код', 25)].map(({ raid, ...e }) => e)), 0);         // 5
  assert.strictEqual(D([rr('2026-12-05', 'код', 25, 'r9')]), 0);
  assert.strictEqual(ps2({ log: [rr('2026-12-05', 'код', 25, 'r9')] }).log[0].raid, 'r9');
  assert.strictEqual(D([rr('2026-12-05', 'код', 40)], [R({ armor: 2 })]), 20);                // 6
  assert.strictEqual(D([rr('2026-12-05', 'код', 25)], [R({ armor: 3 })]), 6);
  const sub = [{ id: 's1', text: 'a', doneOn: '2026-12-06' }];                                // 7
  assert.strictEqual(D([rr('2026-12-05', 'код', 40), rr('2026-12-06', 'код', 40)], [R({ armor: 1, subtasks: sub })]), 70);
  const win = [rr('2026-12-05', 'код', 30), rr('2026-12-07', 'код', 45)];                     // 8
  const w = S(win, [R({ targetMinutes: 60 })]).raids.r1;
  assert.strictEqual(w.damage, 60); assert.strictEqual(w.trophy.date, '2026-12-07');
  assert.strictEqual(w.trophy.name, G.RAID_TROPHIES[G.fnv1a32('r1' + '2026-12-07') % G.RAID_TROPHIES.length]);
  assert.deepStrictEqual(S([...win].reverse(), [R({ targetMinutes: 60 })]).raids.r1.trophy, w.trophy); // 9
  const a = [rr('2026-12-05', 'код', 40), rr('2026-12-05', 'спорт', 30, 'r1')];               // 10
  const b = a.map(({ raid, ...e }) => e);
  const sa = S(a, [R()]), sb = S(b, [R()]);
  assert.deepStrictEqual([sa.totalXp, sa.coinsEarned, sa.boss.damage], [sb.totalXp, sb.coinsEarned, sb.boss.damage]);
  const pl = (pet) => D([rr('2026-12-05', 'код', 60, 'r1', { pet })]);                        // 11
  assert.strictEqual(pl('focusdragon'), pl('kitten'));
  const pyr = G.parseState(JSON.stringify({ log: [{ date: '2026-03-01', category: 'Код', minutes: 30, note: 'x', done: true }] })); // 12
  assert.deepStrictEqual([pyr.raids, pyr.raidSeq, pyr.log.length], [[], 0, 1]);
  assert.deepStrictEqual([ps2({}).raids, ps2({ log: [rr('2026-12-05', 'код', 5)] }).log.length], [[], 1]);
  const sn = ps2({ raidSeq: 4, raids: [                                                       // 13
    { id: 'r1', name: 'x'.repeat(50), targetMinutes: 10, armor: 7, damage: 5, trophy: { name: 'z' },
      subtasks: Array.from({ length: 7 }, (_, i) => ({ id: `s${i + 1}`, text: 't', doneOn: i ? null : 'bad' })) },
    { id: 'r1', name: 'dup' }, { id: 'x1', name: 'bad' },
    { id: 'r7', name: 'y', targetMinutes: 5000, armor: -1 }, { id: 'r8', name: 'z', targetMinutes: 100 }] }).raids;
  assert.deepStrictEqual(sn.map((r) => r.id), ['r1', 'r7', 'r8']);
  assert.deepStrictEqual([sn[0].name.length, sn[0].targetMinutes, sn[0].armor, sn[0].subtasks.length, sn[0].subtasks[0].doneOn], [40, 60, 3, 5, null]);
  assert.deepStrictEqual([sn[1].targetMinutes, sn[1].armor, sn[2].targetMinutes], [2400, 0, 105]);
  assert.ok(!('damage' in sn[0]) && !('trophy' in sn[0]));
  assert.strictEqual(ps2({ raidSeq: 4, raids: [{ id: 'r9', name: 'a' }] }).raidSeq, 9);
  assert.strictEqual(ps2({ raidSeq: 4, raids: [{ id: 'r2', name: 'a' }] }).raidSeq, 4);
  const me = { category: 'код', minutes: 10, date: '2026-12-05' };                            // 14
  assert.strictEqual(G.makeEntry({ ...me, raid: 'r1' }).raid, 'r1');
  assert.ok(!('raid' in G.makeEntry({ ...me, raid: '<b>' })));
  const arch = S([rr('2026-12-05', 'код', 100)], [R({ archived: true })]);                    // 15
  assert.strictEqual(arch.raids.r1.active, false); assert.strictEqual(arch.raid, null);
  const won = S([rr('2026-12-05', 'код', 100)], [R({ targetMinutes: 60 })]);
  assert.strictEqual(won.raids.r1.active, false); assert.strictEqual(won.raid, null);
  assert.strictEqual(S([], [R()]).raid.hp, 600);
  assert.deepStrictEqual([4, 5, 29].map(G.focusBlocks), [0, 1, 5]);                           // 16
  assert.strictEqual(G.nextRaidId([], 3), 'r4');
  assert.strictEqual(G.nextRaidId(Array.from({ length: 50 }, (_, i) => ({ id: `r${i + 1}` })), 0), null);
  const tm = (raid) => ps2({ timer: { category: 'код', start: 1, raid } }).timer;             // 17
  assert.strictEqual(tm('r2').raid, 'r2'); assert.ok(!('raid' in tm('zz')));
}
// ===== 3.1 часть 1: стадии питомцев, пробуждение, вылазки по локациям =====
{
  const d = '2026-12-10', pxp = (log, id, ex) => G.summary(log, d, ex).petXp[id];
  const ps = (o) => G.parseState(JSON.stringify({ log: [], ...o }));
  // 1
  assert.deepStrictEqual([0, 499, 500, 1999, 2000, 99999].map((v) => G.petStage(v).stage), [0, 0, 1, 1, 2, 2]);
  assert.strictEqual(G.petStage(2000).next, null);
  assert.strictEqual(G.petStage(120).need, 500);
  // 2-3
  assert.ok(Math.abs(pxp([rec(d, 'код', 100, { pet: 'kitten' })], 'kitten') - 165) < 1e-9);
  const nopet = G.summary([rec(d, 'код', 100)], d);
  assert.strictEqual(nopet.petXp.kitten, 0);
  assert.ok(Math.abs(nopet.stats['код'].xp - 150) < 1e-9);
  // 4
  assert.strictEqual(pxp([rec(d, 'код', 60, { pet: 'cyberowl' })], 'cyberowl'), 0);
  // 5: дробление не помогает
  const split = pxp(Array.from({ length: 30 }, (_, i) => rec(d, 'код', 10, { pet: 'kitten', note: `n${i}` })), 'kitten');
  assert.ok(Math.abs(split - pxp([rec(d, 'код', 300, { pet: 'kitten' })], 'kitten')) < 1e-9);
  assert.ok(Math.abs(split - 396) < 1e-9);
  // 6: petXp по entry.pet; смена extra.pet не влияет
  const two = G.summary([rec(d, 'код', 30, { pet: 'kitten' }), rec(d, 'учеба', 30, { pet: 'cyberowl' })], d, { pet: 'firefox' });
  assert.ok(two.petXp.kitten > 0 && two.petXp.cyberowl > 0 && two.petXp.firefox === 0);
  assert.deepStrictEqual(G.summary([rec(d, 'код', 30, { pet: 'kitten' })], d, { pet: 'robot' }).petXp, G.summary([rec(d, 'код', 30, { pet: 'kitten' })], d).petXp);
  // 7: robot только свои категории
  const cats = G.catalog([{ id: 'c1', name: 'Своя', weight: 1, dailyLimit: 60, questMinutes: 30, colorKey: 'ruby', icon: 'star' }]);
  const rb = G.summary([rec(d, 'c1', 30, { pet: 'robot' }), rec(d, 'код', 30, { pet: 'robot' })], d, { cats });
  assert.ok(rb.petXp.robot > 0);
  assert.strictEqual(G.summary([rec(d, 'код', 30, { pet: 'robot' })], d, { cats }).petXp.robot, 0);
  // 8: axolotl во всех
  const ax = G.summary([rec(d, 'код', 30, { pet: 'axolotl' }), rec(d, 'спорт', 30, { pet: 'axolotl' })], d);
  assert.ok(Math.abs(ax.petXp.axolotl - ax.totalXp) < 1e-9 && ax.petXp.axolotl > 0);
  // 9
  const y = '2026-12-09';
  assert.strictEqual(G.petAwake([], d, null), false);
  assert.strictEqual(G.petAwake([rec(d, 'код', 1)], d, null), false);
  assert.strictEqual(G.petAwake([rec(d, 'спорт', 2)], d, null), true);
  assert.strictEqual(G.petAwake([rec(y, 'код', 60)], d, null), false);
  assert.strictEqual(G.petAwake([], d, d), true);
  assert.strictEqual(G.petAwake([], d, y), false);
  // 10-11
  const x = { id: 'x-1', date: '2026-12-05', petId: 'kitten', cost: 60, note: '' };
  const t1 = G.expeditionTale(x);
  assert.deepStrictEqual(t1, G.expeditionTale(x));
  assert.ok(t1.lines.length >= 2 && t1.lines.length <= 3 && t1.lines.every((l) => l && l.length <= 80));
  assert.ok(G.EXPEDITION_LOCATIONS.find((l) => l.id === t1.location.id).souvenirs.includes(t1.souvenir));
  assert.strictEqual(G.expeditionTale({ ...x, location: 'peak' }).location.name, 'Пик Выносливости');
  assert.strictEqual(t1.location.id, 'forest');
  assert.deepStrictEqual(G.EXPEDITION_LOCATIONS.map((l) => l.id), ['forest', 'archive', 'peak']);
  for (const l of G.EXPEDITION_LOCATIONS) assert.ok(l.opens.length >= 4 && l.events.length >= 4 && l.endings.length >= 3 && l.souvenirs.length >= 6);
  // 12
  const ex = (...a) => ps({ expeditions: a }).expeditions;
  const o = ex({ id: 'q', date: '2026-12-01', petId: 'kitten', cost: 5, note: 'a' })[0];
  assert.deepStrictEqual([o.location, o.cost], ['forest', 60]);
  assert.strictEqual(ex({ date: '2026-12-01', petId: 'kitten', location: 'mars' })[0].location, 'forest');
  assert.strictEqual(ex({ date: '2026-12-01', petId: 'kitten', location: 'archive' })[0].location, 'archive');
  assert.strictEqual(ex({ date: '2026-12-01', petId: 'kitten', location: 'peak' }, { date: '2026-12-01', petId: 'kitten' }).length, 1);
  // 13: экономика не зависит от локации; цифры зафиксированы
  const fx = G.summary([rec(d, 'код', 100, { pet: 'kitten' }), rec(d, 'спорт', 30)], d);
  near(fx.stats['код'].xp, 165, 'xp код'); near(fx.stats['спорт'].xp, 30, 'xp спорт');
  assert.strictEqual(fx.coinsEarned, 92); assert.strictEqual(fx.crits.total, 0); near(fx.boss.damage, 211.5, 'урон');
  const mk = (location) => [{ id: 'x-1', date: y, petId: 'kitten', cost: 60, location }];
  assert.strictEqual(G.coins(fx, [], mk('forest')), G.coins(fx, [], mk('peak')));
  // 14
  for (const v of ['2026-13-40', 123, undefined]) assert.strictEqual(ps(v === undefined ? {} : { petWokeOn: v }).petWokeOn, null);
  assert.strictEqual(ps({ petWokeOn: '2026-12-05' }).petWokeOn, '2026-12-05');
  assert.strictEqual(G.emptyState().petWokeOn, null);
  // 15: Python character.json
  const py = G.parseState(JSON.stringify({ log: [{ date: '2026-03-01', category: 'Код', minutes: 30, note: 'x', done: true }] }));
  assert.strictEqual(py.log.length, 1);
  assert.ok(Object.values(G.summary(py.log, '2026-03-02').petXp).every((v) => v === 0));
  assert.deepStrictEqual(py.expeditions, []);
  // 16
  assert.ok(G.expeditionFind({ date: '2026-03-01', petId: 'kitten' }).length > 0);
  assert.strictEqual(typeof G.expeditionFind({ date: '2026-03-01', pet: 'kitten' }), 'string');
  // 17
  const src = require('fs').readFileSync(require('path').join(__dirname, 'logic.js'), 'utf8');
  assert.ok(!src.includes('Math.random') && !src.includes('document'));
}
// §7 часть 4: фон по часам, сундук дня, синергия
{
  const F = G.CHEST_FROM, base = ['код', 'учеба', 'спорт'];
  const cd = (n) => G.shiftDay(F, n);
  const quests = (d, cats = base) => cats.map((c) => rec(d, c, G.questFor(c, d)));
  // 1
  assert.deepStrictEqual([5, 8, 17, 21, 4, 'x', 24].map(G.skyPhase), ['dawn', 'day', 'dusk', 'night', 'night', 'day', 'day']);
  assert.deepStrictEqual([7, 16, 20, 0, 23, -1, 5.5].map(G.skyPhase), ['dawn', 'day', 'dusk', 'night', 'night', 'day', 'day']);
  // 2
  assert.deepStrictEqual(G.chestFor(F), G.chestFor(F));
  // 3
  let kinds = new Set();
  for (let i = 0; i < 400; i++) {
    const c = G.chestFor(cd(i));
    assert.ok(c.coins === 0 || (c.coins >= 5 && c.coins <= 15));
    assert.ok(c.item === null || G.CHEST_ITEMS.includes(c.item));
    assert.ok((c.coins > 0) !== (c.item !== null));
    kinds.add(c.item === null ? 'coins' : 'item');
  }
  assert.strictEqual(kinds.size, 2);
  const dc = Array.from({ length: 40 }, (_, i) => cd(i)).find((d) => G.chestFor(d).coins > 0);
  const nxt = G.shiftDay(dc, 1);
  // 4
  const full4 = quests(dc);
  const withChest = G.summary(full4, nxt).coinsEarned, withoutChest = G.summary(full4.slice(0, 2), nxt).coinsEarned;
  const third = G.summary(full4, nxt);
  assert.strictEqual(third.chestCoins, G.chestFor(dc).coins);
  assert.deepStrictEqual(third.chests, [G.chestFor(dc)]);
  assert.ok(withChest > withoutChest);
  // 5
  const t5 = G.summary(full4, dc), o5 = G.summary(full4, dc, { chestOpened: { date: dc } });
  assert.ok(t5.chestToday.ready && !t5.chestToday.opened && t5.chestCoins === 0);
  assert.ok(o5.chestToday.opened);
  assert.strictEqual(o5.coinsEarned - t5.coinsEarned, G.chestFor(dc).coins);
  assert.strictEqual(G.summary(full4, nxt).coinsEarned, o5.coinsEarned);   // прошлые дни засчитываются без открытия
  // 6
  const two = G.summary(quests(dc, base.slice(0, 2)), dc);
  assert.ok(!two.chestToday?.ready && two.chests.length === 0);
  const cmap = G.catalog([{ id: 'c1', name: 'X', weight: 1, dailyLimit: 60, questMinutes: 30, colorKey: 'ruby', icon: G.CUSTOM_ICONS[0] }]);
  const cust = G.summary([...quests(dc, base.slice(0, 2)), rec(dc, 'c1', 60)], dc, { cats: cmap });
  assert.ok(!cust.chestToday?.ready && cust.chests.length === 0);
  // 7
  const before = G.shiftDay(F, -1), s7 = G.summary(quests(before), G.shiftDay(before, 1));
  assert.ok(s7.chests.length === 0 && s7.chestCoins === 0 && s7.chestToday === null);
  // 8
  const split = [];
  for (const c of base) { const m = G.questFor(c, dc); split.push(rec(dc, c, m - 9), ...Array.from({ length: 3 }, () => rec(dc, c, 3))); }
  assert.strictEqual(G.summary(split, nxt).chestCoins, third.chestCoins);
  assert.strictEqual(G.summary(split, nxt).chests.length, 1);
  // 9
  const boosted = full4.map((e) => ({ ...e, pet: 'robodog', boost: true }));
  assert.strictEqual(G.summary(boosted, nxt, { perks: [{ id: 'merchant', date: dc }] }).chestCoins, third.chestCoins);
  // 10
  const ps = (v) => G.parseState(JSON.stringify({ log: [], ...(v === undefined ? {} : { chestOpened: v }) })).chestOpened;
  assert.strictEqual(ps(), null);
  assert.deepStrictEqual(ps({ date: '2026-12-05', x: 1 }), { date: '2026-12-05' });
  for (const bad of ['2026-12-05', 5, { date: 'bad' }, ['2026-12-05'], null]) assert.strictEqual(ps(bad), null);
  assert.strictEqual(G.parseState(JSON.stringify({ log: [{ date: '2025-01-01', category: 'код', minutes: 30 }] })).chestOpened, null);
  assert.strictEqual(G.emptyState().chestOpened, null);
  // 11
  assert.deepStrictEqual(G.synergy({ cls: 'coder' }, 'kitten', { face: 'visor' }), { id: 'coder', name: 'Ночной хакер', color: '#ff5c8a' });
  assert.strictEqual(G.synergy({ cls: 'coder' }, 'firefox', { face: 'visor' }), null);
  assert.strictEqual(G.synergy({ cls: 'coder' }, 'kitten', {}), null);
  assert.strictEqual(G.synergy({ cls: 'coder' }, 'kitten', { face: 'cape' }), null);
  assert.strictEqual(G.synergy({ cls: 'ghost' }, 'kitten', { face: 'visor' }), null);
  assert.strictEqual(G.synergy({ cls: 'universal' }, 'axolotl', { cape: 'cape' }).name, 'Звёздный странник');
  // 12
  const e12 = (look, equipped) => G.summary(full4, nxt, { look, equipped });
  assert.deepStrictEqual(e12({ cls: 'coder' }, { face: 'visor' }), e12({ cls: 'athlete' }, {}));
  const logic = require('fs').readFileSync(require('path').join(__dirname, 'logic.js'), 'utf8');
  const body = logic.slice(logic.indexOf('function summary('), logic.indexOf('const coins = '));
  assert.ok(!/synergy/i.test(body));
  // 13
  assert.ok(!logic.includes('Math.random') && !logic.includes('document'));
}
// аудит: ключи прототипа, id задач, сиротские рейды, бустеры
{
  const P = (o) => G.parseState(JSON.stringify({ log: [], ...o }));
  for (const k of ['__proto__', 'constructor', 'toString']) {
    assert.throws(() => G.makeEntry({ category: k, minutes: 20, date: '2026-12-05' }), /Неизвестная категория/);
    assert.strictEqual(P({ timer: { category: k, start: 1 } }).timer, null);
    assert.strictEqual(P({ tasks: [{ id: 'a', category: k, text: 'x' }] }).tasks.length, 0);
  }
  assert.strictEqual(({}).polluted, undefined);
  assert.deepStrictEqual(P({ perks: [{ id: 'constructor', date: '2026-12-05' }] }).perks, []);
  assert.strictEqual(P({ expeditions: [{ date: '2026-12-05', petId: 'kitten', location: 'constructor' }] }).expeditions[0].location, 'forest');
  assert.deepStrictEqual(P({ tasks: [{ category: 'код', text: 'a' }, { id: 'x', category: 'код', text: 'b' }, { id: 'x', category: 'код', text: 'c' }] }).tasks.map((t) => t.id), ['t0', 'x', 't2']);
  const orphan = P({ log: [{ date: '2026-12-05', category: 'код', minutes: 20, raid: 'r3' }] });
  assert.ok(+G.nextRaidId(orphan.raids, orphan.raidSeq).slice(1) > 3);
  assert.deepStrictEqual(P({ boosts: [{ date: '2026-12-05', until: 1e300 }, { date: '2026-12-06', until: 1e12 }] }).boosts, [{ date: '2026-12-06', until: 1e12 }]);
  assert.strictEqual(G.validDate('2026-02-30'), false);
}
// убранный расходник «+1 бонус задачи»: старые сохранения грузятся, XP не даёт, монеты не возвращаются
{
  const d = '2026-12-05', log = [1, 2, 3, 4].map((i) => rec(d, 'код', 15, { done: true, note: 'n' + i }));
  const p = G.parseState(JSON.stringify({ log, bonusSlots: { [d]: 1, '2026-12-06': 1, bad: 1, '2026-12-07': 2 } }));
  assert.deepStrictEqual(Object.keys(p.bonusSlots), [d, '2026-12-06']);
  const withSlot = G.summary(log, d, { bonusSlots: p.bonusSlots }), without = G.summary(log, d);
  assert.strictEqual(withSlot.totalXp, without.totalXp);
  assert.strictEqual(withSlot.stats['код'].xp, without.stats['код'].xp);
  assert.strictEqual(G.spent({ bonusSlots: p.bonusSlots }), 200);
  assert.strictEqual(G.spent({}), 0);
  assert.strictEqual(G.PRICES.slot, undefined);
  assert.strictEqual(G.dayStatus(withSlot, d, log).slotBuyable, false);
}
require('./test-part5.js');
console.log('все тесты пройдены');
