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
assert.deepStrictEqual(look, { style: 'pixel', seed: 0, cls: 'coder', outfit: '#24262d', hair: G.LOOK.hair[0][0], skin: G.LOOK.skin[0][0], figure: 'standard', hairStyle: 'short' });
assert.strictEqual(G.parseState(JSON.stringify({ log: [], look: { cls: 'god' } })).look.cls, 'universal');
// стиль рисовки и номер лица: только из списка и в пределах
const st = (look) => G.parseState(JSON.stringify({ log: [], look })).look;
assert.strictEqual(st({ style: '3d' }).style, '3d');
assert.strictEqual(st({ style: 'classic' }).style, 'classic');   // старый выбор сохраняется
assert.deepStrictEqual([st({ style: 'peeps', seed: 42 }).style, st({ style: 'peeps', seed: 42 }).seed], ['peeps', 42]);
assert.deepStrictEqual([st({ style: '<svg>', seed: -1 }).style, st({ style: 'x', seed: 1.5 }).seed, st({ seed: 99999 }).seed], ['pixel', 0, 0]);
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
assert.strictEqual(G.CATS['спорт'].quest, 20);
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
  ['Каменный голем', 'Каменный голем', 'Баг-гидра', 'Каменный голем', null]);
assert.strictEqual(G.bossTheme('2026-12-14').name, 'Сфинкс');
assert.strictEqual(G.bossTheme('2026-12-21').name, 'Хаос-страж');
assert.strictEqual(G.summary([], '2026-12-05').bossTheme.name, 'Каменный голем');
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
assert.deepStrictEqual(ex.expeditions, [{ date: N, pet: 'kitten' }, { date: '2026-12-10', pet: 'firefox' }]);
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
  for (const n of [...used, ...I.NAMES])
    assert.match(I.svg(n), /^<svg [^<]*viewBox="0 0 8 8"[^<]*><path d="(M[0-7] [0-7]h1v1h-1z)+"\/><\/svg>$/, n);
  for (const n of ['nope', 'constructor', '__proto__', '<img>']) assert.strictEqual(I.svg(n), '');
}
console.log('все тесты пройдены');
