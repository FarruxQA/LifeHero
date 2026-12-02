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

  // Одежда теперь бесплатная (см. LOOK). Монеты за снятые с продажи футболки возвращаются сами:
  // баланс считается из списка покупок, а неизвестные предметы при загрузке отбрасываются.
  const SHOP = [
    { id: 'pet-dog',      slot: 'pet',   name: '🐶 Щенок',          price: 100, value: '🐶' },
    { id: 'pet-fox',      slot: 'pet',   name: '🦊 Лисёнок',        price: 200, value: '🦊' },
    { id: 'pet-owl',      slot: 'pet',   name: '🦉 Совёнок',        price: 250, value: '🦉' },
    { id: 'pet-dragon',   slot: 'pet',   name: '🐉 Дракончик',      price: 600, value: '🐉' },
    { id: 'visor',        slot: 'face',  name: '🕶️ Кибер-визор',    price: 180, value: '#ff4fd8' },
    { id: 'cape',         slot: 'cape',  name: '🦸 Плащ героя',     price: 250, value: '#8e4ec6' },
    { id: 'wings',        slot: 'wings', name: '🔥 Крылья феникса', price: 400, value: '#ff8a3d' },
    { id: 'aura-bolt',    slot: 'aura',  name: '⚡ Аура молний',    price: 500, value: '#4cc9ff' },
    { id: 'bg-night',     slot: 'bg',    name: 'Ночной город',     price: 120, value: 'night' },
    { id: 'bg-forest',    slot: 'bg',    name: 'Лес',              price: 120, value: 'forest' },
    { id: 'bg-space',     slot: 'bg',    name: 'Космос',           price: 300, value: 'space' },
  ];

  // Облик бесплатный и не влияет на опыт: опыт дают только реальные минуты.
  const LOOK = {
    style: [
      { id: 'classic', name: 'Классика' },
      { id: 'peeps', name: 'Open Peeps' },
      { id: 'adventurer', name: 'Adventurer' },
      { id: '3d', name: '3D' },
    ],
    cls: [
      { id: 'coder', name: 'Кодер', icon: '💻', color: '#ff5c8a' },
      { id: 'scholar', name: 'Учёный', icon: '📚', color: '#4cc9ff' },
      { id: 'athlete', name: 'Атлет', icon: '💪', color: '#35c98e' },
      { id: 'universal', name: 'Универсал', icon: '🌟', color: '#ffcf33' },
    ],
    outfit: [['#3e7bfa', 'синий'], ['#30a46c', 'зелёный'], ['#e5484d', 'красный'], ['#f5a524', 'оранжевый'],
      ['#d64fbf', 'розовый'], ['#14b8c4', 'бирюзовый'], ['#24262d', 'чёрный'], ['#eef0f7', 'белый']],
    hair: [['#4a2f22', 'каштановые'], ['#1b1d26', 'чёрные'], ['#e8c15a', 'светлые'], ['#b5502b', 'рыжие'],
      ['#d9dce6', 'седые'], ['#8e4ec6', 'фиолетовые'], ['#ff5c8a', 'розовые']],
    skin: [['#f6cba5', 'светлая'], ['#e2a77a', 'средняя'], ['#b97a4f', 'смуглая'], ['#7a4b2f', 'тёмная']],
  };
  const MAX_SEED = 9999;
  const defaultLook = () => ({ style: 'classic', seed: 0, cls: 'universal', outfit: LOOK.outfit[0][0], hair: LOOK.hair[0][0], skin: LOOK.skin[0][0] });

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

  // Серия считает активные дни. Один день отдыха её не обрывает, два подряд обрывают:
  // единичный пропуск не должен обнулять мотивацию.
  function streaks(dates, today) {
    const set = new Set(dates);
    const previous = (d) => [shiftDay(d, -1), shiftDay(d, -2)].find((p) => set.has(p));
    const length = (end) => {
      let n = 0;
      for (let d = end; d; d = previous(d)) n++;
      return n;
    };
    const best = Math.max(0, ...[...set].map(length));
    // Сегодняшний день ещё не закончился, поэтому пропущенное «вчера» пока считается отдыхом.
    const last = [today, shiftDay(today, -1), shiftDay(today, -2)].find((d) => set.has(d));
    return { current: last ? length(last) : 0, best };
  }

  // Подсказка котёнка: без вины и угроз, с ближайшей маленькой целью и напоминанием об отдыхе.
  const TIRED_MIN = 360;
  function coach(s, log, today) {
    const done = Object.entries(s.today);
    if (!log.length) return 'Мяу! Начни с малого: даже 10 минут уже шаг.';
    if (!done.length) {
      const recent = [1, 2].some((n) => s.dayTotals[shiftDay(today, -n)] !== undefined);
      if (!recent) return 'С возвращением! Весь опыт на месте. Начнём с маленького шага?';
      if (weekStart(today) === today) return 'Новая неделя — чистый лист. С чего начнём?';
      return 'Что сделаем сегодня? Хватит и маленького шага.';
    }
    if (done.reduce((sum, [, c]) => sum + c.minutes, 0) >= TIRED_MIN) {
      return 'Сегодня сделано очень много. Отдых и сон тоже часть роста.';
    }
    const near = Object.entries(s.stats).filter(([, v]) => v.left <= 40).sort((x, y) => x[1].left - y[1].left)[0];
    if (near) return `До нового уровня «${CATS[near[0]].stat}» всего ${Math.ceil(near[1].left)} XP!`;
    const open = Object.entries(CATS)
      .map(([id, c]) => ({ label: c.label, left: c.quest - (s.today[id]?.minutes || 0) }))
      .filter((q) => q.left > 0).sort((x, y) => x.left - y.left)[0];
    if (!open) return 'Все квесты дня закрыты. Ты молодец, теперь можно отдохнуть!';
    return `Отличный шаг! Если захочешь ещё: квест «${open.label}», осталось ${open.left} мин.`;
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
      ['streak3', '🔥', 'Разогрев', 'Серия из 3 активных дней', streak.best >= 3],
      ['streak7', '⚡', 'Неделя силы', 'Серия из 7 активных дней', streak.best >= 7],
      ['streak30', '🏔️', 'Железная воля', 'Серия из 30 активных дней', streak.best >= 30],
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

  const emptyState = () => ({ log: [], tasks: [], owned: [], equipped: {}, name: 'Герой', timer: null, look: defaultLook() });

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
        .map((t) => ({ id: String(t.id), category: t.category, text: t.text.slice(0, 200), when: typeof t.when === 'string' ? t.when.slice(0, 100) : '' }));
    }
    const ids = new Set(SHOP.map((i) => i.id));
    if (Array.isArray(data.owned)) state.owned = [...new Set(data.owned.filter((id) => ids.has(id)))];
    for (const item of SHOP) {
      if (data.equipped?.[item.slot] === item.id && state.owned.includes(item.id)) state.equipped[item.slot] = item.id;
    }
    if (typeof data.name === 'string' && data.name.trim()) state.name = data.name.trim().slice(0, 24);
    // Облик берём только из списков: значения попадают в SVG.
    const look = data.look || {};
    if (LOOK.cls.some((c) => c.id === look.cls)) state.look.cls = look.cls;
    if (LOOK.style.some((s) => s.id === look.style)) state.look.style = look.style;
    if (Number.isInteger(look.seed) && look.seed >= 0 && look.seed <= MAX_SEED) state.look.seed = look.seed;
    for (const key of ['outfit', 'hair', 'skin']) {
      if (LOOK[key].some(([value]) => value === look[key])) state.look[key] = look[key];
    }
    const t = data.timer;
    if (t && CATS[t.category] && Number.isFinite(t.start)) state.timer = { category: t.category, start: t.start };
    return state;
  }

  const api = {
    CATS, SHOP, LOOK, MAX_SEED, DONE_XP, DONE_LIMIT, DONE_MIN, MAX_MIN, QUEST_COINS, BOSS_COINS, AWARD_COINS,
    dayKey, shiftDay, weekStart, level, levelInfo, title, byDay, dayXp, streaks, summary, coins, coach,
    makeEntry, emptyState, parseState,
  };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Game = api;
})(this);
