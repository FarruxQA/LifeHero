// Правила игры без DOM. Хранится только то, что сделал игрок; всё остальное считается отсюда.
(function (root) {
  'use strict';

  const CATS = {
    'код':   { stat: 'Мастерство', icon: '💻', label: 'Код',   rate: 1.5, limit: 240, quest: 30 },
    'учеба': { stat: 'Знания',     icon: '📚', label: 'Учёба', rate: 1.0, limit: 120, quest: 30 },
    'спорт': { stat: 'Тело',       icon: '💪', label: 'Спорт', rate: 1.0, limit: 60,  quest: 20 },
  };
  const DONE_XP = 20, DONE_LIMIT = 3, DONE_MIN = 15, MAX_MIN = 480;
  const QUEST_COINS = 10, BOSS_COINS = 100, BOSS_HP = 800, AWARD_COINS = 50;
  const TITLES = [[5, 'Новичок'], [15, 'Ученик'], [30, 'Практик'], [55, 'Мастер']];
  const TOP_TITLE = 'Легенда';

  const SHOP = [
    { id: 'shirt-red',    slot: 'shirt', name: 'Красная футболка', price: 40,  value: '#e5484d' },
    { id: 'shirt-green',  slot: 'shirt', name: 'Зелёная футболка', price: 40,  value: '#30a46c' },
    { id: 'shirt-black',  slot: 'shirt', name: 'Чёрное худи',      price: 80,  value: '#24262d' },
    { id: 'pet-cat',      slot: 'pet',   name: 'Кот-напарник',     price: 150, value: '🐈' },
    { id: 'pet-dragon',   slot: 'pet',   name: 'Дракончик',        price: 600, value: '🐉' },
    { id: 'cape',         slot: 'cape',  name: 'Плащ героя',       price: 250, value: '#8e4ec6' },
    { id: 'bg-night',     slot: 'bg',    name: 'Ночной город',     price: 120, value: 'night' },
    { id: 'bg-forest',    slot: 'bg',    name: 'Лес',              price: 120, value: 'forest' },
    { id: 'bg-space',     slot: 'bg',    name: 'Космос',           price: 300, value: 'space' },
  ];

  const normalize = (c) => String(c).toLowerCase().replace(/ё/g, 'е');

  // Дата по местному времени, а не UTC: иначе ночные записи уезжают в другой день.
  function dayKey(date) {
    const p = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
  }
  function shiftDay(key, delta) {
    const [y, m, d] = key.split('-').map(Number);
    return dayKey(new Date(y, m - 1, d + delta));
  }
  const weekStart = (key) => {
    const [y, m, d] = key.split('-').map(Number);
    return shiftDay(key, -((new Date(y, m - 1, d).getDay() + 6) % 7));
  };

  function level(xp) {
    let n = 1;
    while (xp >= 50 * n * (n + 1)) n++;
    return n;
  }
  function levelInfo(xp) {
    const n = level(xp), start = 50 * n * (n - 1), need = 100 * n;
    return { level: n, into: xp - start, need, left: start + need - xp };
  }
  function title(sum) {
    const found = TITLES.find(([top]) => sum <= top);
    return found ? found[1] : TOP_TITLE;
  }

  // { день: { категория: { minutes, done } } }
  function byDay(log) {
    const days = {};
    for (const e of log) {
      if (!CATS[e.category]) continue;
      const day = (days[e.date] ||= {});
      const c = (day[e.category] ||= { minutes: 0, done: 0 });
      c.minutes += e.minutes;
      if (e.done && e.minutes >= DONE_MIN) c.done++;
    }
    return days;
  }
  function dayXp(cats) {
    const xp = {};
    for (const [id, c] of Object.entries(cats)) {
      const r = CATS[id];
      xp[id] = Math.min(c.minutes, r.limit) * r.rate + Math.min(c.done, DONE_LIMIT) * DONE_XP;
    }
    return xp;
  }

  function streaks(dates, today) {
    const set = new Set(dates);
    let best = 0;
    for (const d of set) {
      if (set.has(shiftDay(d, -1))) continue;
      let n = 1;
      while (set.has(shiftDay(d, n))) n++;
      best = Math.max(best, n);
    }
    // Пока сегодняшний день не закончился, вчерашняя серия ещё жива.
    let cursor = set.has(today) ? today : shiftDay(today, -1), current = 0;
    while (set.has(cursor)) { current++; cursor = shiftDay(cursor, -1); }
    return { current, best };
  }

  function summary(log, today) {
    const days = byDay(log);
    const xp = Object.fromEntries(Object.keys(CATS).map((id) => [id, 0]));
    const dayTotals = {}, weeks = {};
    let quests = 0, doneCount = 0, fullDays = 0;
    for (const [date, cats] of Object.entries(days)) {
      let total = 0, q = 0;
      for (const [id, v] of Object.entries(dayXp(cats))) { xp[id] += v; total += v; }
      for (const [id, c] of Object.entries(cats)) {
        if (c.minutes >= CATS[id].quest) q++;
        doneCount += c.done;
      }
      quests += q;
      if (q === Object.keys(CATS).length) fullDays++;
      dayTotals[date] = total;
      const w = weekStart(date);
      weeks[w] = (weeks[w] || 0) + total;
    }
    const stats = Object.fromEntries(Object.entries(xp).map(([id, v]) => [id, { xp: v, ...levelInfo(v) }]));
    const levels = Object.values(stats).reduce((s, v) => s + v.level, 0);
    const streak = streaks(Object.keys(days), today);
    const bosses = Object.values(weeks).filter((v) => v >= BOSS_HP).length;
    const totalXp = Object.values(xp).reduce((a, b) => a + b, 0);

    const awards = [
      ['first', '🌱', 'Первый шаг', 'Сделать первую запись', Object.keys(days).length > 0],
      ['task10', '✅', 'Делатель', '10 законченных задач', doneCount >= 10],
      ['streak3', '🔥', 'Разогрев', '3 дня подряд', streak.best >= 3],
      ['streak7', '⚡', 'Неделя силы', '7 дней подряд', streak.best >= 7],
      ['streak30', '🏔️', 'Железная воля', '30 дней подряд', streak.best >= 30],
      ['full', '🌟', 'Гармония', 'Все квесты за один день', fullDays > 0],
      ['boss', '⚔️', 'Победитель', 'Одолеть босса недели', bosses > 0],
      ['xp1000', '💎', 'Тысяча', '1000 XP всего', totalXp >= 1000],
      ['code10', '🧙', 'Кодер', 'Мастерство 10 уровня', stats['код'].level >= 10],
    ].map(([id, icon, name, hint, got]) => ({ id, icon, name, hint, got }));

    const coinsEarned = quests * QUEST_COINS + bosses * BOSS_COINS
      + awards.filter((a) => a.got).length * AWARD_COINS;

    return {
      stats, levels, title: title(levels), totalXp, streak, awards, coinsEarned, dayTotals,
      today: days[today] || {},
      boss: { hp: BOSS_HP, damage: Math.min(weeks[weekStart(today)] || 0, BOSS_HP) },
    };
  }

  const coins = (s, owned) =>
    Math.max(0, s.coinsEarned - SHOP.filter((i) => owned.includes(i.id)).reduce((a, i) => a + i.price, 0));

  // Проверка новой записи. Возвращает запись или бросает Error с понятным текстом.
  function makeEntry({ category, minutes, note = '', done = false, date }) {
    const cat = normalize(category);
    if (!CATS[cat]) throw new Error('Неизвестная категория');
    const m = Number(minutes);
    if (!Number.isInteger(m) || m < 1 || m > MAX_MIN) throw new Error(`Минуты: целое число от 1 до ${MAX_MIN}`);
    const text = String(note).trim().slice(0, 200);
    if (done && (m < DONE_MIN || !text)) {
      throw new Error(`Для бонуса за задачу нужно от ${DONE_MIN} минут и заметка о результате`);
    }
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || shiftDay(date, 0) !== date) {
      throw new Error('Неверная дата');
    }
    return { date, category: cat, minutes: m, note: text, done: !!done };
  }

  const emptyState = () => ({ log: [], tasks: [], owned: [], equipped: {}, name: 'Герой', timer: null });

  // Граница доверия: файл резервной копии или localStorage может быть любым.
  function parseState(raw) {
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.log)) throw new Error('В файле нет списка записей log');
    const state = emptyState();
    state.log = data.log.map((e) => {
      // Старые записи Python-версии могли быть с «done» без заметки: сохраняем их без бонуса.
      const done = !!e.done && Number(e.minutes) >= DONE_MIN && !!String(e.note || '').trim();
      return makeEntry({ ...e, done });
    });
    if (Array.isArray(data.tasks)) {
      state.tasks = data.tasks
        .filter((t) => t && CATS[t.category] && typeof t.text === 'string')
        .map((t) => ({ id: String(t.id), category: t.category, text: t.text.slice(0, 200) }));
    }
    const ids = new Set(SHOP.map((i) => i.id));
    if (Array.isArray(data.owned)) state.owned = [...new Set(data.owned.filter((id) => ids.has(id)))];
    for (const item of SHOP) {
      if (data.equipped?.[item.slot] === item.id && state.owned.includes(item.id)) state.equipped[item.slot] = item.id;
    }
    if (typeof data.name === 'string' && data.name.trim()) state.name = data.name.trim().slice(0, 24);
    const t = data.timer;
    if (t && CATS[t.category] && Number.isFinite(t.start)) state.timer = { category: t.category, start: t.start };
    return state;
  }

  const api = {
    CATS, SHOP, DONE_XP, DONE_LIMIT, DONE_MIN, MAX_MIN, QUEST_COINS, BOSS_COINS, AWARD_COINS,
    dayKey, shiftDay, weekStart, level, levelInfo, title, byDay, dayXp, streaks, summary, coins,
    makeEntry, emptyState, parseState,
  };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Game = api;
})(this);
