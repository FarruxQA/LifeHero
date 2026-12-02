// Тесты части 5 (share.js, duel.js). Вызывается из test.js; сам ничего не печатает и не завершает процесс.
const assert = require('assert');
const fs = require('fs');
const G = require('./logic.js');
const Share = require('./share.js');
const Duel = require('./duel.js');

const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o), 'utf8').toString('base64url');
const days7 = () => Array.from({ length: 7 }, () => ({ minutes: {} }));
const good = { v: 1, start: '2026-03-02', days: days7() };

// 1-2. encode/decode
const d1 = { v: 1, start: '2026-03-02', days: days7() };
d1.days[0].minutes = { 'код': 60, 'учеба': 30, 'спорт': 20, 'свои': 10 };
const enc = Duel.encodeDuel(d1);
assert.deepStrictEqual(Duel.decodeDuel(enc), d1);
assert.ok(/^[A-Za-z0-9_-]+$/.test(enc));

// 3. отказы
for (const bad of ['', '!!', b64('не json'), b64({ ...good, v: 2 }), b64({ ...good, start: '2026-02-30' }),
  b64({ ...good, days: days7().slice(1) }), b64({ ...good, days: days7().concat([{ minutes: {} }]) }),
  b64({ ...good, days: {} }), 'A'.repeat(5000), null, 42]) {
  assert.strictEqual(Duel.decodeDuel(bad), null);
}

// 4. clamp
const dirty = days7();
dirty[0].minutes = { 'код': -5, 'учеба': 1e9, 'спорт': 'abc', 'свои': 12.7 };
dirty[1].minutes = { 'код': null, 'учеба': NaN };
const r4 = Duel.decodeDuel(b64({ ...good, days: dirty }));
assert.deepStrictEqual(r4.days[0].minutes, { 'код': 0, 'учеба': 480, 'спорт': 0, 'свои': 12 });
assert.strictEqual(r4.days[1].minutes['учеба'], 0);

// 5. лишние ключи и прототип
const evil = days7();
evil[0] = JSON.parse('{"minutes":{"__proto__":{"polluted":1},"c1":50,"<img>":9,"код":5},"x":1}');
const r5 = Duel.decodeDuel(b64({ ...good, days: evil }));
assert.deepStrictEqual(r5.days[0], { minutes: { 'код': 5 } });
assert.strictEqual(Object.prototype.polluted, undefined);
assert.strictEqual(({}).polluted, undefined);

// 6. buildDuel
const map = G.catalog([{ id: 'c1', name: 'Гитара', icon: 'x', colorKey: 'x', weight: 1, dailyLimit: 120, questMinutes: 30 },
  { id: 'c2', name: 'Рисунок', icon: 'x', colorKey: 'x', weight: 1, dailyLimit: 120, questMinutes: 30 }]);
const e = (category, minutes, date) => ({ category, minutes, date, note: '', done: false });
const log = [e('c1', 20, '2026-03-02'), e('c2', 15, '2026-03-02'), e('zzz', 40, '2026-03-02'), e('код', 30, '2026-03-03'), e('спорт', 10, '2026-03-20')];
const bd = Duel.buildDuel(log, map, '2026-03-02');
assert.strictEqual(bd.days.length, 7);
assert.deepStrictEqual(bd.days[0].minutes, { 'свои': 35 });
assert.deepStrictEqual(bd.days[1].minutes, { 'код': 30 });
for (let i = 2; i < 7; i++) assert.deepStrictEqual(bd.days[i].minutes, {});

// 7-8. счёт
assert.strictEqual(Duel.scoreDay({ minutes: { 'код': 480, 'спорт': 300 } }), G.CATS['код'].limit + G.CATS['спорт'].limit);
assert.strictEqual(Duel.scoreDay({ minutes: { 'код': 480, 'спорт': 300 } }), 330);
const many = Array.from({ length: 10 }, () => e('код', 30, '2026-03-02'));
const one = [e('код', 300, '2026-03-02')];
assert.strictEqual(Duel.scoreDay(Duel.buildDuel(many, G.CATS, '2026-03-02').days[0]), Duel.scoreDay(Duel.buildDuel(one, G.CATS, '2026-03-02').days[0]));

// 9. compareDuel
const mk = (m, start = '2026-03-02') => { const d = { v: 1, start, days: days7() }; d.days[0].minutes = { 'код': m }; return d; };
const act = Duel.compareDuel(mk(100), mk(50), '2026-03-04');
assert.strictEqual(act.status, 'active'); assert.strictEqual(act.winner, null);
assert.strictEqual(Duel.compareDuel(mk(100), mk(50), '2026-03-01').status, 'upcoming');
assert.strictEqual(Duel.compareDuel(mk(100), mk(50), '2026-03-09').winner, 'me');
assert.strictEqual(Duel.compareDuel(mk(50), mk(100), '2026-03-09').winner, 'them');
assert.strictEqual(Duel.compareDuel(mk(50), mk(50), '2026-03-09').winner, 'draw');
assert.strictEqual(Duel.compareDuel(mk(50), mk(50), '2026-03-08').status, 'active');
const mm = Duel.compareDuel(mk(100), mk(50, '2026-03-09'), '2026-03-09');
assert.ok(mm.mismatch); assert.strictEqual(mm.winner, null);
assert.ok(Duel.duelLink(d1, 'https://x.test/a#old').startsWith('https://x.test/a#duel='));
assert.deepStrictEqual(Duel.decodeDuel(Duel.duelLink(d1, 'https://x.test/a#old').split('#duel=')[1]), d1);

// 10-11, 13. buildShareData
const s = G.summary([], '2026-03-04');
const st = (name) => ({ name, pet: 'kitten' });
const long = Share.buildShareData(s, st('Ж'.repeat(40)), '2026-03-04');
assert.strictEqual([...long.name].length, 24);
assert.strictEqual(Share.buildShareData(s, st('А‮Б\nВ'), '2026-03-04').name, 'АБВ');
assert.strictEqual(Share.buildShareData(s, st('  \n '), '2026-03-04').name, 'Герой');
assert.strictEqual(Share.buildShareData(s, {}, '2026-03-04').name, 'Герой');
assert.strictEqual(long.pet.name, 'Котёнок-хакер');
const sr = { ...s, raid: { damage: 5.7, hp: 100, trophy: null, name: 'СЕКРЕТНЫЙ_РЕЙД' } };
const withRaid = Share.buildShareData(sr, st('Ян'), '2026-03-04');
assert.ok(!JSON.stringify(withRaid).includes('СЕКРЕТНЫЙ_РЕЙД'));
assert.strictEqual(withRaid.raid.damage, 5);
assert.deepStrictEqual(Share.buildShareData(sr, st('Ян'), '2026-03-04'), withRaid);
assert.deepStrictEqual(Duel.buildDuel(log, map, '2026-03-02'), bd);

// 12. запрещённые конструкции
for (const f of ['share.js', 'duel.js']) {
  const src = fs.readFileSync(require('path').join(__dirname, f), 'utf8');
  for (const w of ['Math.random', 'innerHTML', 'eval', 'fetch', 'XMLHttpRequest']) assert.ok(!src.includes(w), f + ': ' + w);
}
