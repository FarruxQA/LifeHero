// Правила игры без DOM. Хранится только то, что сделал игрок; всё остальное считается отсюда.
(function (root) {
  'use strict';

  // словари без прототипа: ключи '__proto__', 'constructor' и т.п. не находятся
  const dict = (o) => Object.assign(Object.create(null), o);
  const CATS = dict({
    'код':   { stat: 'Мастерство', icon: 'code', label: 'Код',   rate: 1.5, limit: 240, quest: 30 },
    'учеба': { stat: 'Знания',     icon: 'book', label: 'Учёба', rate: 1.0, limit: 120, quest: 30 },
    'спорт': { stat: 'Тело',       icon: 'muscle', label: 'Спорт', rate: 1.0, limit: 90,  quest: 25 },
  });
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
  // Личный рейд: урон считается из записей с entry.raid, не хранится, XP и монет не даёт.
  const RAID_ID = /^r[1-9]\d{0,2}$/, RAID_SUB_ID = /^s[1-9]$/;
  const RAID_MIN = 60, RAID_MAX_MIN = 2400, RAID_STEP = 15, RAID_ARMOR_MAX = 3, RAID_SUBTASKS = 5, RAID_MAX = 50, BLOCK_MIN = 5;
  const RAID_TROPHIES = ['Перо феникса', 'Клык титана', 'Кристалл фокуса', 'Знамя победы', 'Печать мастера',
    'Шестерня времени', 'Щит упорства', 'Корона дедлайнов', 'Свиток прозрения'];
  const focusBlocks = (min) => Math.floor(min / BLOCK_MIN);
  const nextRaidId = (raids, seq = 0) => raids.length >= RAID_MAX ? null
    : `r${Math.max(seq, 0, ...raids.map((r) => +String(r.id).slice(1) || 0)) + 1}`;
  const armorAt = (raid, d) => Math.max(0, raid.armor - raid.subtasks.filter((t) => t.doneOn && t.doneOn <= d).length);
  const THEME_EPOCH = '2026-11-30'; // понедельник недели релиза = weekStart(V3_FROM)
  const LEGACY_LIMIT = { 'спорт': 60 };
  const LEGACY_QUEST = { 'спорт': 20 }; // иначе прошлые дни потеряли бы монеты за квест
  const CUSTOM_MAX = 6, CUSTOM_DAY_LIMIT = 120, CUSTOM_DONE_LIMIT = 3, CUSTOM_QUEST_MAX = 2, LATE_MAX = 2;
  const CUSTOM_COLORS = { ruby: '#e5484d', amber: '#f5a524', mint: '#30a46c', sky: '#4cc9ff', violet: '#8e4ec6', rose: '#ff5c8a' };
  const CUSTOM_ICONS = ['pencil', 'target', 'chart', 'rocket', 'sun', 'gem', 'star', 'bolt', 'sprout', 'mountain'];
  const CUSTOM_ID = /^c[1-9]\d?$/;
  // Тексты интерфейса (выводить только через textContent).
  const TEXTS = {
    welcomeBack: 'С возвращением! Прогресс бережно сохранён, штрафов нет. Сегодня хватит 15 минут в любой категории, чтобы спокойно войти в ритм.',
    categoryAdded: 'Новая категория добавлена — она участвует в дневных лимитах, квестах и прокачке героя.',
    repeatNote: 'Похожая запись уже учтена сегодня — повторный бонус задачи не начисляется, чтобы прогресс оставался честным.',
  };
  const EXPEDITION_COST = 60, THEME_BONUS = 0.10;
  const BOSS_THEMES = [
    { id: 'C-01', cat: 'спорт', cond: null,     name: 'Сборщик' },
    { id: 'R-07', cat: 'код',   cond: null,     name: 'Хроно-Дрон' },
    { id: 'M-99', cat: 'учеба', cond: null,     name: 'Архитектор' },
    { id: 'X-00', cat: null,    cond: 'rhythm', name: 'Ядро Ритма' },
  ];
  const CHAPTER_NAMES = ['Холодный старт', 'Лабиринт сложности', 'Сверхновая'];
  const EXPEDITION_FINDS = [
    'блестящий камешек у забора', 'старая монетка в траве', 'пёрышко неизвестной птицы', 'тёплый солнечный уголок',
    'забытая записка с рисунком', 'ароматная веточка мяты', 'гладкая ракушка из ручья', 'потерянная варежка',
  ];

  // 3.1: стадии питомца (только визуал), пробуждение и локации вылазок. XP, монеты и урон не затрагивают.
  const PET_STAGES = [{ id: 'baby', name: 'Малыш', from: 0 }, { id: 'adept', name: 'Адепт', from: 500 }, { id: 'legend', name: 'Легенда', from: 2000 }];
  const WAKE_MIN = 2;
  const EXPEDITION_LOCATIONS = [
    { id: 'forest', name: 'Кибер-лес',
      opens: ['Питомец свернул на тропу из светящихся пикселей.', 'Лес встретил его тихим гудением серверов.', 'Между деревьями мигнул зелёный огонёк.', 'Питомец пошёл по мху из тёплых проводов.'],
      events: ['Пиксельные жуки водили хоровод у ручья.', 'Ветер шуршал листвой из нулей и единиц.', 'Старый дуб подмигнул ему лампочкой.', 'Питомец нашёл поляну, где растёт тишина.'],
      endings: ['Домой он вернулся с листиком в усах.', 'Лес проводил его мягким светом.', 'Уснул по дороге, довольный прогулкой.'],
      souvenirs: ['Светлячок-байт', 'Лист из нулей', 'Мшистый чип', 'Шишка-кэш', 'Росинка пикселя', 'Зелёный огонёк'] },
    { id: 'archive', name: 'Архив Древнего Кода',
      opens: ['Питомец нашёл пыльную дверь с надписью README.', 'В архиве пахло старой бумагой и чернилами.', 'Лестница вниз вела к полкам с рукописями.', 'Питомец тихо вошёл в зал каталогов.'],
      events: ['Внутри шептали старые перфокарты.', 'Свиток с рекурсией никак не кончался.', 'Пыльный сервер что-то сонно бормотал.', 'Питомец прочёл заметку на полях мануала.'],
      endings: ['Обратно шёл, мурлыча забытый алгоритм.', 'Он вышел, чихнув от древней пыли.', 'На выходе дверь тихо сказала «до связи».'],
      souvenirs: ['Бит чётности', 'Перфокарта №42', 'Закладка из лога', 'Свиток рекурсии', 'Чернильный байт', 'Ключ от шкафа'] },
    { id: 'peak', name: 'Пик Выносливости',
      opens: ['Питомец начал подъём по ступеням из камня.', 'Утренний холод бодрил и подгонял вперёд.', 'Тропа вилась вверх между облаками.', 'Питомец завязал шнурки и пошёл на пик.'],
      events: ['На привале он делил воду с горным ветром.', 'Эхо повторило его шаги трижды.', 'Над тропой пролетел орёл-дрон.', 'Каждый шаг отзывался ровным дыханием.'],
      endings: ['Вершина встретила рассветом.', 'Спустился лёгкой рысью и с улыбкой.', 'Внизу его ждал тёплый чай и отдых.'],
      souvenirs: ['Камешек с вершины', 'Ледяной кристалл', 'Флажок пика', 'Орлиное перо', 'Значок восхождения', 'Снежинка-медаль'] },
  ];
  const LOC_BY = dict(Object.fromEntries(EXPEDITION_LOCATIONS.map((l) => [l.id, l])));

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
    { id: 'robot',       name: 'Робо-компаньон',     icon: 'robot', price: 300, bonus: { xpCustom: 0.10 },     text: '+10% XP к своим категориям' },
    { id: 'axolotl',     name: 'Звёздный аксолотль', icon: 'axolotl', price: 1000, unlockStreak: AXOLOTL_STREAK, bonus: { xpAll: 0.10, freezes: 1 }, text: '+10% XP ко всему, +1 заморозка серии в неделю' },
  ];
  const PERKS = [
    { id: 'focus',    name: 'Фокус',         icon: 'target', text: '+5% XP ко всему',             bonus: { xpAll: 0.05 } },
    { id: 'merchant', name: 'Торговец',      icon: 'bag', text: '+10% монет за квесты дня',    bonus: { questCoins: 0.10 } },
    { id: 'lucky',    name: 'Везунчик',      icon: 'clover', text: '+5% к шансу крита',            bonus: { crit: 0.05 } },
    { id: 'slayer',   name: 'Охотник',       icon: 'sword', text: '+10% урона по боссам',         bonus: { bossDamage: 0.10 } },
    { id: 'iron',     name: 'Железная воля', icon: 'ice', text: '+1 заморозка серии в неделю',  bonus: { freezes: 1 } },
  ];
  const PET_BY = dict(Object.fromEntries(PETS.map((p) => [p.id, p])));
  const PERK_BY = dict(Object.fromEntries(PERKS.map((p) => [p.id, p])));

  // Облик бесплатный и не влияет на опыт: опыт дают только реальные минуты.
  const LOOK = {
    style: [{ id: 'pixel', name: 'Пиксели' }],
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
  const defaultLook = () => ({ style: 'pixel', cls: 'universal', outfit: LOOK.outfit[0][0], hair: LOOK.hair[0][0], skin: LOOK.skin[0][0], figure: 'standard', hairStyle: 'short' });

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

  // Правила 3.0 (дедуп заметок, late cap, крит по `${date}|${n}`): с V3_FROM для всех,
  // для своих категорий — всегда (они новые, старых записей в них нет, кроме подобранных вручную).
  const rules3 = (e, map) => e.date >= V3_FROM || !!map[e.category]?.custom;
  // { день: { категория: { minutes, done } } }
  function byDay(log, map = CATS) {
    const days = {}, seen = new Set(), lateN = {}, customN = {};
    for (const e of log) {
      if (!map[e.category]) continue;
      const day = (days[e.date] ||= {});
      const c = (day[e.category] ||= { minutes: 0, done: 0 });
      c.minutes += e.minutes;
      // те же правила, что в summary: late cap, дедуп заметок, общий пул задач своих категорий
      const custom = !!map[e.category].custom, v3 = rules3(e, map);
      if (v3 && e.late === true && e.minutes >= DONE_MIN && (lateN[e.date] = (lateN[e.date] || 0) + 1) > LATE_MAX) continue;
      if (!e.done || e.minutes < DONE_MIN) continue;
      const key = `${e.date}|${e.category}|${noteKey(e.note || '')}`;
      if (v3 && seen.has(key)) continue;
      seen.add(key);
      if (custom && (customN[e.date] || 0) >= CUSTOM_DONE_LIMIT) continue;
      if (custom) customN[e.date] = (customN[e.date] || 0) + 1;
      c.done++;
    }
    return days;
  }
  const limitFor = (cat, date, map = CATS) => (date < V3_FROM && LEGACY_LIMIT[cat]) || map[cat].limit;
  // Цены расходников и лимиты наград (3.1, часть 3). XP за монеты не продаётся.
  // Расходник «+1 бонус задачи» убран по решению пользователя: XP только за минуты.
  const PRICES = { reroll: 30, shield: 80, boost: 50 }, REROLL_MAX = 2, REWARD_MAX = 20, OLD_SLOT_PRICE = 100;
  const REWARD_ID = /^w[1-9]\d{0,2}$/;
  // Переброс квеста: детерминированный сдвиг от базы по хэшу «дата|категория|k».
  function questFor(cat, date, map = CATS, rerolls = {}) {
    const base = (date < V3_FROM && LEGACY_QUEST[cat]) || map[cat].quest;
    const k = rerolls?.[date]?.[cat] || 0;
    return k > 0 ? Math.min(60, Math.max(10, base + [-10, -5, 5, 10][fnv1a32(`${date}|${cat}|${k}`) % 4])) : base;
  }
  const nextRewardId = (rewards, seq = 0) => rewards.length >= REWARD_MAX ? null
    : `w${Math.max(seq, 0, ...rewards.map((r) => +String(r.id).slice(1) || 0)) + 1}`;
  // Всё, что потрачено на награды и расходники (монеты считаются по снимкам цен).
  const spent = (s) => (s.redeemed || []).reduce((a, r) => a + r.cost, 0)
    + Object.values(s.rerolls || {}).reduce((a, d) => a + Object.values(d).reduce((x, k) => x + k, 0), 0) * PRICES.reroll
    + (s.shields || []).length * PRICES.shield + (s.boosts || []).length * PRICES.boost
    + Object.keys(s.bonusSlots || {}).length * OLD_SLOT_PRICE; // старые покупки слота: монеты не возвращаются
  function catalog(custom = []) {
    const map = dict(CATS);
    for (const c of custom) {
      map[c.id] = { stat: c.name, label: c.name, icon: c.icon, color: CUSTOM_COLORS[c.colorKey], rate: c.weight,
        limit: c.dailyLimit, quest: c.questMinutes, custom: true };
    }
    return map;
  }
  // seq = state.customSeq: наибольший когда-либо выданный номер, чтобы id не переиспользовались после удаления.
  // Вызывающий обязан сохранить state.customSeq = номер выданного id.
  const nextCustomId = (custom, seq = 0) => custom.length >= CUSTOM_MAX ? null
    : `c${Math.max(seq, 0, ...custom.map((c) => +c.id.slice(1))) + 1}`;
  // Фазы робо-босса: только визуал.
  const bossPhase = (damage, hp) => damage >= hp ? 'down' : damage < hp / 3 ? 1 : damage < hp * 2 / 3 ? 2 : 3;
  const bossCaption = (t, map = CATS) => `Робо-босс недели: ${t.id} ${t.name} — цель ${BOSS_HP} XP; мягкий бонус +${Math.round(THEME_BONUS * 100)}% урона `
    + (t.cat ? `в категории «${map[t.cat].label}».` : 'за записи в день после активного дня.');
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
  const expeditionFind = (x) => EXPEDITION_FINDS[fnv1a32(`${x.date}|${x.petId ?? x.pet}`) % EXPEDITION_FINDS.length];

  const expeditionTale = (x) => {
    const loc = LOC_BY[x.location] ?? EXPEDITION_LOCATIONS[0];
    const h = fnv1a32(`${x.date}|${x.petId ?? x.pet}|${loc.id}`);
    const lines = [loc.opens[h % loc.opens.length], loc.events[(h >>> 8) % loc.events.length]];
    if (((h >>> 24) & 1) === 1) lines.push(loc.endings[(h >>> 16) % loc.endings.length]);
    return { location: { id: loc.id, name: loc.name }, lines, souvenir: loc.souvenirs[(h >>> 4) % loc.souvenirs.length] };
  };

  // Какие категории растят питомца (только визуал стадии).
  const petProfile = (petId, catId, map = CATS) => {
    if (petId === 'kitten') return catId === 'код';
    if (petId === 'cyberowl') return catId === 'учеба';
    if (petId === 'firefox') return catId === 'спорт';
    if (petId === 'robot') return !!map[catId]?.custom;
    return !!PET_BY[petId] && !!map[catId];
  };
  const petStage = (xp) => {
    const v = Math.max(0, Number(xp) || 0);
    let i = PET_STAGES.length - 1;
    while (PET_STAGES[i].from > v) i--;
    const next = PET_STAGES[i + 1]?.from ?? null;
    return { stage: i, id: PET_STAGES[i].id, name: PET_STAGES[i].name, into: v, need: next, next };
  };
  const petAwake = (log, today, wokeOn) => wokeOn === today || log.some((e) => e.date === today && e.minutes >= WAKE_MIN);

  function dayXp(cats, date = V3_FROM, map = CATS) {
    const xp = {};
    for (const [id, c] of Object.entries(cats)) {
      const r = map[id];
      xp[id] = Math.min(c.minutes, limitFor(id, date, map)) * r.rate + Math.min(c.done, DONE_LIMIT) * DONE_XP;
    }
    return xp;
  }

  // FNV-1a 32 бит по UTF-8: детерминированный «кубик» для критов вместо генератора случайных чисел.
  const ENC = new TextEncoder();
  function fnv1a32(str) {
    let h = 0x811c9dc5;
    for (const b of ENC.encode(str)) h = Math.imul(h ^ b, 0x01000193) >>> 0;
    return h;
  }

  // Серия считает активные дни. Один день отдыха её не обрывает, два подряд обрывают.
  // Заморозка (sources: [{ from, count }]) перекрывает два пропуска подряд, не больше count на ISO-неделю
  // и только для пропусков после даты from. Идём вперёд по датам, поэтому результат однозначен.
  function streakCalc(dates, today, sources = []) {
    const sorted = [...new Set(dates)].sort();
    const len = {}, usedWeek = {}, shields = sources.filter((x) => x.once).map((x) => x.date).sort(), spentShield = new Set();
    sources = sources.filter((x) => !x.once);
    let used = 0, best = 0, reach = null;
    sorted.forEach((d, i) => {
      const p = sorted[i - 1];
      let linked = p === shiftDay(d, -1) || p === shiftDay(d, -2);
      if (!linked && p && p === shiftDay(d, -3)) {
        const w = weekStart(shiftDay(p, 1));
        const cap = sources.filter((x) => x.from <= p).reduce((a, x) => a + x.count, 0);
        if ((usedWeek[w] || 0) < cap) { usedWeek[w] = (usedWeek[w] || 0) + 1; used++; linked = true; }
        else {   // разовый щит: купленный не позже p+2, один щит — один разрыв
          const sh = shields.find((x) => x <= shiftDay(p, 2) && !spentShield.has(x));
          if (sh) { spentShield.add(sh); linked = true; }
        }
      }
      len[d] = linked ? len[p] + 1 : 1;
      best = Math.max(best, len[d]);
      if (!reach && len[d] >= AXOLOTL_STREAK) reach = d;
    });
    // Сегодняшний день ещё не закончился, поэтому пропущенное «вчера» пока считается отдыхом.
    const last = [today, shiftDay(today, -1), shiftDay(today, -2)].find((d) => len[d]);
    return { current: last ? len[last] : 0, best, used, reach, shieldsUsed: spentShield.size };
  }
  const streaks = (dates, today, sources) => {
    const { current, best } = streakCalc(dates, today, sources);
    return { current, best };
  };

  // Подсказка котёнка: без вины и угроз, с ближайшей маленькой целью и напоминанием об отдыхе.
  const TIRED_MIN = 360;
  function coach(s, log, today, map = CATS, rerolls = {}) {
    const done = Object.entries(s.today);
    if (!log.length) return 'Мяу! Начни с малого: даже 10 минут уже шаг.';
    if (!done.length) {
      const last = log.map((e) => e.date).sort().pop();
      if (last <= shiftDay(today, -7)) {
        return `Тебя не было ${dayDiff(last, today)} дн. ${TEXTS.welcomeBack}`;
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
    if (near) return `До нового уровня «${map[near[0]].stat}» всего ${Math.ceil(near[1].left)} XP!`;
    const open = Object.entries(map)
      .map(([id, c]) => ({ label: c.label, left: questFor(id, today, map, rerolls) - (s.today[id]?.minutes || 0) }))
      .filter((q) => q.left > 0).sort((x, y) => x.left - y.left)[0];
    if (!open) return 'Все квесты дня закрыты. Ты молодец, теперь можно отдохнуть!';
    return `Отличный шаг! Если захочешь ещё: квест «${open.label}», осталось ${open.left} мин.`;
  }

  const CHEST_FROM = V3_FROM;
  const CHEST_ITEMS = ['Ржавая шестерёнка', 'Блестящий камушек', 'Старый ключ', 'Перо феникса', 'Пузырёк чернил', 'Карта сокровищ', 'Лунная монетка', 'Кристалл фокуса'];
  // Сундук дня: награда зависит только от даты. Монеты фиксированы, бонусы питомца/перка/буста не действуют.
  function chestFor(date) {
    const h = fnv1a32('chest|' + date);
    return h % 4 !== 0 ? { date, coins: 5 + (h >>> 8) % 11, item: null } : { date, coins: 0, item: CHEST_ITEMS[(h >>> 8) % 8] };
  }

  // Синергия — только визуал: ничего не даёт в XP и монетах, summary о ней не знает.
  const SYNERGIES = [
    { id: 'coder', pet: 'kitten', item: 'visor', name: 'Ночной хакер' },
    { id: 'scholar', pet: 'cyberowl', item: 'aura-bolt', name: 'Озарение' },
    { id: 'athlete', pet: 'firefox', item: 'wings', name: 'Феникс' },
    { id: 'universal', pet: 'axolotl', item: 'cape', name: 'Звёздный странник' },
  ];
  function synergy(look, petId, equipped) {
    const s = SYNERGIES.find((x) => x.id === look?.cls && x.pet === petId);
    const item = s && SHOP.find((i) => i.id === s.item);
    const cls = s && LOOK.cls.find((c) => c.id === s.id);
    if (!item || !cls || equipped?.[item.slot] !== item.id) return null;
    return { id: s.id, name: s.name, color: cls.color };
  }

  const skyPhase = (hour) => !Number.isInteger(hour) || hour < 0 || hour > 23 ? 'day'
    : hour >= 5 && hour <= 7 ? 'dawn' : hour <= 16 && hour >= 8 ? 'day' : hour >= 17 && hour <= 20 ? 'dusk' : 'night';

  // extra = { perks: [{ id, date }], owned: [id], ownedAt: { id: date } } — всё необязательно.
  function summary(log, today, extra = {}) {
    const perks = (extra.perks || []).filter((p) => PERK_BY[p.id]);
    const owned = extra.owned || [], ownedAt = extra.ownedAt || {};
    const map = extra.cats ?? CATS;
    const days = byDay(log, map);
    const xp = Object.fromEntries(Object.keys(map).map((id) => [id, 0]));
    const dayTotals = {}, weekDmg = {};
    const petXp = Object.fromEntries(PETS.map((p) => [p.id, 0]));
    let doneCount = 0, fullDays = 0, questCoins = 0, comboCoins = 0, bossDayCoins = 0;
    let critTotal = 0, critCoins = 0, critToday = 0, comboToday = 0, comboCoinsToday = 0, dailyDmg = 0;

    const rerolls = extra.rerolls || {}, shieldList = extra.shields || [];
    let boostCoins = 0;
    const chests = [], chestOpened = extra.chestOpened;
    const raidList = extra.raids || [], raidBy = Object.fromEntries(raidList.map((r) => [r.id, r])), raidDay = {};
    const byDate = {};
    log.forEach((e) => { if (map[e.category]) (byDate[e.date] ||= []).push(e); });
    for (const [date, list] of Object.entries(byDate)) {
      const active = perks.filter((p) => p.date <= date).map((p) => PERK_BY[p.id].bonus);
      const st = {};
      let n = 0, combo = 0, crits = 0, dmg = 0, total = 0, q = 0;
      const theme = bossTheme(date);
      // накануне активный день: записей минимум на DONE_MIN минут
      const rhythm = theme?.cond === 'rhythm' && (byDate[shiftDay(date, -1)] || []).reduce((a, e) => a + e.minutes, 0) >= DONE_MIN;
      let customUsed = 0, customDone = 0, customQuests = 0, lateN = 0, boostCombo = 0;
      for (const e of list) {
        const cat = map[e.category], custom = !!cat.custom, v3 = rules3(e, map);
        const c = (st[e.category] ||= { minutes: 0, counted: 0, done: 0, quest: false, notes: new Set() });
        // третья и дальше запись «за вчера»: минуты идут, бонуса задачи, комбо и крита нет
        const over = v3 && e.late === true && e.minutes >= DONE_MIN && ++lateN > LATE_MAX;
        const pet = PET_BY[e.pet]?.bonus || {};
        const sumB = (k) => (pet[k] || 0) + active.reduce((a, b) => a + (b[k] || 0), 0);
        let room = limitFor(e.category, date, map) - c.counted;
        if (custom) room = Math.min(room, CUSTOM_DAY_LIMIT - customUsed);
        const counted = Math.max(0, Math.min(e.minutes, room));
        c.counted += counted;
        if (counted && raidBy[e.raid]) { const rd = (raidDay[e.raid] ||= {}); rd[date] = (rd[date] || 0) + counted; }
        if (custom) customUsed += counted;
        let base = counted * cat.rate;
        if (!over && e.done && e.minutes >= DONE_MIN) {
          const key = noteKey(e.note ?? ''), fresh = !v3 || !c.notes.has(key);
          c.notes.add(key);
          if (fresh && (!custom || customDone < CUSTOM_DONE_LIMIT)) {
            if (c.done < DONE_LIMIT) base += DONE_XP;
            c.done++;
            if (custom) customDone++;
          }
        }
        const x = base * (1 + (pet.xp?.[e.category] || 0) + (custom ? pet.xpCustom || 0 : 0) + sumB('xpAll'));
        xp[e.category] += x; total += x;
        if (PET_BY[e.pet] && petProfile(e.pet, e.category, map)) petXp[e.pet] += x;
        dmg += x * (1 + sumB('bossDamage') + (theme && (theme.cat === e.category || rhythm) ? THEME_BONUS : 0));
        c.minutes += e.minutes;
        const boosted = e.boost === true && e.late !== true;   // решает флаг записи, время не используется
        if (!c.quest && c.minutes >= questFor(e.category, date, map, rerolls)) { // монеты берутся по записи, закрывшей квест
          c.quest = true;
          if (!custom) q++;
          if (!custom || customQuests++ < CUSTOM_QUEST_MAX) {
            const qc = Math.round(QUEST_COINS * (1 + sumB('questCoins')));
            questCoins += qc;
            if (boosted) boostCoins += qc;
          }
        }
        if (e.minutes >= DONE_MIN && !over) {
          n++;
          const step = Math.min(n - 1, COMBO_MAX_STEP) * COMBO_STEP;
          if (boosted) boostCombo += Math.min(step, Math.max(0, COMBO_DAY_MAX - combo));
          combo += step;
          const roll = fnv1a32(v3 ? `${date}|${n}` : `${e.date}|${e.category}|${e.minutes}|${e.note ?? ''}|${n}`) / 2 ** 32;
          if (crits < CRIT_DAY_MAX && roll < CRIT_BASE + sumB('crit')) { crits++; if (boosted) boostCoins += CRIT_COINS; }
        }
      }
      combo = Math.min(combo, COMBO_DAY_MAX);
      comboCoins += combo; boostCoins += boostCombo; critTotal += crits; critCoins += crits * CRIT_COINS;
      if (dmg >= DAILY_BOSS_HP) bossDayCoins += DAILY_BOSS_COINS;
      if (q === Object.keys(CATS).length) {
        fullDays++;
        if (date >= CHEST_FROM) chests.push(chestFor(date));
      }
      for (const c of Object.values(st)) doneCount += c.done;
      dayTotals[date] = total;
      const w = weekStart(date);
      weekDmg[w] = (weekDmg[w] || 0) + dmg;
      if (date === today) { comboToday = n; comboCoinsToday = combo; critToday = crits; dailyDmg = dmg; }
    }
    const stats = Object.fromEntries(Object.entries(xp).map(([id, v]) => [id, { xp: v, ...levelInfo(v) }]));
    // новая своя категория не даёт уровней бесплатно: считается только рост сверх первого
    const levels = Object.entries(stats).reduce((s, [id, v]) => s + (map[id].custom ? v.level - 1 : v.level), 0);

    // Аксолотль открывается серией 14 (без заморозок) и тогда бесплатен; его заморозки действуют после этой даты.
    const plain = streakCalc(Object.keys(days), today);
    const sources = shieldList.filter(validDate).map((date) => ({ once: true, date }));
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

    chests.sort((a, b) => a.date < b.date ? -1 : 1);
    const chestCoins = chests.reduce((a, c) => a + (c.date < today || (c.date === today && chestOpened?.date === today) ? c.coins : 0), 0);
    const todayChest = chests.find((c) => c.date === today);
    const chestToday = todayChest ? { ready: true, opened: chestOpened?.date === today, ...todayChest } : null;
    const coinsEarned = chestCoins + questCoins + comboCoins + boostCoins + critCoins + bossDayCoins + bosses * BOSS_COINS
      + awards.filter((a) => a.got).length * AWARD_COINS;
    const total = Math.max(0, Math.floor((levels - 3) / PERK_EVERY));
    const weekToday = weekDmg[weekStart(today)] || 0;

    const raids = {};
    for (const r of raidList) {
      let sum = 0, trophy = null;
      for (const date of Object.keys(raidDay[r.id] || {}).sort()) {
        sum += Math.floor(Math.floor(raidDay[r.id][date] / BLOCK_MIN) * BLOCK_MIN * (4 - armorAt(r, date)) / 4);
        if (!trophy && sum >= r.targetMinutes) trophy = { name: RAID_TROPHIES[fnv1a32(r.id + date) % RAID_TROPHIES.length], date };
      }
      const damage = Math.min(r.targetMinutes, sum);
      raids[r.id] = { hp: r.targetMinutes, damage, armor: armorAt(r, today), phase: bossPhase(damage, r.targetMinutes), trophy, active: !r.archived && !trophy };
    }
    const firstActive = raidList.find((r) => raids[r.id].active);
    return {
      raids, raid: firstActive ? raids[firstActive.id] : null,
      stats, levels, title: title(levels), bossTheme: bossTheme(today), totalXp, streak, awards, coinsEarned, dayTotals,
      today: days[today] || {},
      combo: { today: comboToday, coinsToday: comboCoinsToday },
      crits: { total: critTotal, today: critToday, coins: critCoins },
      comboCoins,
      dailyBoss: { hp: DAILY_BOSS_HP, damage: Math.min(dailyDmg, DAILY_BOSS_HP), defeated: dailyDmg >= DAILY_BOSS_HP },
      boss: { hp: BOSS_HP, damage: Math.min(weekToday, BOSS_HP), defeated: weekToday >= BOSS_HP, phase: bossPhase(weekToday, BOSS_HP) },
      perkPoints: { total, used: perks.length, free: Math.max(0, total - perks.length) },
      freezesUsed: sc.used, boostCoins, chests, chestCoins, chestToday,
      shields: { bought: shieldList.filter(validDate).length, used: sc.shieldsUsed || 0 },
      slotToday: { bought: 0, used: 0 }, // слот убран; поле оставлено для старых читателей
      petsUnlocked, petXp,
    };
  }

  const coins = (s, owned, expeditions = [], extraSpent = 0) =>
    Math.max(0, s.coinsEarned - [...SHOP, ...PETS].filter((i) => owned.includes(i.id)).reduce((a, i) => a + i.price, 0)
      - expeditions.reduce((a, x) => a + ((x && x.cost) || EXPEDITION_COST), 0) - extraSpent);

  // Проверка новой записи. Возвращает запись или бросает Error с понятным текстом.
  function makeEntry({ category, minutes, note = '', done = false, date, pet, late, raid, boost }, map = CATS) {
    const cat = normalize(category);
    if (!map[cat]) throw new Error('Неизвестная категория');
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
    if (late === true) entry.late = true;
    if (typeof raid === 'string' && RAID_ID.test(raid)) entry.raid = raid;
    if (boost === true) entry.boost = true;
    return entry;
  }

  const validDate = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && shiftDay(d, 0) === d;
  const emptyState = () => ({
    log: [], tasks: [], owned: [], equipped: {}, name: 'Герой', timer: null, look: defaultLook(),
    pet: 'kitten', ownedAt: {}, perks: [], settings: { sound: true, vibrate: true, theme: 'dark' },
    lastBackup: null, onboarded: false, expeditions: [], customCategories: [], customSeq: 0,
    petWokeOn: null, raids: [], raidSeq: 0, rewards: [], rewardSeq: 0, chestOpened: null, redeemed: [], rerolls: {}, shields: [], boosts: [], bonusSlots: {}, uiPrefs: { highContrast: false, calmMotion: false },
  });
  const BACKUP_EVERY = 14;   // дней между напоминаниями о резервной копии

  // Пора ли напомнить о резервной копии: есть что терять и копии нет или она старше двух недель.
  function backupDue(state, today) {
    if (state.log.length < 3) return false;
    return !state.lastBackup || shiftDay(state.lastBackup, BACKUP_EVERY) <= today;
  }

  // Что ещё можно получить сегодня: остатки лимитов, бонусов задач, критов и комбо.
  // extra = { rerolls, boosts } как в summary; shields берутся из s (результат summary).
  function dayStatus(s, today, log, map = CATS, extra = {}) {
    const cats = Object.fromEntries(Object.entries(map).map(([id, c]) => {
      const t = s.today[id] || { minutes: 0, done: 0 };
      const questLeft = Math.max(0, questFor(id, today, map, extra.rerolls) - t.minutes);
      return [id, { minutesLeft: Math.max(0, limitFor(id, today, map) - t.minutes), doneLeft: Math.max(0, DONE_LIMIT - t.done),
        questLeft, rerollable: questLeft > 0 && (extra.rerolls?.[today]?.[id] || 0) < REROLL_MAX }];
    }));
    // общий пул бонусов задач своих категорий (s.today[id].done уже без дублей и сверх пула)
    const customDoneUsed = Object.entries(map).reduce((a, [id, c]) => a + (c.custom ? s.today[id]?.done || 0 : 0), 0);
    for (const [id, c] of Object.entries(map)) {
      if (c.custom) cats[id].doneLeft = Math.min(cats[id].doneLeft, Math.max(0, CUSTOM_DONE_LIMIT - customDoneUsed));
    }
    const customUsed = Object.entries(map).reduce((a, [id, c]) => a + (c.custom ? Math.min(s.today[id]?.minutes || 0, c.limit) : 0), 0);
    // «за вчера» записывают именно во вчерашний день, поэтому остаток считаем по нему
    const lateDay = shiftDay(today, -1);
    const lateUsed = log.filter((e) => e.date === lateDay && e.late === true && e.minutes >= DONE_MIN).length;
    const n = log.filter((e) => e.date === today && e.minutes >= DONE_MIN).length;
    const nextCombo = s.combo.coinsToday >= COMBO_DAY_MAX ? 0
      : Math.min(Math.min(n, COMBO_MAX_STEP) * COMBO_STEP, COMBO_DAY_MAX - s.combo.coinsToday);
    return {
      cats, critsLeft: Math.max(0, CRIT_DAY_MAX - s.crits.today), nextCombo, comboLeft: Math.max(0, COMBO_DAY_MAX - s.combo.coinsToday),
      lateLeft: Math.max(0, LATE_MAX - lateUsed), customMinutesLeft: Math.max(0, CUSTOM_DAY_LIMIT - customUsed),
      slotBuyable: false, // расходник убран; ключ оставлен, чтобы не ломать чтение в app.js
      shieldBuyable: !s.shields || s.shields.bought - s.shields.used === 0,
      boostBuyable: !(extra.boosts || []).some((b) => b.date === today),
    };
  }

  // Граница доверия: файл резервной копии или localStorage может быть любым.
  function parseState(raw) {
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.log)) throw new Error('В файле нет списка записей log');
    const state = emptyState();
    // сначала свои категории: от них зависит, какие записи, задачи и таймер считаются известными
    const custom = [];
    for (const c of Array.isArray(data.customCategories) ? data.customCategories : []) {
      if (custom.length >= CUSTOM_MAX) break;
      if (!c || typeof c.id !== 'string' || !CUSTOM_ID.test(c.id) || custom.some((x) => x.id === c.id)) continue;
      const name = typeof c.name === 'string' ? c.name.trim().slice(0, 24) : '';
      if (!name) continue;
      const num = (v, lo, hi, def) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : def));
      custom.push({
        id: c.id, name, weight: Math.round(num(c.weight, 0.5, 1.5, 1) * 10) / 10,
        dailyLimit: Math.round(num(c.dailyLimit, 30, 240, 60)), questMinutes: Math.round(num(c.questMinutes, 10, 60, 30)),
        colorKey: Object.hasOwn(CUSTOM_COLORS, c.colorKey) ? c.colorKey : 'ruby',
        icon: CUSTOM_ICONS.includes(c.icon) ? c.icon : CUSTOM_ICONS[0], ...(c.archived === true ? { archived: true } : {}),
      });
    }
    // запись со своей категорией, которой нет в списке, не теряем: берём заглушку (запись важнее лимита 6)
    for (const e of data.log) {
      const id = e && typeof e.category === 'string' ? normalize(e.category) : '';
      if (CUSTOM_ID.test(id) && !custom.some((x) => x.id === id)) {
        custom.push({ id, name: 'Без названия', weight: 0.5, dailyLimit: 30, questMinutes: 30, colorKey: 'ruby', icon: CUSTOM_ICONS[0], archived: true });
      }
    }
    state.customCategories = custom;
    const seq = Number.isInteger(data.customSeq) && data.customSeq >= 0 ? Math.min(data.customSeq, 1e6) : 0;
    state.customSeq = Math.max(seq, 0, ...custom.map((c) => +c.id.slice(1)));
    const map = catalog(custom);
    state.log = data.log.map((e) => {
      // Старые записи Python-версии могли быть с «done» без заметки: сохраняем их без бонуса.
      const done = !!e.done && Number(e.minutes) >= DONE_MIN && !!String(e.note || '').trim();
      return makeEntry({ ...e, done }, map);
    });
    if (Array.isArray(data.tasks)) {
      state.tasks = data.tasks
        .filter((t) => t && map[t.category] && typeof t.text === 'string')
        .map((t) => ({ id: t.id, category: t.category, text: t.text.slice(0, 200), when: typeof t.when === 'string' ? t.when.slice(0, 100) : '' }));
      const seen = new Set();   // id обязан быть уникальной непустой строкой, иначе 't'+индекс
      state.tasks.forEach((t, i) => {
        let id = (typeof t.id === 'string' || typeof t.id === 'number') && String(t.id) ? String(t.id) : `t${i}`;
        for (let k = i; seen.has(id); k++) id = `t${k}`;
        seen.add(t.id = id);
      });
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
        const petId = x && (x.petId ?? x.pet);
        if (x && validDate(x.date) && PET_BY[petId] && !dates.has(x.date)) {
          dates.add(x.date);
          state.expeditions.push({ id: `x-${x.date}`, date: x.date, petId, cost: EXPEDITION_COST, location: LOC_BY[x.location] ? x.location : 'forest', note: typeof x.note === 'string' ? x.note.slice(0, 120) : '' });
        }
      }
    }
    if (Array.isArray(data.raids)) {
      for (const r of data.raids) {
        if (state.raids.length >= RAID_MAX) break;
        if (!r || typeof r.id !== 'string' || !RAID_ID.test(r.id) || state.raids.some((x) => x.id === r.id)) continue;
        const name = typeof r.name === 'string' ? r.name.trim().slice(0, 40) : '';
        if (!name) continue;
        const tm = Number.isFinite(r.targetMinutes) ? r.targetMinutes : 600;
        const subtasks = [];
        for (const t of Array.isArray(r.subtasks) ? r.subtasks : []) {
          if (subtasks.length >= RAID_SUBTASKS) break;
          const text = t && typeof t.text === 'string' ? t.text.trim().slice(0, 60) : '';
          if (!text || typeof t.id !== 'string' || !RAID_SUB_ID.test(t.id) || subtasks.some((x) => x.id === t.id)) continue;
          subtasks.push({ id: t.id, text, doneOn: validDate(t.doneOn) ? t.doneOn : null });
        }
        state.raids.push({
          id: r.id, name, subtasks,
          targetMinutes: Math.min(RAID_MAX_MIN, Math.max(RAID_MIN, Math.round(tm / RAID_STEP) * RAID_STEP)),
          armor: Math.min(RAID_ARMOR_MAX, Math.max(0, Math.round(Number.isFinite(r.armor) ? r.armor : 0))),
          ...(r.archived === true ? { archived: true } : {}),
        });
      }
    }
    const rs = Number.isInteger(data.raidSeq) && data.raidSeq >= 0 ? Math.min(data.raidSeq, 1e6) : 0;
    state.raidSeq = Math.max(rs, 0, ...state.raids.map((r) => +r.id.slice(1)), ...state.log.map((e) => (e.raid ? +e.raid.slice(1) : 0)));
    const money = (r) => {   // название и цена награды: общая проверка для rewards и redeemed
      const name = r && typeof r.name === 'string' ? r.name.trim().slice(0, 40) : '';
      return name && Number.isFinite(r.cost) ? { name, cost: Math.min(500, Math.max(10, Math.round(r.cost / 10) * 10)) } : null;
    };
    for (const r of Array.isArray(data.rewards) ? data.rewards : []) {
      if (state.rewards.length >= REWARD_MAX) break;
      const m = money(r);
      if (m && typeof r.id === 'string' && REWARD_ID.test(r.id) && !state.rewards.some((x) => x.id === r.id)) state.rewards.push({ id: r.id, ...m });
    }
    const wq = Number.isInteger(data.rewardSeq) && data.rewardSeq >= 0 ? Math.min(data.rewardSeq, 1e6) : 0;
    state.rewardSeq = Math.max(wq, 0, ...state.rewards.map((r) => +r.id.slice(1)));
    for (const r of Array.isArray(data.redeemed) ? data.redeemed : []) {
      if (state.redeemed.length >= 5000) break;
      const m = money(r);
      if (m && validDate(r.date) && typeof r.rewardId === 'string' && REWARD_ID.test(r.rewardId)) state.redeemed.push({ rewardId: r.rewardId, ...m, date: r.date });
    }
    if (data.rerolls && typeof data.rerolls === 'object') {
      for (const [d, cats] of Object.entries(data.rerolls)) {
        if (!validDate(d) || !cats || typeof cats !== 'object') continue;
        for (const [c, k] of Object.entries(cats)) {
          if (Object.hasOwn(map, c) && Number.isInteger(k) && k >= 1 && k <= REROLL_MAX) (state.rerolls[d] ||= {})[c] = k;
        }
      }
    }
    if (Array.isArray(data.shields)) state.shields = [...new Set(data.shields.filter(validDate))].sort().slice(0, 200);
    for (const b of Array.isArray(data.boosts) ? data.boosts.slice(0, 200) : []) {
      if (b && validDate(b.date) && Number.isFinite(b.until) && Math.abs(b.until) <= 1e13 && !state.boosts.some((x) => x.date === b.date)) state.boosts.push({ date: b.date, until: b.until });
    }
    if (data.bonusSlots && typeof data.bonusSlots === 'object') {
      for (const [d, v] of Object.entries(data.bonusSlots)) if (validDate(d) && v === 1) state.bonusSlots[d] = 1;
    }
    for (const e of state.log) if (e.boost && (e.late || !state.boosts.some((b) => b.date === e.date))) delete e.boost;
    if (validDate(data.petWokeOn)) state.petWokeOn = data.petWokeOn;
    const set = data.settings || {};
    for (const key of ['sound', 'vibrate']) if (typeof set[key] === 'boolean') state.settings[key] = set[key];
    if (set.theme === 'dark' || set.theme === 'light') state.settings.theme = set.theme;
    const up = data.uiPrefs || {};
    for (const key of ['highContrast', 'calmMotion']) if (typeof up[key] === 'boolean') state.uiPrefs[key] = up[key];
    const t = data.timer;
    if (t && map[t.category] && Number.isFinite(t.start)) state.timer = { category: t.category, start: t.start, ...(typeof t.raid === 'string' && RAID_ID.test(t.raid) ? { raid: t.raid } : {}) };
    state.chestOpened = validDate(data.chestOpened?.date) ? { date: data.chestOpened.date } : null;
    if (validDate(data.lastBackup)) state.lastBackup = data.lastBackup;
    // Старые игроки с записями быстрый старт уже прошли по сути.
    state.onboarded = typeof data.onboarded === 'boolean' ? data.onboarded : state.log.length > 0;
    return state;
  }

  const api = {
    CATS, SHOP, PETS, PERKS, LOOK, DONE_XP, DONE_LIMIT, DONE_MIN, MAX_MIN, QUEST_COINS, BOSS_COINS, BOSS_HP, AWARD_COINS,
    CRIT_BASE, CRIT_COINS, CRIT_DAY_MAX, COMBO_STEP, COMBO_MAX_STEP, COMBO_DAY_MAX, DAILY_BOSS_HP, DAILY_BOSS_COINS, PERK_EVERY,
    fnv1a32, validDate, catalog, questFor, bossPhase, bossCaption, nextCustomId, TEXTS, CUSTOM_COLORS, CUSTOM_ICONS,
    CUSTOM_MAX, CUSTOM_DAY_LIMIT, CUSTOM_DONE_LIMIT, CUSTOM_QUEST_MAX, LATE_MAX, V3_FROM, THEME_EPOCH, EXPEDITION_COST, limitFor, noteKey, bossTheme, chapter, expeditionFind,
    PET_STAGES, WAKE_MIN, EXPEDITION_LOCATIONS, petStage, petAwake, expeditionTale, petProfile,
    dayKey, shiftDay, weekStart, level, levelInfo, title, byDay, dayXp, streaks, summary, coins, coach,
    RAID_MIN, RAID_MAX_MIN, RAID_STEP, RAID_ARMOR_MAX, RAID_SUBTASKS, RAID_MAX, BLOCK_MIN, RAID_TROPHIES, focusBlocks, nextRaidId,
    makeEntry, emptyState, parseState, backupDue, dayStatus, BACKUP_EVERY,
    skyPhase, chestFor, synergy, CHEST_FROM, CHEST_ITEMS, SYNERGIES,
    PRICES, REWARD_MAX, REROLL_MAX, spent, nextRewardId,
  };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Game = api;
})(this);
