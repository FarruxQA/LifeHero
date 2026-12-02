// Правила игры без DOM. Хранится только то, что сделал игрок; всё остальное считается отсюда.
(function (root) {
  'use strict';

  const CATS = {
    'код':   { stat: 'Мастерство', icon: 'code', label: 'Код',   rate: 1.5, limit: 240, quest: 30 },
    'учеба': { stat: 'Знания',     icon: 'book', label: 'Учёба', rate: 1.0, limit: 120, quest: 30 },
    'спорт': { stat: 'Тело',       icon: 'muscle', label: 'Спорт', rate: 1.0, limit: 90,  quest: 20 },
  };
  const DONE_XP = 20, DONE_LIMIT = 3, DONE_MIN = 15, MAX_MIN = 480;
  const QUEST_COINS = 10, BOSS_COINS = 100, BOSS_HP = 800, AWARD_COINS = 50;
  const CRIT_BASE = 0.10, CRIT_COINS = 15, CRIT_DAY_MAX = 3;
  const COMBO_STEP = 2, COMBO_MAX_STEP = 4, COMBO_DAY_MAX = 20;
  const DAILY_BOSS_HP = 150, DAILY_BOSS_COINS = 20;
  const PERK_EVERY = 4; // очко перка за каждые 4 уровня сверх стартовых трёх
  const AXOLOTL_STREAK = 14;
  const TITLES = [[5, 'Новичок'], [15, 'Ученик'], [30, 'Практик'], [55, 'Мастер']];
  const LEGEND_FROM = 56, LEGEND_STEP = 12;
  // Правила 3.0 действуют только с этой даты (пятница релиза), старая история не пересчитывается.
  const V3_FROM = '2026-12-04';
  const THEME_EPOCH = '2026-11-30'; // понедельник недели релиза = weekStart(V3_FROM)
  const LEGACY_LIMIT = { 'спорт': 60 };
  const EXPEDITION_COST = 60, THEME_BONUS = 0.10;
  const BOSS_THEMES = [
    { cat: 'спорт', name: 'Каменный голем' },
    { cat: 'код',   name: 'Баг-гидра' },
    { cat: 'учеба', name: 'Сфинкс' },
    { cat: null,    name: 'Хаос-страж' },
  ];
  const CHAPTER_NAMES = ['Холодный старт', 'Лабиринт сложности', 'Сверхновая'];
  const EXPEDITION_FINDS = [
    'блестящий камешек у забора', 'старая монетка в траве', 'пёрышко неизвестной птицы', 'тёплый солнечный уголок',
    'забытая записка с рисунком', 'ароматная веточка мяты', 'гладкая ракушка из ручья', 'потерянная варежка',
  ];

  // Одежда теперь бесплатная (см. LOOK). Монеты за снятые с продажи футболки возвращаются сами:
  // баланс считается из списка покупок, а неизвестные предметы при загрузке отбрасываются.
  const SHOP = [
    { id: 'visor',        slot: 'face',  name: 'Кибер-визор',    price: 180, value: '#ff4fd8' },
    { id: 'cape',         slot: 'cape',  name: 'Плащ героя',     price: 250, value: '#8e4ec6' },
    { id: 'wings',        slot: 'wings', name: 'Крылья феникса', price: 400, value: '#ff8a3d' },
    { id: 'aura-bolt',    slot: 'aura',  name: 'Аура молний',    price: 500, value: '#4cc9ff' },
    { id: 'bg-night',     slot: 'bg',    name: 'Ночной город',     price: 120, value: 'night' },
    { id: 'bg-forest',    slot: 'bg',    name: 'Лес',              price: 120, value: 'forest' },
    { id: 'bg-space',     slot: 'bg',    name: 'Космос',           price: 300, value: 'space' },
  ];

  // Питомцы: бонус записывается в запись (entry.pet) и не действует задним числом.
  const PETS = [
    { id: 'kitten',      name: 'Котёнок-хакер',      icon: 'kitten', price: 0,    bonus: { xp: { 'код': 0.10 } },   text: '+10% XP к «Код»' },
    { id: 'cyberowl',    name: 'Кибер-сова',         icon: 'owl', price: 150,  bonus: { xp: { 'учеба': 0.15 } }, text: '+15% XP к «Учёба»' },
    { id: 'firefox',     name: 'Огненный лис',       icon: 'fox', price: 250,  bonus: { xp: { 'спорт': 0.15 } }, text: '+15% XP к «Спорт»' },
    { id: 'robodog',     name: 'Робо-пёс',           icon: 'dog', price: 400,  bonus: { questCoins: 0.20 },      text: '+20% монет за квесты дня' },
    { id: 'focusdragon', name: 'Дракончик фокуса',   icon: 'dragon', price: 650,  bonus: { bossDamage: 0.15, crit: 0.10 }, text: '+15% урона по боссам, +10% к шансу крита' },
    { id: 'axolotl',     name: 'Звёздный аксолотль', icon: 'axolotl', price: 1000, unlockStreak: AXOLOTL_STREAK, bonus: { xpAll: 0.10, freezes: 1 }, text: '+10% XP ко всему, +1 заморозка серии в неделю' },
  ];
  const PERKS = [
    { id: 'focus',    name: 'Фокус',         icon: 'target', text: '+5% XP ко всему',             bonus: { xpAll: 0.05 } },
    { id: 'merchant', name: 'Торговец',      icon: 'bag', text: '+10% монет за квесты дня',    bonus: { questCoins: 0.10 } },
    { id: 'lucky',    name: 'Везунчик',      icon: 'clover', text: '+5% к шансу крита',            bonus: { crit: 0.05 } },
    { id: 'slayer',   name: 'Охотник',       icon: 'sword', text: '+10% урона по боссам',         bonus: { bossDamage: 0.10 } },
    { id: 'iron',     name: 'Железная воля', icon: 'ice', text: '+1 заморозка серии в неделю',  bonus: { freezes: 1 } },
  ];
  const PET_BY = Object.fromEntries(PETS.map((p) => [p.id, p]));
  const PERK_BY = Object.fromEntries(PERKS.map((p) => [p.id, p]));

  // Облик бесплатный и не влияет на опыт: опыт дают только реальные минуты.
  const LOOK = {
    style: [
      { id: 'pixel', name: 'Пиксели' },
      { id: 'classic', name: 'Классика' },
      { id: 'peeps', name: 'Open Peeps' },
      { id: 'adventurer', name: 'Adventurer' },
      { id: '3d', name: '3D' },
    ],
    cls: [
      { id: 'coder', name: 'Кодер', icon: 'code', color: '#ff5c8a' },
      { id: 'scholar', name: 'Учёный', icon: 'book', color: '#4cc9ff' },
      { id: 'athlete', name: 'Атлет', icon: 'muscle', color: '#35c98e' },
      { id: 'universal', name: 'Универсал', icon: 'star', color: '#ffcf33' },
    ],
    outfit: [['#3e7bfa', 'синий'], ['#30a46c', 'зелёный'], ['#e5484d', 'красный'], ['#f5a524', 'оранжевый'],
      ['#d64fbf', 'розовый'], ['#14b8c4', 'бирюзовый'], ['#24262d', 'чёрный'], ['#eef0f7', 'белый']],
    hair: [['#4a2f22', 'каштановые'], ['#1b1d26', 'чёрные'], ['#e8c15a', 'светлые'], ['#b5502b', 'рыжие'],
      ['#d9dce6', 'седые'], ['#8e4ec6', 'фиолетовые'], ['#ff5c8a', 'розовые']],
    skin: [['#f6cba5', 'светлая'], ['#e2a77a', 'средняя'], ['#b97a4f', 'смуглая'], ['#7a4b2f', 'тёмная']],
    figure: [['standard', 'Стандартная'], ['slim', 'Стройная'], ['broad', 'Крепкая']],
    hairStyle: [['short', 'Короткие'], ['long', 'Длинные'], ['bun', 'Пучок'], ['spiky', 'Ёжик']],
  };
  const MAX_SEED = 9999;
  const defaultLook = () => ({ style: 'pixel', seed: 0, cls: 'universal', outfit: LOOK.outfit[0][0], hair: LOOK.hair[0][0], skin: LOOK.skin[0][0], figure: 'standard', hairStyle: 'short' });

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
    if (sum >= LEGEND_FROM) return `Легенда ★${Math.floor((sum - LEGEND_FROM) / LEGEND_STEP) + 1}`;
    const found = TITLES.find(([top]) => sum <= top);
    return found[1];
  }

  // { день: { категория: { minutes, done } } }
  function byDay(log) {
    const days = {}, seen = new Set();
    for (const e of log) {
      if (!CATS[e.category]) continue;
      const day = (days[e.date] ||= {});
      const c = (day[e.category] ||= { minutes: 0, done: 0 });
      c.minutes += e.minutes;
      if (!e.done || e.minutes < DONE_MIN) continue;
      // С 3.0 повтор заметки за день не считается новой задачей (как в summary).
      const key = `${e.date}|${e.category}|${noteKey(e.note || '')}`;
      if (e.date >= V3_FROM && seen.has(key)) continue;
      seen.add(key);
      c.done++;
    }
    return days;
  }
  const limitFor = (cat, date) => (date < V3_FROM && LEGACY_LIMIT[cat]) || CATS[cat].limit;
  const noteKey = (note) => normalize(note).replace(/\s+/g, ' ').trim();
  const dayDiff = (a, b) => {
    const t = (k) => Date.UTC(...k.split('-').map((v, i) => (i === 1 ? v - 1 : +v)));
    return Math.round((t(b) - t(a)) / 864e5);
  };
  // Тема босса недели: null до 3.0, дальше по кругу с понедельника THEME_EPOCH.
  const bossTheme = (date) => date < V3_FROM ? null
    : BOSS_THEMES[Math.floor(dayDiff(THEME_EPOCH, weekStart(date)) / 7) % BOSS_THEMES.length];
  // Подпись главы: 4 недели от недели первой записи, без наград.
  function chapter(log, today) {
    const first = log.map((e) => e.date).sort()[0];
    const w = Math.max(0, Math.floor(dayDiff(weekStart(first || today), weekStart(today)) / 7));
    const num = Math.floor(w / 4) + 1;
    return { num, week: w % 4 + 1, name: CHAPTER_NAMES[(num - 1) % CHAPTER_NAMES.length] };
  }
  const expeditionFind = (x) => EXPEDITION_FINDS[fnv1a32(`${x.date}|${x.pet}`) % EXPEDITION_FINDS.length];

  function dayXp(cats, date = V3_FROM) {
    const xp = {};
    for (const [id, c] of Object.entries(cats)) {
      const r = CATS[id];
      xp[id] = Math.min(c.minutes, limitFor(id, date)) * r.rate + Math.min(c.done, DONE_LIMIT) * DONE_XP;
    }
    return xp;
  }

  // FNV-1a 32 бит по UTF-8: детерминированный «кубик» для критов вместо Math.random.
  function fnv1a32(str) {
    let h = 0x811c9dc5;
    for (const b of new TextEncoder().encode(str)) h = Math.imul(h ^ b, 0x01000193) >>> 0;
    return h;
  }

  // Серия считает активные дни. Один день отдыха её не обрывает, два подряд обрывают.
  // Заморозка (sources: [{ from, count }]) перекрывает два пропуска подряд, не больше count на ISO-неделю
  // и только для пропусков после даты from. Идём вперёд по датам, поэтому результат однозначен.
  function streakCalc(dates, today, sources = []) {
    const sorted = [...new Set(dates)].sort();
    const len = {}, usedWeek = {};
    let used = 0, best = 0, reach = null;
    sorted.forEach((d, i) => {
      const p = sorted[i - 1];
      let linked = p === shiftDay(d, -1) || p === shiftDay(d, -2);
      if (!linked && p && p === shiftDay(d, -3)) {
        const w = weekStart(shiftDay(p, 1));
        const cap = sources.filter((x) => x.from <= p).reduce((a, x) => a + x.count, 0);
        if ((usedWeek[w] || 0) < cap) { usedWeek[w] = (usedWeek[w] || 0) + 1; used++; linked = true; }
      }
      len[d] = linked ? len[p] + 1 : 1;
      best = Math.max(best, len[d]);
      if (!reach && len[d] >= AXOLOTL_STREAK) reach = d;
    });
    // Сегодняшний день ещё не закончился, поэтому пропущенное «вчера» пока считается отдыхом.
    const last = [today, shiftDay(today, -1), shiftDay(today, -2)].find((d) => len[d]);
    return { current: last ? len[last] : 0, best, used, reach };
  }
  const streaks = (dates, today, sources) => {
    const { current, best } = streakCalc(dates, today, sources);
    return { current, best };
  };

  // Подсказка котёнка: без вины и угроз, с ближайшей маленькой целью и напоминанием об отдыхе.
  const TIRED_MIN = 360;
  function coach(s, log, today) {
    const done = Object.entries(s.today);
    if (!log.length) return 'Мяу! Начни с малого: даже 10 минут уже шаг.';
    if (!done.length) {
      const last = log.map((e) => e.date).sort().pop();
      if (last <= shiftDay(today, -7)) {
        return `С возвращением! Тебя не было ${dayDiff(last, today)} дн. Прогресс бережно сохранён, штрафов нет. Сегодня хватит 15 минут в любой категории.`;
      }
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

  // extra = { perks: [{ id, date }], owned: [id], ownedAt: { id: date } } — всё необязательно.
  function summary(log, today, extra = {}) {
    const perks = (extra.perks || []).filter((p) => PERK_BY[p.id]);
    const owned = extra.owned || [], ownedAt = extra.ownedAt || {};
    const days = byDay(log);
    const xp = Object.fromEntries(Object.keys(CATS).map((id) => [id, 0]));
    const dayTotals = {}, weekDmg = {};
    let doneCount = 0, fullDays = 0, questCoins = 0, comboCoins = 0, bossDayCoins = 0;
    let critTotal = 0, critCoins = 0, critToday = 0, comboToday = 0, comboCoinsToday = 0, dailyDmg = 0;

    const byDate = {};
    log.forEach((e) => { if (CATS[e.category]) (byDate[e.date] ||= []).push(e); });
    for (const [date, list] of Object.entries(byDate)) {
      const active = perks.filter((p) => p.date <= date).map((p) => PERK_BY[p.id].bonus);
      const st = {};
      let n = 0, combo = 0, crits = 0, dmg = 0, total = 0, q = 0;
      const v3 = date >= V3_FROM, theme = bossTheme(date);
      for (const e of list) {
        const cat = CATS[e.category], c = (st[e.category] ||= { minutes: 0, counted: 0, done: 0, quest: false, notes: new Set() });
        const pet = PET_BY[e.pet]?.bonus || {};
        const sumB = (k) => (pet[k] || 0) + active.reduce((a, b) => a + (b[k] || 0), 0);
        const counted = Math.min(e.minutes, limitFor(e.category, date) - c.counted);
        c.counted += counted;
        let base = counted * cat.rate;
        if (e.done && e.minutes >= DONE_MIN) {
          const key = noteKey(e.note ?? ''), fresh = !v3 || !c.notes.has(key);
          c.notes.add(key);
          if (fresh) { if (c.done < DONE_LIMIT) base += DONE_XP; c.done++; }
        }
        const x = base * (1 + (pet.xp?.[e.category] || 0) + sumB('xpAll'));
        xp[e.category] += x; total += x;
        dmg += x * (1 + sumB('bossDamage') + (theme && theme.cat === e.category ? THEME_BONUS : 0));
        c.minutes += e.minutes;
        if (!c.quest && c.minutes >= cat.quest) { // монеты берутся по записи, закрывшей квест
          c.quest = true; q++;
          questCoins += Math.round(QUEST_COINS * (1 + sumB('questCoins')));
        }
        if (e.minutes >= DONE_MIN) {
          n++;
          combo += Math.min(n - 1, COMBO_MAX_STEP) * COMBO_STEP;
          const roll = fnv1a32(v3 ? `${date}|${n}` : `${e.date}|${e.category}|${e.minutes}|${e.note ?? ''}|${n}`) / 2 ** 32;
          if (crits < CRIT_DAY_MAX && roll < CRIT_BASE + sumB('crit')) crits++;
        }
      }
      combo = Math.min(combo, COMBO_DAY_MAX);
      comboCoins += combo; critTotal += crits; critCoins += crits * CRIT_COINS;
      if (dmg >= DAILY_BOSS_HP) bossDayCoins += DAILY_BOSS_COINS;
      if (q === Object.keys(CATS).length) fullDays++;
      for (const c of Object.values(st)) doneCount += c.done;
      dayTotals[date] = total;
      const w = weekStart(date);
      weekDmg[w] = (weekDmg[w] || 0) + dmg;
      if (date === today) { comboToday = n; comboCoinsToday = combo; critToday = crits; dailyDmg = dmg; }
    }
    const stats = Object.fromEntries(Object.entries(xp).map(([id, v]) => [id, { xp: v, ...levelInfo(v) }]));
    const levels = Object.values(stats).reduce((s, v) => s + v.level, 0);

    // Аксолотль открывается серией 14 (без заморозок) и тогда бесплатен; его заморозки действуют после этой даты.
    const plain = streakCalc(Object.keys(days), today);
    const sources = [];
    if (owned.includes('axolotl')) sources.push({ from: ownedAt.axolotl || today, count: PET_BY.axolotl.bonus.freezes });
    else if (plain.reach) sources.push({ from: plain.reach, count: PET_BY.axolotl.bonus.freezes });
    for (const p of perks) if (PERK_BY[p.id].bonus.freezes) sources.push({ from: p.date, count: PERK_BY[p.id].bonus.freezes });
    const sc = sources.length ? streakCalc(Object.keys(days), today, sources) : plain;
    const streak = { current: sc.current, best: sc.best };
    const petsUnlocked = PETS.filter((p) => p.id === 'kitten' || owned.includes(p.id)
      || (p.unlockStreak && plain.best >= p.unlockStreak)).map((p) => p.id);

    const bosses = Object.values(weekDmg).filter((v) => v >= BOSS_HP).length;
    const totalXp = Object.values(xp).reduce((a, b) => a + b, 0);

    const awards = [
      ['first', 'sprout', 'Первый шаг', 'Сделать первую запись', Object.keys(days).length > 0],
      ['task10', 'check', 'Делатель', '10 законченных задач', doneCount >= 10],
      ['streak3', 'flame', 'Разогрев', 'Серия из 3 активных дней', streak.best >= 3],
      ['streak7', 'bolt', 'Неделя силы', 'Серия из 7 активных дней', streak.best >= 7],
      ['streak30', 'mountain', 'Железная воля', 'Серия из 30 активных дней', streak.best >= 30],
      ['full', 'star', 'Гармония', 'Все квесты за один день', fullDays > 0],
      ['boss', 'sword', 'Победитель', 'Одолеть босса недели', bosses > 0],
      ['xp1000', 'gem', 'Тысяча', '1000 XP всего', totalXp >= 1000],
      ['code10', 'code', 'Кодер', 'Мастерство 10 уровня', stats['код'].level >= 10],
    ].map(([id, icon, name, hint, got]) => ({ id, icon, name, hint, got }));

    const coinsEarned = questCoins + comboCoins + critCoins + bossDayCoins + bosses * BOSS_COINS
      + awards.filter((a) => a.got).length * AWARD_COINS;
    const total = Math.max(0, Math.floor((levels - 3) / PERK_EVERY));
    const weekToday = weekDmg[weekStart(today)] || 0;

    return {
      stats, levels, title: title(levels), bossTheme: bossTheme(today), totalXp, streak, awards, coinsEarned, dayTotals,
      today: days[today] || {},
      combo: { today: comboToday, coinsToday: comboCoinsToday },
      crits: { total: critTotal, today: critToday, coins: critCoins },
      comboCoins,
      dailyBoss: { hp: DAILY_BOSS_HP, damage: Math.min(dailyDmg, DAILY_BOSS_HP), defeated: dailyDmg >= DAILY_BOSS_HP },
      boss: { hp: BOSS_HP, damage: Math.min(weekToday, BOSS_HP), defeated: weekToday >= BOSS_HP },
      perkPoints: { total, used: perks.length, free: Math.max(0, total - perks.length) },
      freezesUsed: sc.used,
      petsUnlocked,
    };
  }

  const coins = (s, owned, expeditions = []) =>
    Math.max(0, s.coinsEarned - [...SHOP, ...PETS].filter((i) => owned.includes(i.id)).reduce((a, i) => a + i.price, 0)
      - expeditions.length * EXPEDITION_COST);

  // Проверка новой записи. Возвращает запись или бросает Error с понятным текстом.
  function makeEntry({ category, minutes, note = '', done = false, date, pet }) {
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
    const entry = { date, category: cat, minutes: m, note: text, done: !!done };
    if (PET_BY[pet]) entry.pet = pet;
    return entry;
  }

  const validDate = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && shiftDay(d, 0) === d;
  const emptyState = () => ({
    log: [], tasks: [], owned: [], equipped: {}, name: 'Герой', timer: null, look: defaultLook(),
    pet: 'kitten', ownedAt: {}, perks: [], settings: { sound: true, vibrate: true, theme: 'dark' },
    lastBackup: null, onboarded: false, expeditions: [],
  });
  const BACKUP_EVERY = 14;   // дней между напоминаниями о резервной копии

  // Пора ли напомнить о резервной копии: есть что терять и копии нет или она старше двух недель.
  function backupDue(state, today) {
    if (state.log.length < 3) return false;
    return !state.lastBackup || shiftDay(state.lastBackup, BACKUP_EVERY) <= today;
  }

  // Что ещё можно получить сегодня: остатки лимитов, бонусов задач, критов и комбо.
  function dayStatus(s, today, log) {
    const cats = Object.fromEntries(Object.entries(CATS).map(([id, c]) => {
      const t = s.today[id] || { minutes: 0, done: 0 };
      return [id, { minutesLeft: Math.max(0, limitFor(id, today) - t.minutes), doneLeft: Math.max(0, DONE_LIMIT - t.done) }];
    }));
    const n = log.filter((e) => e.date === today && e.minutes >= DONE_MIN).length;
    const nextCombo = s.combo.coinsToday >= COMBO_DAY_MAX ? 0
      : Math.min(Math.min(n, COMBO_MAX_STEP) * COMBO_STEP, COMBO_DAY_MAX - s.combo.coinsToday);
    return { cats, critsLeft: Math.max(0, CRIT_DAY_MAX - s.crits.today), nextCombo, comboLeft: Math.max(0, COMBO_DAY_MAX - s.combo.coinsToday) };
  }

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
    const ids = new Set([...SHOP, ...PETS].map((i) => i.id)); // старые pet-* не входят: монеты возвращаются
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
    for (const key of ['figure', 'hairStyle']) {
      if (LOOK[key].some(([value]) => value === look[key])) state.look[key] = look[key];
    }
    if (PET_BY[data.pet] && (data.pet === 'kitten' || state.owned.includes(data.pet)
      || (data.pet === 'axolotl' && streakCalc(state.log.map((e) => e.date), '').best >= AXOLOTL_STREAK))) state.pet = data.pet;
    if (data.ownedAt && typeof data.ownedAt === 'object') {
      for (const [id, d] of Object.entries(data.ownedAt)) if (state.owned.includes(id) && validDate(d)) state.ownedAt[id] = d;
    }
    if (Array.isArray(data.perks)) {
      for (const p of data.perks) {
        if (p && PERK_BY[p.id] && validDate(p.date) && !state.perks.some((x) => x.id === p.id)) state.perks.push({ id: p.id, date: p.date });
      }
    }
    if (Array.isArray(data.expeditions)) {
      const dates = new Set();   // одна вылазка в день — это и есть ограничение размера
      for (const x of data.expeditions) {
        if (x && validDate(x.date) && PET_BY[x.pet] && !dates.has(x.date)) { dates.add(x.date); state.expeditions.push({ date: x.date, pet: x.pet }); }
      }
    }
    const set = data.settings || {};
    for (const key of ['sound', 'vibrate']) if (typeof set[key] === 'boolean') state.settings[key] = set[key];
    if (set.theme === 'dark' || set.theme === 'light') state.settings.theme = set.theme;
    const t = data.timer;
    if (t && CATS[t.category] && Number.isFinite(t.start)) state.timer = { category: t.category, start: t.start };
    if (validDate(data.lastBackup)) state.lastBackup = data.lastBackup;
    // Старые игроки с записями быстрый старт уже прошли по сути.
    state.onboarded = typeof data.onboarded === 'boolean' ? data.onboarded : state.log.length > 0;
    return state;
  }

  const api = {
    CATS, SHOP, PETS, PERKS, LOOK, MAX_SEED, DONE_XP, DONE_LIMIT, DONE_MIN, MAX_MIN, QUEST_COINS, BOSS_COINS, BOSS_HP, AWARD_COINS,
    CRIT_BASE, CRIT_COINS, CRIT_DAY_MAX, COMBO_STEP, COMBO_MAX_STEP, COMBO_DAY_MAX, DAILY_BOSS_HP, DAILY_BOSS_COINS, PERK_EVERY,
    fnv1a32, V3_FROM, THEME_EPOCH, EXPEDITION_COST, limitFor, noteKey, bossTheme, chapter, expeditionFind,
    dayKey, shiftDay, weekStart, level, levelInfo, title, byDay, dayXp, streaks, summary, coins, coach,
    makeEntry, emptyState, parseState, backupDue, dayStatus, BACKUP_EVERY,
  };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Game = api;
})(this);
