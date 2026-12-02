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
assert.deepStrictEqual([5, 6, 30, 55, 56].map(G.title), ['Новичок', 'Ученик', 'Практик', 'Мастер', 'Легенда']);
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
assert.strictEqual(full.coinsEarned, 30 + 2 * 50); // 3 квеста + «Первый шаг» и «Гармония»
assert.strictEqual(G.coins(full, ['pet-dog']), 30);
// облик: старое сохранение без look получает облик по умолчанию, мусор отбрасывается,
// снятые с продажи футболки исчезают из покупок, и монеты за них возвращаются
const old = G.parseState(JSON.stringify({ log: [], owned: ['shirt-red', 'cape'], equipped: { shirt: 'shirt-red' } }));
assert.deepStrictEqual(old.look, G.emptyState().look);
assert.deepStrictEqual(old.owned, ['cape']);
assert.deepStrictEqual(old.equipped, {});
const look = G.parseState(JSON.stringify({ log: [], look: { cls: 'coder', outfit: '#24262d', hair: '"/><script>', skin: 'red' } })).look;
assert.deepStrictEqual(look, { style: 'classic', seed: 0, cls: 'coder', outfit: '#24262d', hair: G.LOOK.hair[0][0], skin: G.LOOK.skin[0][0] });
assert.strictEqual(G.parseState(JSON.stringify({ log: [], look: { cls: 'god' } })).look.cls, 'universal');
// стиль рисовки и номер лица: только из списка и в пределах
const st = (look) => G.parseState(JSON.stringify({ log: [], look })).look;
assert.strictEqual(st({ style: '3d' }).style, '3d');
assert.deepStrictEqual([st({ style: 'peeps', seed: 42 }).style, st({ style: 'peeps', seed: 42 }).seed], ['peeps', 42]);
assert.deepStrictEqual([st({ style: '<svg>', seed: -1 }).style, st({ style: 'x', seed: 1.5 }).seed, st({ seed: 99999 }).seed], ['classic', 0, 0]);
assert.strictEqual(G.coins(full, ['pet-dragon']), 0);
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

console.log('все тесты пройдены');
