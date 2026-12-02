(function () {
  'use strict';
  const G = window.Game;
  const KEY = 'lifehero-v1';   // ключ не меняем: так старые сохранения подхватываются сами
  const $ = (id) => document.getElementById(id);
  const COLOR_NAMES = { ruby: 'рубин', amber: 'янтарь', mint: 'мята', sky: 'небо', violet: 'фиолет', rose: 'роза' };
  const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('calm');

  // Всё хранение идёт через load и save: сюда позже подключается сервер.
  let storageBroken = false;
  function load() {
    let raw = null;
    try {
      raw = localStorage.getItem(KEY);
      return raw ? G.parseState(raw) : G.emptyState();
    } catch (err) {
      // Не затираем нечитаемые данные: откладываем копию и не сохраняем поверх, если не вышло.
      storageBroken = true;   // первый save() не должен затереть нечитаемые данные
      try { if (raw) localStorage.setItem(`${KEY}-broken`, raw); } catch { /* копия не записалась: всё равно не перезаписываем */ }
      setTimeout(() => toast('Сохранение не прочиталось: данные сохранены в копии, прогресс не будет перезаписан'), 0);
      return G.emptyState();
    }
  }
  function save() {
    if (storageBroken) return toast('Браузер не даёт сохранить прогресс');
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { toast('Не удалось сохранить: сделай резервную копию'); }
  }

  let state = load();
  let category = 'код';
  let pendingTask = null;
  let petMood = null, petMoodUntil = 0;   // временное состояние питомца после события
  const today = () => G.dayKey(new Date());
  const cats = () => G.catalog(state.customCategories);   // базовые и свои категории
  const extra = () => ({ perks: state.perks, owned: state.owned, ownedAt: state.ownedAt, cats: cats(), raids: state.raids,
    rerolls: state.rerolls, shields: state.shields, boosts: state.boosts, bonusSlots: state.bonusSlots, chestOpened: state.chestOpened });
  const summary = () => G.summary(state.log, today(), extra());
  const balanceOf = (s, exp = state.expeditions) => G.coins(s, state.owned, exp, G.spent(state));
  const boostActive = () => state.boosts.find((b) => b.date === today() && Date.now() < b.until);
  const petInfo = (id) => G.PETS.find((p) => p.id === id) || G.PETS[0];

  // Текст пользователя попадает в страницу только через textContent.
  function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
    return node;
  }
  // Иконка: innerHTML получает только константы из icons.js, неизвестное имя даёт ''.
  const ico = (name) => { const s = el('span'); s.innerHTML = Icons.svg(name); return s; };
  const button = (text, onclick, cls = '') => el('button', { type: 'button', textContent: text, onclick, className: cls });
  const pressed = (node, on) => { node.setAttribute('aria-pressed', on); return node; };
  const bar = (value, max, label) => el('progress', { value: Math.min(value, max), max, ariaLabel: label });
  const empty = (text) => el('li', { className: 'muted', textContent: text });
  const fmt = (n) => String(Math.round(n * 10) / 10);

  let toastTimer;
  function toast(text) {
    const t = $('toast');
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 5000);
  }

  // Звук и вибрация уважают настройки игрока.
  function applySettings() {
    document.documentElement.dataset.theme = state.settings.theme;
    document.body.classList.toggle('calm', !!state.uiPrefs.calmMotion);
    document.body.classList.toggle('hc', !!state.uiPrefs.highContrast);
    document.querySelector('meta[name="theme-color"]').content = state.settings.theme === 'light' ? '#f4f5fa' : '#12131a';
    window.Sound?.configure({ sound: state.settings.sound, vibrate: state.settings.vibrate });
  }
  const sfx = (name, pattern, step) => { window.Sound?.play(name, step); if (pattern) window.Sound?.vibrate(pattern); };

  // Всплывающие цифры над героем.
  function floatNum(text, kind, delay = 0) {
    if (reduceMotion()) return;
    setTimeout(() => {
      const n = el('span', { className: `float-num float-${kind}`, textContent: text });
      n.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 80)}px`);
      $('floats').append(n);
      setTimeout(() => n.remove(), 1300);
    }, delay);
  }

  let moodTimer = 0;
  function setMood(mood, ms) { petMood = mood; petMoodUntil = Date.now() + ms; clearTimeout(moodTimer); moodTimer = setTimeout(render, ms + 50); }

  function addEntry(input) {
    const map = cats();
    const entry = G.makeEntry({ ...input, pet: state.pet, boost: !!boostActive() && input.date === today() && !input.late }, map);
    const dup = entry.done && entry.date >= G.V3_FROM && state.log.some((x) => x.date === entry.date
      && x.category === entry.category && x.done && G.noteKey(x.note) === G.noteKey(entry.note));
    const before = summary();
    state.log.push(entry);
    const after = summary();
    save();

    const stat = map[entry.category].stat;
    const was = before.stats[entry.category], now = after.stats[entry.category];
    const xp = now.xp - was.xp, coins = after.coinsEarned - before.coinsEarned;
    const crit = after.crits.total > before.crits.total;
    const levelUp = now.level > was.level;
    const step = entry.date === today() ? Math.max(1, after.combo.today) : 1;
    const lines = [`+${fmt(xp)} XP → ${stat}`];
    const used = G.byDay(state.log, map)[entry.date][entry.category].minutes;
    const lim = G.limitFor(entry.category, entry.date, map);
    if (used > lim) lines.push(`Дневной лимит ${lim} мин: лишнее не даёт опыта`);
    if (dup) lines.push(G.TEXTS.repeatNote);
    if (crit) lines.push(`Критический успех! +${G.CRIT_COINS} монет`);
    if (entry.date === today() && after.combo.today >= 2) lines.push(`Комбо ×${after.combo.today}`);
    if (levelUp) lines.push(`${stat}: уровень ${now.level}`);
    if (after.title !== before.title) lines.push(`Новое звание: ${after.title}`);
    if (after.dailyBoss.defeated && !before.dailyBoss.defeated) lines.push(`Босс дня побеждён! +${G.DAILY_BOSS_COINS} монет`);
    if (after.boss.defeated && !before.boss.defeated) lines.push(`Босс недели побеждён! +${G.BOSS_COINS} монет`);
    for (const a of after.awards) if (a.got && !before.awards.find((x) => x.id === a.id).got) lines.push(`Награда «${a.name}»`);
    if (coins > 0) lines.push(`+${coins} монет`);
    toast(lines.join('\n'));

    floatNum(`+${fmt(xp)} XP`, 'xp');
    if (coins > 0) floatNum(`+${coins} монет`, crit ? 'crit' : 'coin', 250);
    if (levelUp) { sfx('levelup', [40, 60, 80]); setMood('cheer', 3500); }
    else if (crit) { sfx('crit', [30, 40, 30], step); setMood('happy', 2500); }
    else { sfx('done', 25, step); setMood('happy', 2500); }
    if (crit && !reduceMotion()) {
      $('hero-card').classList.remove('crit-shake');
      void $('hero-card').offsetWidth;
      $('hero-card').classList.add('crit-shake');
    }
    if (after.boss.defeated !== before.boss.defeated || after.dailyBoss.defeated !== before.dailyBoss.defeated) {
      sfx('boss'); $('boss-card').classList.remove('boss-hit'); void $('boss-card').offsetWidth; $('boss-card').classList.add('boss-hit');
    }
    if (levelUp) {
      $('hero-card').classList.remove('levelup');
      void $('hero-card').offsetWidth;
      $('hero-card').classList.add('levelup');
    }
    // Праздник после render(): иначе перерисовка аватара сотрёт прыжок.
    requestAnimationFrame(() => celebrate(levelUp ? 36 : crit ? 24 : 14, levelUp || crit ? '#ffd34d' : G.LOOK.cls.find((c) => c.id === state.look.cls).color));
  }

  // Частицы и прыжок героя. Чисто визуально: ни опыта, ни монет за них нет.
  function celebrate(count, color) {
    const hop = document.querySelector('#avatar .hop');
    if (hop) { hop.classList.remove('jump'); void hop.getBoundingClientRect(); hop.classList.add('jump'); }
    if (reduceMotion()) return;
    const box = $('sparks');
    for (let i = 0; i < count; i++) {
      const p = el('i', {});
      const angle = Math.random() * Math.PI * 2, dist = 50 + Math.random() * 90;
      p.style.setProperty('--x', `${Math.cos(angle) * dist}px`);
      p.style.setProperty('--y', `${Math.sin(angle) * dist - 40}px`);
      p.style.background = i % 3 ? color : '#fff';
      box.append(p);
      setTimeout(() => p.remove(), 1000);
    }
  }

  function petState(s) {
    if (petMood && Date.now() < petMoodUntil) return petMood;
    if (!G.petAwake(state.log, today(), state.petWokeOn)) return 'sleep';
    return s.streak.current >= 3 ? 'cheer' : 'idle';
  }
  const stageOf = (s, id) => G.petStage((s.petXp && s.petXp[id]) || 0);
  const sceneOpts = (s) => ({ equipped: state.equipped, shop: G.SHOP, look: state.look, classes: G.LOOK.cls, pet: state.pet, petState: petState(s), petStage: stageOf(s, state.pet).stage });

  function renderHero(s) {
    $('avatar').innerHTML = window.Avatar.render(s, sceneOpts(s)); // только константы, числа и проверенные значения
    const map = cats();
    const phrase = G.coach(s, state.log, today(), map, state.rerolls);
    if ($('say').textContent !== phrase) $('say').textContent = phrase;
    $('name').textContent = state.name;
    const ch = G.chapter(state.log, today());
    $('rank').textContent = `${s.title}${ch ? ` · Глава ${ch.num} «${ch.name}», неделя ${ch.week}/4` : ''} · сумма уровней ${s.levels} · ${fmt(s.totalXp)} XP`;
    $('streak').replaceChildren(ico('flame'), ' ' + s.streak.current);
    $('coins').replaceChildren(ico('coin'), ' ' + balanceOf(s));
    $('combo').hidden = s.combo.today < 2;
    $('combo').replaceChildren(ico('bolt'), ` Комбо ×${s.combo.today}`);
    $('stats').replaceChildren(...Object.entries(s.stats).filter(([id, v]) => !archived(id) || v.into > 0 || v.level > 1).map(([id, v]) => el('div', { className: 'stat' },
      el('div', {}, el('b', {}, ico(map[id].icon), ` ${map[id].stat} · ур. ${v.level}`),
        el('small', { textContent: `ещё ${fmt(v.left)} XP` })),
      bar(v.into, v.need, `${map[id].stat}: прогресс уровня`))));
    const p = petInfo(state.pet);
    const buffs = [[p.icon, `${p.name}: ${p.text}`]];
    for (const chosen of state.perks) {
      const perk = G.PERKS.find((x) => x.id === chosen.id);
      if (perk) buffs.push([perk.icon, `${perk.name}: ${perk.text}`]);
    }
    if (s.combo.today >= 2) buffs.push(['bolt', `Комбо ×${s.combo.today}: +${s.combo.coinsToday} монет сегодня`]);
    if (s.freezesUsed) buffs.push(['ice', `Заморозки спасли серию: ${s.freezesUsed} раз`]);
    $('buffs').replaceChildren(...buffs.map(([icon, text]) => el('li', { className: 'buff' }, ico(icon), el('span', { textContent: text }))));
  }

  const archived = (id) => !!state.customCategories.find((c) => c.id === id)?.archived;
  const activeCats = () => Object.entries(cats()).filter(([id]) => !archived(id));
  const PHASES = { 1: 'Фаза 1 · Броня', 2: 'Фаза 2 · Ядро открыто', 3: 'Фаза 3 · Перегрев', down: 'Робот повержен' };

  function bossBlock(box, b, text) {
    box.replaceChildren(el('p', { textContent: text }), bar(b.hp - Math.min(b.damage, b.hp), b.hp, 'Здоровье босса'));
    box.lastChild.classList.add('boss');
  }

  function renderToday(s) {
    const map = cats();
    $('quests').replaceChildren(...activeCats().map(([id, c]) => {
      const m = s.today[id]?.minutes || 0, q = G.questFor(id, today(), map, state.rerolls);
      return el('li', { className: m >= q ? 'got' : '' },
        el('div', {}, el('b', {}, ico(m >= q ? 'check' : c.icon), ` ${c.label}: ${q} мин`),
          el('small', {}, `${Math.min(m, q)}/${q} · `, ico('coin'), ` ${G.QUEST_COINS}+`)),
        bar(m, q, `Квест «${c.label}»`));
    }));
    const d = s.dailyBoss, w = s.boss;
    bossBlock($('daily-boss'), d, d.defeated ? `Побеждён! +${G.DAILY_BOSS_COINS} монет` : `Осталось ${fmt(d.hp - d.damage)} из ${d.hp}. Каждый XP за сегодня — удар.`);
    bossBlock($('boss'), w, w.defeated ? `Побеждён! +${G.BOSS_COINS} монет` : `Осталось ${fmt(w.hp - w.damage)} из ${w.hp}. Каждый XP за эту неделю — удар.`);
    const th = s.bossTheme ?? null;
    $('robo-boss').hidden = !th;
    if (th) {
      $('robo-caption').textContent = G.bossCaption(th, map);
      $('robo-phase').textContent = PHASES[w.phase] || '';
      $('robo-boss').dataset.phase = w.phase;
    }
  }

  function renderTasks() {
    $('tasks').replaceChildren(...(state.tasks.length ? state.tasks.map((t) => el('li', { className: 'row' },
      el('span', {}, el('b', {}, ico((cats()[t.category] || G.CATS['код']).icon), ' ' + t.text),
        t.when ? el('small', { className: 'when' }, ico('timer'), ' ' + t.when) : null),
      el('span', { className: 'actions' },
        button('Выполнено', () => {
          pendingTask = t.id;
          selectCat(t.category);
          $('note').value = t.text;
          $('done').checked = true;
          show('today');
          $('minutes').focus();
          toast('Укажи, сколько минут заняла задача');
        }),
        button('✕', () => {
          if (!confirm(`Удалить задачу «${t.text}»?`)) return;
          state.tasks = state.tasks.filter((x) => x.id !== t.id);
          save(); render();
        }, 'ghost'))))
      : [empty('Задач пока нет. Добавь первую выше.')]));
  }

  function renderHistory(s) {
    const days = Array.from({ length: 14 }, (_, i) => G.shiftDay(today(), i - 13));
    const max = Math.max(100, ...days.map((d) => s.dayTotals[d] || 0));
    $('chart').replaceChildren(...days.map((d) => {
      const v = s.dayTotals[d] || 0;
      const column = el('i', {});
      column.style.height = `${(v / max) * 100}%`;
      return el('div', { title: `${d}: ${fmt(v)} XP` }, el('span', { textContent: v ? fmt(v) : '' }),
        el('div', {}, column), el('small', { textContent: d.slice(8) }));
    }));
    const recent = state.log.map((e, i) => [e, i]).sort((a, b) => b[0].date.localeCompare(a[0].date) || b[1] - a[1]).slice(0, 50);
    $('log').replaceChildren(...(recent.length ? recent.map(([e, i]) => el('li', { className: 'row' },
      el('span', {}, el('b', {}, ico((cats()[e.category] || G.CATS['код']).icon), ` ${e.minutes} мин`, ...(e.done ? [' ', ico('check')] : []), ...(e.late ? [' (вчера)'] : []), ...(e.pet ? [' ', ico(petInfo(e.pet).icon)] : [])),
        el('small', { textContent: ` ${e.date}${e.note ? ' · ' + e.note : ''}` })),
      button('✕', () => {
        if (!confirm('Удалить эту запись? Опыт и монеты пересчитаются.')) return;
        state.log.splice(i, 1);
        save(); render();
      }, 'ghost')))
      : [empty('Здесь появятся твои дела.')]));
  }

  function buy(id, price, s) {
    if (balanceOf(s) < price) return false;
    state.owned.push(id);
    state.ownedAt[id] = today();
    return true;
  }

  function renderShop(s) {
    const balance = balanceOf(s);
    $('shop').replaceChildren(...G.SHOP.map((item) => {
      const owned = state.owned.includes(item.id), on = state.equipped[item.slot] === item.id;
      const action = owned
        ? button(on ? 'Снять' : 'Надеть', () => {
          if (on) delete state.equipped[item.slot]; else state.equipped[item.slot] = item.id;
          save(); render();
        })
        : button('Купить · ', () => {
          if (!buy(item.id, item.price, s)) return;
          state.equipped[item.slot] = item.id;
          save(); render();
          toast(`Куплено: ${item.name}`);
          sfx('done', 20);
          celebrate(20, '#ffd34d');
        }, 'primary');
      if (!owned) action.append(ico('coin'), ` ${item.price}`);
      if (!owned && balance < item.price) action.disabled = true;
      return el('li', { className: 'row' }, el('span', { textContent: item.name }), action);
    }));
    // Экипировка в Студии: только купленное, надеть или снять одним нажатием.
    const mine = G.SHOP.filter((i) => state.owned.includes(i.id));
    $('gear').replaceChildren(...(mine.length ? mine.map((item) => {
      const on = state.equipped[item.slot] === item.id;
      return el('li', { className: 'row' }, el('span', { textContent: item.name }),
        pressed(button(on ? 'Надето' : 'Надеть', () => {
          if (on) delete state.equipped[item.slot]; else state.equipped[item.slot] = item.id;
          save(); render();
        }), on));
    }) : [empty('Пока ничего нет. Купи вещи в магазине ниже.')]));
  }

  // Студия героя: живой предпросмотр и все параметры облика.
  const PRESETS = [
    { name: 'Ночной кодер', look: { cls: 'coder', figure: 'slim', hairStyle: 'spiky', outfit: '#24262d', hair: '#1b1d26', skin: '#e2a77a' } },
    { name: 'Отличница', look: { cls: 'scholar', figure: 'standard', hairStyle: 'bun', outfit: '#3e7bfa', hair: '#b5502b', skin: '#f6cba5' } },
    { name: 'Атлет', look: { cls: 'athlete', figure: 'broad', hairStyle: 'short', outfit: '#e5484d', hair: '#4a2f22', skin: '#b97a4f' } },
    { name: 'Универсал', look: { cls: 'universal', figure: 'standard', hairStyle: 'long', outfit: '#30a46c', hair: '#ff5c8a', skin: '#f6cba5' } },
  ];

  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  function setLook(patch) {
    Object.assign(state.look, patch);
    save(); render();
    sfx('click', 10);
  }
  function optionRow(box, items, key, label = (x) => x[1], value = (x) => x[0]) {
    $(box).replaceChildren(...items.map((x) => {
      const node = button(label(x), () => setLook({ [key]: value(x) }));
      if (x.icon) node.prepend(ico(x.icon), ' ');
      return pressed(node, state.look[key] === value(x));
    }));
  }

  function renderStudio(s) {
    $('studio-avatar').innerHTML = window.Avatar.render(s, sceneOpts(s)); // те же проверенные значения, что и у героя
    $('presets').replaceChildren(...PRESETS.map((p) => button(p.name, () => setLook(p.look))));
    optionRow('classes', G.LOOK.cls, 'cls', (x) => x.name, (x) => x.id);
    optionRow('figures', G.LOOK.figure, 'figure');
    optionRow('hairstyles', G.LOOK.hairStyle, 'hairStyle');
    for (const key of ['outfit', 'hair', 'skin']) {
      $(`sw-${key}`).replaceChildren(...G.LOOK[key].map(([value, name]) => {
        const b = pressed(button('', () => setLook({ [key]: value }), 'swatch'), state.look[key] === value);
        b.style.background = value;
        b.setAttribute('aria-label', name);
        return b;
      }));
    }
  }

  function petSvg(id, mood, stage = 0) {
    return `<svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">${window.Pets ? window.Pets.render(id, mood, stage) : ''}</svg>`;
  }

  let expLoc = 'forest';   // выбранная локация вылазки (только интерфейс, не хранится)
  function renderExpeditions(balance) {
    const list = state.expeditions;
    const cost = G.EXPEDITION_COST;
    const sent = list.some((x) => x.date === today());
    const locs = G.EXPEDITION_LOCATIONS;
    const b = button(`Отправить на вылазку (${cost} монет)`, () => {
      if (sent || balanceOf(summary(), list) < cost) return;
      const x = { id: `x-${today()}`, date: today(), petId: state.pet, cost, note: '', location: expLoc };
      state.expeditions = [...list, x];
      save(); render();
      toast(`Питомец вернулся с вылазки: ${G.expeditionTale(x).souvenir}`);
    }, 'primary');
    b.disabled = sent || balance < cost;
    const group = el('div', { className: 'loc-group', role: 'radiogroup' }, ...locs.map((l) => {
      const r = button(l.name, () => { expLoc = l.id; renderExpeditions(balance); r2focus(l.id); });
      r.setAttribute('role', 'radio');
      r.setAttribute('aria-checked', expLoc === l.id);
      r.dataset.loc = l.id;
      return r;
    }));
    group.setAttribute('aria-label', 'Локация вылазки');
    const last = list[list.length - 1];
    const tale = last && G.expeditionTale(last);
    $('expeditions').replaceChildren(el('h3', { textContent: 'Вылазки' }),
      el('p', { className: 'muted', textContent: 'Одна в день. Монеты тратятся, опыт не растёт: вылазка — только забава.' }), group, b,
      tale ? el('div', { className: 'tale' }, el('h4', { textContent: `Последняя вылазка · ${tale.location.name}` }),
        ...tale.lines.map((t) => el('p', { textContent: t })), el('p', { textContent: `Сувенир: ${tale.souvenir}` })) : '',
      el('ul', { className: 'exp-list' }, ...list.slice(-5).reverse().map((x) => {
        const t = G.expeditionTale(x);
        return el('li', {}, ico(petInfo(x.petId).icon), ` ${x.date} · ${t.location.name} · ${t.souvenir}`);
      })));
  }
  const r2focus = (id) => $('expeditions').querySelector(`[data-loc="${id}"]`)?.focus();

  function renderPets(s) {
    const balance = balanceOf(s);
    $('pet-grid').replaceChildren(...G.PETS.map((p) => {
      const has = p.price === 0 || state.owned.includes(p.id) || s.petsUnlocked.includes(p.id);
      const active = state.pet === p.id;
      const art = el('div', {});
      const st = stageOf(s, p.id);
      art.innerHTML = petSvg(p.id, active ? petState(s) : 'idle', st.stage); // только константы
      const stageText = st.next === null ? `Стадия: ${st.name} · максимум`
        : `Стадия: ${st.name} · ${fmt(st.into)} / ${fmt(st.need)} XP`;
      const prog = bar(st.next === null ? 1 : st.into, st.next === null ? 1 : st.need, `${p.name}: прогресс стадии`);
      prog.setAttribute('aria-valuenow', st.next === null ? 1 : st.into);
      const ownHint = p.id === 'robot' && !Object.values(cats()).some((c) => c.custom);
      const how = p.unlockStreak ? ` ${p.price} или серия ${p.unlockStreak} дней` : ` ${p.price}`;
      const action = has
        ? button(active ? 'Активен' : 'Выбрать', () => {
          state.pet = p.id;
          save(); render();
          sfx(`pet:${p.id}`, 15);
          toast(`${p.name} теперь с тобой. Бонус: ${p.text}`);
        }, active ? '' : 'primary')
        : button('Открыть · ', () => {
          if (!buy(p.id, p.price, s)) return;
          state.pet = p.id;
          save(); render();
          sfx(`pet:${p.id}`, [20, 40, 20]);
          celebrate(24, '#ffd34d');
          toast(`${p.name} в твоей команде!`);
        }, 'primary');
      if (has && active) action.prepend(ico('check'), ' ');
      if (!has) action.append(ico('coin'), how);
      if (!has && balance < p.price) action.disabled = true;
      const card = el('div', { className: `pet-card${has ? '' : ' locked'}` }, art,
        el('b', {}, ico(p.icon), ' ' + p.name), el('small', { textContent: p.text }),
        el('small', { textContent: stageText }), prog, ownHint && el('small', { textContent: 'Растёт от своих категорий' }), action);
      card.setAttribute('aria-pressed', active);
      return card;
    }));

    renderExpeditions(balance);

    const pts = s.perkPoints;
    $('perk-info').textContent = `Очко перка — за каждые ${G.PERK_EVERY} уровня. Свободно: ${pts.free} из ${pts.total}. Перк действует с дня выбора, выбор навсегда.`;
    $('perk-grid').replaceChildren(...G.PERKS.map((perk) => {
      const taken = state.perks.some((x) => x.id === perk.id);
      const b = pressed(el('button', { type: 'button', className: 'perk' },
        el('b', {}, ico(perk.icon), ' ' + perk.name), el('small', { textContent: perk.text })), taken);
      b.disabled = !taken && pts.free < 1;
      b.onclick = () => {
        if (taken || pts.free < 1) return;
        if (!confirm(`Выбрать перк «${perk.name}»? Отменить выбор нельзя.`)) return;
        state.perks.push({ id: perk.id, date: today() });
        save(); render();
        sfx('levelup', 30);
        toast(`Перк «${perk.name}» открыт`);
      };
      return b;
    }));
  }

  function renderAwards(s) {
    $('awards').replaceChildren(...s.awards.map((a) => el('li', { className: `row ${a.got ? 'got' : 'locked'}` },
      el('span', {}, el('b', {}, ico(a.got ? a.icon : 'lock'), ' ' + a.name), el('small', { textContent: ` ${a.hint}` })),
      el('small', {}, ico('coin'), ' ' + G.AWARD_COINS))));
  }

  function renderSettings() {
    const row = (label, key, on, icon) => {
      const sw = el('button', { type: 'button', className: 'switch' });   // ползунок рисует CSS
      sw.setAttribute('aria-label', label);
      sw.setAttribute('role', 'switch');
      sw.setAttribute('aria-checked', on);
      sw.onclick = () => {
        state.settings[key] = key === 'theme' ? (on ? 'dark' : 'light') : !on;
        applySettings(); save(); render();
        sfx('click', 10);
      };
      return el('div', { className: 'settings-row' }, el('span', {}, ico(icon), ' ' + label), sw);
    };
    const uiRow = (label, key, icon) => {
      const sw = el('button', { type: 'button', className: 'switch' });
      sw.setAttribute('aria-label', label);
      sw.setAttribute('role', 'switch');
      sw.setAttribute('aria-checked', !!state.uiPrefs[key]);
      sw.onclick = () => { state.uiPrefs[key] = !state.uiPrefs[key]; applySettings(); save(); render(); sfx('click', 10); };
      return el('div', { className: 'settings-row' }, el('span', {}, ico(icon), ' ' + label), sw);
    };
    $('settings').replaceChildren(
      row('Звуки', 'sound', state.settings.sound, 'sound'),
      row('Вибрация на телефоне', 'vibrate', state.settings.vibrate, 'vibrate'),
      row('Светлая тема', 'theme', state.settings.theme === 'light', 'sun'),
      uiRow('Спокойное движение (без анимаций)', 'calmMotion', 'sprout'),
      uiRow('Высокий контраст', 'highContrast', 'star'));
  }

  // Резервная копия: дата последней и мягкое напоминание раз в две недели.
  function renderBackup() {
    $('backup-info').textContent = state.lastBackup
      ? `Последняя копия: ${state.lastBackup}.` : 'Резервной копии ещё не было.';
    let later = null;
    try { later = sessionStorage.getItem('lifehero-backup-later'); } catch { /* приватный режим */ }
    const due = G.backupDue(state, today()) && later !== today() && state.onboarded;
    $('backup-nag').hidden = !due;
    if (due) {
      $('backup-nag-text').textContent = state.lastBackup
        ? `Последняя копия была ${state.lastBackup}. Прогресс хранится только в этом браузере.`
        : `Копии ещё нет, а записей уже ${state.log.length}. Прогресс хранится только в этом браузере.`;
    }
  }

  // Статус дня: что ещё можно получить сегодня.
  function renderStatus(s) {
    const st = G.dayStatus(s, today(), state.log, cats(), extra());
    const items = activeCats().map(([id, c]) => {
      const x = st.cats[id];
      return [c.icon, c.label, x.minutesLeft ? `ещё ${x.minutesLeft} мин дадут опыт · бонус задачи ×${x.doneLeft}` : `лимит на сегодня набран · бонус задачи ×${x.doneLeft}`];
    });
    items.push(['bolt', 'Комбо', st.comboLeft
      ? (st.nextCombo ? `следующее дело от 15 мин: +${st.nextCombo} монет (осталось ${st.comboLeft})` : `начнётся со второго дела от 15 мин`)
      : 'максимум на сегодня набран']);
    items.push(['crit', 'Криты', st.critsLeft ? `доступно ещё ${st.critsLeft} · шанс у дела от 15 мин` : 'на сегодня все']);
    items.push(['timer', 'Записи за вчера', `осталось ${st.lateLeft}: третья и далее не дают бонуса задачи и комбо`]);
    if (state.customCategories.length) items.push(['target', 'Свои категории', `ещё ${st.customMinutesLeft} мин в общем пуле дня`]);
    items.push(['skull', 'Босс дня', s.dailyBoss.defeated ? 'побеждён' : `осталось ${fmt(s.dailyBoss.hp - s.dailyBoss.damage)} XP`]);
    $('day-status').replaceChildren(...items.map(([i, label, text]) => el('li', {}, el('b', {}, ico(i), ' ' + label), el('small', { textContent: text }))));
  }

  // Быстрый старт для нового игрока: герой, первая задача, таймер.
  let onboardStep = 0;
  function finishOnboarding(text) {
    state.onboarded = true;
    save(); render();
    if (text) toast(text);
  }
  function renderOnboarding() {
    const box = $('onboard');
    box.hidden = state.onboarded;
    if (state.onboarded) return;
    const steps = el('div', { className: 'steps' }, ...[0, 1, 2].map((i) => el('i', { className: i <= onboardStep ? 'on' : '' })));
    const skip = button('Пропустить', () => finishOnboarding(), 'ghost');
    if (onboardStep === 0) {
      const name = el('input', { maxLength: 24, value: state.name === 'Герой' ? '' : state.name, placeholder: 'Имя героя' });
      name.setAttribute('aria-label', 'Имя героя');
      const classes = el('div', { className: 'classes' }, ...G.LOOK.cls.map((c) => {
        const b = button(c.name, () => {
          state.look.cls = c.id;
          if (name.value.trim()) state.name = name.value.trim().slice(0, 24);
          save(); render();
        });
        b.prepend(ico(c.icon), ' ');
        return pressed(b, state.look.cls === c.id);
      }));
      box.replaceChildren(steps, el('h2', {}, ico('rocket'), ' Быстрый старт · шаг 1 из 3'),
        el('p', { className: 'muted', textContent: 'Как зовут героя и чем он занимается? Облик потом можно поменять в Студии.' }),
        name, classes,
        el('div', { className: 'row-buttons' }, button('Дальше', () => {
          if (name.value.trim()) state.name = name.value.trim().slice(0, 24);
          onboardStep = 1; save(); render();
        }, 'primary'), skip));
    } else if (onboardStep === 1) {
      const text = el('input', { maxLength: 200, placeholder: 'Например: 30 минут на курс по JavaScript' });
      text.setAttribute('aria-label', 'Первая задача');
      const cat = el('select', {}, ...activeCats().map(([id, c]) => el('option', { value: id, textContent: c.label })));
      cat.setAttribute('aria-label', 'Категория');
      box.replaceChildren(steps, el('h2', {}, ico('tasks'), ' Шаг 2 из 3 · первая задача'),
        el('p', { className: 'muted', textContent: 'Выбери одно маленькое дело на сегодня. Чем проще, тем легче начать.' }),
        cat, text,
        el('div', { className: 'row-buttons' }, button('Дальше', () => {
          if (text.value.trim()) {
            state.tasks.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, category: cat.value, text: text.value.trim(), when: 'Сегодня' });
          }
          selectCat(cat.value);
          onboardStep = 2; save(); render();
        }, 'primary'), skip));
    } else {
      box.replaceChildren(steps, el('h2', {}, ico('timer'), ' Шаг 3 из 3 · начни прямо сейчас'),
        el('p', { className: 'muted', textContent: `Запусти таймер и займись делом. Когда остановишь, минуты сами подставятся в форму, а ${petInfo(state.pet).name.toLowerCase()} проснётся.` }),
        el('div', { className: 'row-buttons' }, button(`Старт · ${cats()[category].label}`, () => {
          if (!state.timer) toggleTimer();
          finishOnboarding('Таймер идёт. Удачи!');
        }, 'primary'), button('Начну позже', () => finishOnboarding(), 'ghost')));
    }
  }

  // Личный рейд: урон считает logic.js из записей с entry.raid; здесь только показ и правка рейда.
  const activeRaids = (s) => state.raids.filter((r) => s.raids[r.id]?.active);
  function raidForm() {
    const name = el('input', { maxLength: 40, placeholder: 'Например: диплом или большой проект' });
    name.setAttribute('aria-label', 'Название рейда');
    const target = el('select', {}, ...Array.from({ length: (G.RAID_MAX_MIN - G.RAID_MIN) / G.RAID_STEP + 1 }, (_, i) => {
      const m = G.RAID_MIN + i * G.RAID_STEP;
      return el('option', { value: m, textContent: `${m} мин (${fmt(m / 60)} ч)`, selected: m === 600 });
    }));
    target.setAttribute('aria-label', 'Цель в минутах');
    const armor = el('select', {}, ...Array.from({ length: G.RAID_ARMOR_MAX + 1 }, (_, i) => el('option', { value: i, textContent: `Броня: ${i}` })));
    armor.setAttribute('aria-label', 'Броня рейда');
    const subs = Array.from({ length: G.RAID_SUBTASKS }, (_, i) => {
      const x = el('input', { maxLength: 60, placeholder: `Подзадача ${i + 1} (необязательно)` });
      x.setAttribute('aria-label', `Подзадача ${i + 1}`);
      return x;
    });
    const err = el('p', { className: 'error', role: 'alert' });
    const create = button('Начать рейд', () => {
      const title = name.value.trim().slice(0, 40);
      if (!title) { err.textContent = 'Дай рейду название'; return; }
      const id = G.nextRaidId(state.raids, state.raidSeq);
      if (!id) { err.textContent = 'Рейдов уже слишком много: удали ненужные'; return; }
      state.raids.push({
        id, name: title, targetMinutes: +target.value, armor: +armor.value,
        subtasks: subs.map((x) => x.value.trim().slice(0, 60)).filter(Boolean).map((text, i) => ({ id: `s${i + 1}`, text, doneOn: null })),
      });
      state.raidSeq = +id.slice(1);
      save(); render();
    }, 'primary');
    return [el('p', { className: 'muted', textContent: 'Большая цель на много часов. Каждый 5-минутный блок фокуса бьёт по рейду. Броня режет урон, а закрытые подзадачи её снимают.' }),
      el('label', {}, 'Название', name), el('label', {}, 'Цель', target), el('label', {}, 'Броня', armor), ...subs, err, create];
  }
  function raidView(r, info) {
    const used = state.log.some((e) => e.raid === r.id);
    const hp = Math.max(0, info.hp - info.damage);
    const prog = bar(info.damage, info.hp, `Урон рейду «${r.name}»`);
    prog.className = 'boss raid-hp';
    prog.setAttribute('aria-valuenow', info.damage);
    const armor = el('p', { className: 'raid-armor', ariaLabel: `Броня: ${info.armor} из ${r.armor}` },
      ...Array.from({ length: r.armor }, (_, i) => { const a = ico('lock'); a.className = i < info.armor ? 'on' : 'off'; return a; }),
      r.armor ? ` ${info.armor}/${r.armor}` : 'Без брони');
    const list = el('ul', { className: 'raid-subs' }, ...r.subtasks.map((t) => {
      const box = el('input', { type: 'checkbox', checked: !!t.doneOn });
      box.disabled = !!t.doneOn && t.doneOn !== today();   // снять можно только в день отметки
      box.onchange = () => {
        if (box.checked) t.doneOn = today();
        else if (t.doneOn === today()) t.doneOn = null;
        save(); render();
      };
      return el('li', {}, el('label', { className: 'check' }, box, el('span', { textContent: t.text })),
        t.doneOn ? el('small', { className: 'muted', textContent: `Закрыта ${t.doneOn}` }) : null);
    }));
    return [el('h3', { textContent: r.name }),
      el('p', { textContent: `Осталось ${hp} из ${info.hp} мин урона` }), prog, armor,
      ...(r.subtasks.length ? [list] : []),
      el('div', { className: 'row-buttons' },
        button('В архив', () => { r.archived = true; save(); render(); }, 'ghost'),
        used ? el('small', { className: 'muted', textContent: 'Удалить нельзя: к рейду уже есть записи. Его можно убрать в архив.' })
          : button('Удалить', () => { state.raids = state.raids.filter((x) => x !== r); save(); render(); }, 'ghost'))];
  }
  function renderRaid(s) {
    const act = activeRaids(s);
    const won = state.raids.filter((r) => s.raids[r.id]?.trophy);
    $('raid').replaceChildren(
      ...(act.length ? act.flatMap((r) => raidView(r, s.raids[r.id])) : raidForm()),
      ...(won.length ? [el('h3', { textContent: 'Трофеи' }), el('ul', {}, ...won.map((r) => {
        const t = s.raids[r.id].trophy;
        return el('li', {}, ico('star'), el('span', { textContent: ` ${t.name} · «${r.name}» · ${t.date}` }));
      }))] : []));
    // Выбор рейда в форме записи: только активные, пусто = без рейда.
    const pick = $('raid-pick'), prev = pick.value;
    pick.replaceChildren(el('option', { value: '', textContent: 'Без рейда' }),
      ...act.map((r) => el('option', { value: r.id, textContent: r.name })));
    pick.value = act.some((r) => r.id === prev) ? prev : '';
    $('raid-pick-label').hidden = !act.length;
  }

  // Награды за отдых и расходники: покупка пишет только факт и дату, баланс пересчитывается.
  function renderRewards(s) {
    const st = G.dayStatus(s, today(), state.log, cats(), extra());
    const bal = balanceOf(s), P = G.PRICES, d = today();
    const buyBtn = (label, price, ok, fn) => {
      const b = button(`${label} · ${price}`, () => { fn(); save(); render(); sfx('done', 15); }, 'primary');
      b.disabled = !ok || bal < price;
      return b;
    };
    const name = el('input', { maxLength: 40, placeholder: 'Например: серия сериала' });
    name.setAttribute('aria-label', 'Название награды');
    const cost = el('select', {}, ...Array.from({ length: 50 }, (_, i) => el('option', { value: (i + 1) * 10, textContent: `${(i + 1) * 10} монет`, selected: i === 4 })));
    cost.setAttribute('aria-label', 'Цена награды');
    const err = el('p', { className: 'error', role: 'alert' });
    const add = button('Добавить награду', () => {
      const title = name.value.trim().slice(0, 40);
      if (!title) { err.textContent = 'Дай награде название'; return; }
      const id = G.nextRewardId(state.rewards, state.rewardSeq);
      if (!id) { err.textContent = `Наград уже ${G.REWARD_MAX}: убери ненужные`; return; }
      state.rewards.push({ id, name: title, cost: +cost.value });
      state.rewardSeq = +id.slice(1);
      save(); render();
    });
    const list = state.rewards.length ? state.rewards.map((r) => el('li', { className: 'row' },
      el('span', { textContent: `${r.name} · ${r.cost} монет` }),
      el('span', { className: 'actions' },
        (() => { const b = button('Получить', () => {
          state.redeemed.push({ rewardId: r.id, name: r.name, cost: r.cost, date: d });
          save(); render(); toast(`Заслуженный отдых: ${r.name}`);
        }, 'primary'); b.disabled = balanceOf(s) < r.cost; return b; })(),
        button('Убрать', () => { state.rewards = state.rewards.filter((x) => x !== r); save(); render(); }, 'ghost'))))
      : [empty('Придумай, чем порадуешь себя за труд.')];
    const hist = state.redeemed.slice(-5).reverse().map((x) => el('li', { textContent: `${x.date} · Заслуженный отдых: ${x.name} · ${x.cost}` }));
    const rr = activeCats().filter(([id]) => st.cats[id]?.rerollable);
    $('rewards').replaceChildren(
      el('p', { className: 'muted', textContent: `Баланс: ${bal} монет. Опыт за покупки не даётся.` }),
      el('h3', { textContent: 'Мои награды' }), el('ul', {}, ...list),
      el('label', {}, 'Название', name), el('label', {}, 'Цена', cost), err, add,
      ...(hist.length ? [el('h3', { textContent: 'Недавний отдых' }), el('ul', {}, ...hist)] : []),
      el('h3', { textContent: 'Расходники' }),
      el('div', { className: 'row-buttons' },
        buyBtn('Щит серии', P.shield, st.shieldBuyable, () => state.shields.push(d)),
        buyBtn('Бустер ×2 на час', P.boost, st.boostBuyable, () => state.boosts.push({ date: d, until: Date.now() + 3600e3 }))),
      el('p', { className: 'muted', id: 'boost-left' }),
      el('h3', { textContent: 'Переброс квеста' }),
      el('div', { className: 'row-buttons' }, ...(rr.length ? rr.map(([id, c]) => buyBtn(c.label, P.reroll, true, () => {
        state.rerolls[d] = state.rerolls[d] || {};
        state.rerolls[d][id] = (state.rerolls[d][id] || 0) + 1;
      })) : [el('small', { className: 'muted', textContent: 'Сегодня перебросить нечего.' })])));
  }

  function renderTimer() {
    if (state.timer && (!cats()[state.timer.category] || archived(state.timer.category))) {
      state.timer = null; save(); // категория исчезла или в архиве
    }
    const t = state.timer;
    const sec = t ? Math.max(0, Math.floor((Date.now() - t.start) / 1000)) : 0;
    const p = (n) => String(n).padStart(2, '0');
    const bo = boostActive(), bl = $('boost-left');
    if (bl) bl.textContent = bo ? `Бустер ×2 монет: ещё ${Math.floor((bo.until - Date.now()) / 60000)}:${p(Math.floor((bo.until - Date.now()) / 1000) % 60)}` : '';
    $('timer-view').textContent = `${sec >= 3600 ? p(Math.floor(sec / 3600)) + ':' : ''}${p(Math.floor(sec / 60) % 60)}:${p(sec % 60)}`;
    $('timer-btn').textContent = t ? `Стоп · ${cats()[t.category].label}` : `Старт · ${cats()[category].label}`;
    $('timer-cancel').hidden = !t;
    const tb = $('timer-block');
    tb.hidden = !t?.raid;
    if (t?.raid) {
      const left = G.BLOCK_MIN * 60 - (sec % (G.BLOCK_MIN * 60));
      tb.textContent = `Блок ${G.focusBlocks(Math.floor(sec / 60))} · до следующего ${Math.floor(left / 60)}:${p(left % 60)}`;
    }
  }

  let skyShown = null;
  function applySky() {
    const phase = state.equipped.bg ? null : G.skyPhase(new Date().getHours());
    if (phase === skyShown) return;
    skyShown = phase;
    document.body.classList.remove('sky-dawn', 'sky-day', 'sky-dusk', 'sky-night');
    if (phase) document.body.classList.add(`sky-${phase}`);
  }

  let chestToastDate = null;
  function renderChest(s) {
    const c = s.chestToday;
    if (!c?.opened) $('chest-result').textContent = '';
    $('chest-open').hidden = !!c?.opened;
    $('chest').hidden = !c?.ready || (c.opened && !$('chest-result').textContent);
    if (c?.ready && !c.opened && chestToastDate !== c.date) { chestToastDate = c.date; toast('Сундук дня готов!'); }
  }

  function renderSynergy() {
    const syn = G.synergy(state.look, state.pet, state.equipped);
    $('hero-card').classList.toggle('synergy', !!syn);
    if (syn) $('hero-card').style.setProperty('--syn', syn.color);
    $('synergy').hidden = !syn;
    $('synergy').textContent = syn ? `Синергия: ${syn.name}` : '';
  }

  let shownDay = today();
  function render() {
    const s = summary();
    shownDay = today();
    applySky(); renderChest(s); renderSynergy();
    renderHero(s); renderToday(s); renderRewards(s); renderTasks(); renderHistory(s); renderShop(s); renderStudio(s);
    renderPets(s); renderAwards(s); renderSettings(); renderTimer(); renderCatPickers(); renderCatEditor();
    renderBackup(); renderStatus(s); renderOnboarding(); renderRaid(s);
    renderRules();
  }

  function selectCat(id) {
    if (!cats()[id] || archived(id)) id = 'код';
    category = id;
    for (const input of document.querySelectorAll('#cats input')) input.checked = input.value === id;
    renderTimer();
  }

  const TABS = [...document.querySelectorAll('nav button')].map((b) => b.dataset.tab);
  let currentTab = 'today';
  function show(tab) {
    currentTab = tab;
    for (const page of document.querySelectorAll('[data-page]')) {
      page.hidden = page.dataset.page !== tab;
      if (!page.hidden) { page.classList.remove('page-in'); void page.offsetWidth; page.classList.add('page-in'); }
    }
    for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false');
    window.scrollTo(0, 0);
  }

  // Выбор категории в форме и в задачах: архивные скрыты. Пересобираем только при изменении набора.
  let pickerSig = '';
  function renderCatPickers() {
    const list = activeCats();
    const sig = list.map(([id, c]) => id + c.label + c.icon).join('|');
    if (sig === pickerSig) return;
    pickerSig = sig;
    if (!list.some(([id]) => id === category)) category = 'код';
    const keep = $('task-cat').value;
    $('cats').replaceChildren(...list.map(([id, c]) => {
      const input = el('input', { type: 'radio', name: 'cat', value: id, checked: id === category, onchange: () => selectCat(id) });
      return el('label', {}, input, el('span', {}, ico(c.icon), ' ' + c.label));
    }));
    $('task-cat').replaceChildren(...list.map(([id, c]) => el('option', { value: id, textContent: c.label })));
    if (list.some(([id]) => id === keep)) $('task-cat').value = keep;
  }

  // Редактор своих категорий. Вес, лимит и квест после создания не меняются (правило §A).
  let newColor = 'ruby', newIcon = G.CUSTOM_ICONS[0];
  function renderCatEditor() {
    const used = (id) => state.log.some((e) => e.category === id);
    const list = state.customCategories;
    $('cat-list').replaceChildren(...(list.length ? list.map((c) => el('li', { className: 'row' },
      el('span', {}, el('b', {}, ico(c.icon), ' ' + c.name + (c.archived ? ' (архив)' : '')),
        el('small', { textContent: ` вес ${c.weight} · лимит ${c.dailyLimit} мин · квест ${c.questMinutes} мин` })),
      el('span', { className: 'actions' },
        button('Изменить', () => {
          const name = prompt('Название (до 24 символов)', c.name)?.trim();
          if (!name) return;
          c.name = name.slice(0, 24);
          save(); render();
        }, 'ghost'),
        c.archived ? button('Вернуть', () => { delete c.archived; save(); render(); }, 'ghost') : null,
        used(c.id)
          ? (c.archived ? null : button('В архив', () => {
            if (!confirm(`Убрать «${c.name}» в архив? Опыт останется, категория скроется из формы.`)) return;
            c.archived = true; if (category === c.id) category = 'код';
            const hadTimer = state.timer?.category === c.id;
            if (hadTimer) state.timer = null;
            save(); render();
            if (hadTimer) toast('Таймер сброшен: категория архивирована');
          }, 'ghost'))
          : button('Удалить', () => {
            if (!confirm(`Удалить категорию «${c.name}»?`)) return;
            state.customCategories = list.filter((x) => x.id !== c.id);
            state.tasks = state.tasks.filter((t) => t.category !== c.id);
            if (category === c.id) category = 'код';
            if (state.timer?.category === c.id) state.timer = null;
            save(); render();
          }, 'ghost')))) : [empty('Своих категорий пока нет.')]));
    $('cat-form').hidden = list.length >= G.CUSTOM_MAX;
    $('cat-colors').replaceChildren(...Object.entries(G.CUSTOM_COLORS).map(([key, hex]) => {
      const b = pressed(button('', () => { newColor = key; renderCatEditor(); }, 'swatch'), newColor === key);
      b.style.background = hex; b.setAttribute('aria-label', COLOR_NAMES[key] || key);
      return b;
    }));
    $('cat-icons').replaceChildren(...G.CUSTOM_ICONS.map((name) => {
      const b = pressed(button('', () => { newIcon = name; renderCatEditor(); }), newIcon === name);
      b.prepend(ico(name)); b.setAttribute('aria-label', name);
      return b;
    }));
  }
  $('cat-weight').oninput = () => { $('cat-weight-out').textContent = Number($('cat-weight').value).toFixed(1); };
  $('cat-form').onsubmit = (event) => {
    event.preventDefault();
    const name = $('cat-name').value.trim().slice(0, 24);
    const weight = Math.round(Number($('cat-weight').value) * 10) / 10, dailyLimit = Number($('cat-limit').value), questMinutes = Number($('cat-quest').value);
    const err = $('cat-error');
    const id = G.nextCustomId(state.customCategories, state.customSeq);
    err.textContent = '';
    if (!id) return void (err.textContent = `Не больше ${G.CUSTOM_MAX} категорий`);
    if (!name) return void (err.textContent = 'Введи название');
    if (!(weight >= 0.5 && weight <= 1.5)) return void (err.textContent = 'Вес: от 0.5 до 1.5');
    if (!Number.isInteger(dailyLimit) || dailyLimit < 30 || dailyLimit > 240) return void (err.textContent = 'Лимит: целое от 30 до 240 минут');
    if (!Number.isInteger(questMinutes) || questMinutes < 10 || questMinutes > 60) return void (err.textContent = 'Квест: целое от 10 до 60 минут');
    state.customCategories.push({ id, name, weight, dailyLimit, questMinutes, colorKey: newColor, icon: newIcon });
    state.customSeq = Math.max(state.customSeq || 0, +id.slice(1));
    $('cat-form').reset(); $('cat-weight-out').textContent = '1.0';
    save(); render();
    toast(G.TEXTS.categoryAdded);
  };
  // Правила перерисовываются в render(): лимиты зависят от даты (с релиза 3.0 у спорта 90 минут).
  function renderRules() {
  $('rules').replaceChildren(...[
    ...activeCats().map(([id, c]) => `${c.label}: ${c.rate} XP за минуту, до ${G.limitFor(id, today(), cats())} мин в день → ${c.stat}`),
    `Свои категории: не больше ${G.CUSTOM_DAY_LIMIT} минут, ${G.CUSTOM_DONE_LIMIT} бонусов задач и ${G.CUSTOM_QUEST_MAX} квестов в день на все вместе.`,
    `Записи «за вчера»: бонус задачи и комбо только у первых ${G.LATE_MAX} в день.`,
    `Законченная задача: +${G.DONE_XP} XP, до ${G.DONE_LIMIT} в день на категорию`,
    'Бонус питомца действует на записи, сделанные с ним. Смена питомца не меняет уже заработанное.',
    `Комбо: каждое следующее дело от 15 минут за день даёт 2, 4, 6, 8 монет, не больше ${G.COMBO_DAY_MAX} в день.`,
    `Крит: у дела от 15 минут шанс ${Math.round(G.CRIT_BASE * 100)}% на +${G.CRIT_COINS} монет, не больше ${G.CRIT_DAY_MAX} в день. Шанс зависит от даты и порядка дела за день, его нельзя перебрать.`,
    `Босс дня: ${G.DAILY_BOSS_HP} XP за день, награда ${G.DAILY_BOSS_COINS} монет. Босс недели: награда ${G.BOSS_COINS} монет.`,
    'Пропуски не отнимают опыт. Записать можно только сегодня и вчера.',
    'Серия считает активные дни. Один день отдыха её не обрывает, а заморозка спасает от двух пропусков подряд.',
    'Игра верит тебе на слово. Честность — это правило, без которого персонаж ничего не значит.',
  ].map((text) => el('li', { textContent: text })));
  }

  for (const b of document.querySelectorAll('nav button')) b.onclick = () => { show(b.dataset.tab); sfx('click', 8); };
  for (const b of document.querySelectorAll('[data-min]')) b.onclick = () => { $('minutes').value = b.dataset.min; };

  $('add-form').onsubmit = (event) => {
    event.preventDefault();
    $('form-error').textContent = '';
    try {
      addEntry({
        category, minutes: $('minutes').value, note: $('note').value, done: $('done').checked,
        date: $('yesterday').checked ? G.shiftDay(today(), -1) : today(), late: $('yesterday').checked,
        raid: $('raid-pick').value || undefined,
      });
    } catch (err) {
      $('form-error').textContent = err.message;
      return;
    }
    if (pendingTask && $('done').checked) {
      state.tasks = state.tasks.filter((t) => t.id !== pendingTask);
      save();
    }
    pendingTask = null;
    $('add-form').reset();
    selectCat(category);
    render();
  };

  $('task-form').onsubmit = (event) => {
    event.preventDefault();
    const text = $('task-text').value.trim();
    if (!text) return;
    state.tasks.push({ id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, category: $('task-cat').value, text, when: $('task-when').value.trim() });
    $('task-text').value = '';
    $('task-when').value = '';
    save(); render();
  };

  function dropTimer(msg) {
    state.timer = null;
    save(); renderTimer();
    if (msg) toast(msg);
  }

  function toggleTimer() {
    if (!state.timer) {
      const raid = activeRaids(summary())[0]?.id;
      state.timer = { category, start: Date.now(), ...(raid ? { raid } : {}) };
    } else {
      const tc = state.timer.category;
      if (!cats()[tc] || archived(tc)) return dropTimer('Таймер сброшен: категория архивирована');
      const minutes = Math.floor((Date.now() - state.timer.start) / 60000);
      if (minutes < 1) return toast('Прошло меньше минуты');
      selectCat(tc);
      $('minutes').value = Math.min(minutes, G.MAX_MIN);
      const raid = state.timer.raid;
      state.timer = null;
      if (raid && [...$('raid-pick').options].some((o) => o.value === raid)) $('raid-pick').value = raid;
      toast((raid && minutes < 15 ? 'Урон засчитан. Комбо начисляется за записи от 15 минут\n' : '') + 'Минуты подставлены в форму. Нажми «Получить опыт».');
    }
    sfx('click', 10);
    save(); renderTimer();
  }
  $('timer-btn').onclick = toggleTimer;
  $('timer-cancel').onclick = () => { state.timer = null; save(); renderTimer(); };

  // Питомец реагирует на нажатие: анимация, голос и короткий отклик.
  const PET_SAYS = {
    kitten: 'Мур-мур! Монитор подмигнул', cyberowl: 'Уху! Сканирую твою продуктивность…', firefox: 'Сальто с искрами!',
    robodog: 'Гав-бип! Принёс монетку', focusdragon: 'Фух! Мини-пламя для фокуса', axolotl: 'Волна звёзд!',
    robot: 'Бип-буп! Считаю твои минуты',
  };
  function petTap(target) {
    if (!target.closest('.pet-slot')) return;
    const asleep = !G.petAwake(state.log, today(), state.petWokeOn);
    if (asleep) { state.petWokeOn = today(); save(); }
    sfx(asleep ? 'wake' : 'pet', 20);
    setMood('tap', 1100);   // Pets.render(id, 'tap'), потом снова состояние дня
    render();
    toast(asleep ? 'Проснулся! Потянулся и ждёт, когда будешь готов' : (PET_SAYS[state.pet] || 'Мяу!'));
  }
  for (const id of ['avatar', 'studio-avatar']) {
    $(id).onclick = (e) => petTap(e.target);
    $(id).onkeydown = (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (!e.target.closest('.pet-slot')) return;
      e.preventDefault();
      petTap(e.target);
    };
  }

  $('random-hero').onclick = () => {
    setLook({
      cls: pick(G.LOOK.cls).id, figure: pick(G.LOOK.figure)[0], hairStyle: pick(G.LOOK.hairStyle)[0],
      outfit: pick(G.LOOK.outfit)[0], hair: pick(G.LOOK.hair)[0], skin: pick(G.LOOK.skin)[0],
    });
    celebrate(16, '#a78bfa');
  };

  $('rename').onclick = () => {
    const name = prompt('Имя героя', state.name)?.trim();
    if (name) { state.name = name.slice(0, 24); save(); render(); }
  };

  function exportBackup() {
    state.lastBackup = today();
    save();
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
    el('a', { href: url, download: `lifehero-${today()}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    render();
    toast('Копия сохранена. Храни файл в облаке или на другом устройстве.');
  }
  $('export').onclick = exportBackup;
  $('backup-now').onclick = exportBackup;
  $('backup-later').onclick = () => {
    try { sessionStorage.setItem('lifehero-backup-later', today()); } catch { /* приватный режим */ }
    render();
  };
  $('import').onchange = async (event) => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    try {
      const next = G.parseState(await file.text());
      if (!confirm(`Заменить текущий прогресс (${state.log.length} записей) данными из файла (${next.log.length} записей)?`)) return;
      state = next;
      storageBroken = false;
      applySettings(); save(); render();
      toast('Прогресс загружен');
    } catch (err) {
      toast(`Файл не загружен: ${err.message}`);
    }
  };

  // Горячие клавиши на ПК: не мешают вводу текста и сочетаниям браузера.
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, textarea, select, [contenteditable]')) return;
    const k = e.key.toLowerCase();
    if (k === 'n' || k === 'т') { e.preventDefault(); show('today'); $('minutes').focus(); }
    else if (k === 't' || k === 'е') { e.preventDefault(); toggleTimer(); }
    else if (/^[1-5]$/.test(k)) { show(TABS[Number(k) - 1]); }
  });

  // Свайп влево и вправо по содержимому переключает вкладки на телефоне.
  let touch = null;
  $('content').addEventListener('touchstart', (e) => {
    touch = e.touches.length === 1 && !e.target.closest('input, textarea, select, #chart') ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { passive: true });
  $('content').addEventListener('touchend', (e) => {
    if (!touch) return;
    const dx = e.changedTouches[0].clientX - touch.x, dy = e.changedTouches[0].clientY - touch.y;
    touch = null;
    if (Math.abs(dx) < 70 || Math.abs(dy) > 45) return;
    const i = TABS.indexOf(currentTab) + (dx < 0 ? 1 : -1);
    if (i >= 0 && i < TABS.length) show(TABS[i]);
  }, { passive: true });

  // Карточка героя и дуэль без сервера: в state ничего не сохраняется.
  $('share-card').onclick = async () => {
    try {
      const s = summary(), canvas = document.createElement('canvas');
      await Share.renderShareCard(Share.buildShareData(s, state, today()), canvas, window.Avatar.render(s, sceneOpts(s)));
      Share.downloadCard(canvas, today());
    } catch (e) { toast('Не удалось собрать карточку'); }
  };
  $('duel-make').onclick = async () => {
    const d = Duel.buildDuel(state.log, cats(), G.weekStart(today()));
    const link = Duel.duelLink(d, location.href);
    $('duel-link').value = link;
    try { await navigator.clipboard.writeText(link); toast('Ссылка скопирована'); }
    catch (e) { toast('Скопируй ссылку из поля вручную'); }
  };
  function openDuel(src) {
    const m = /#duel=([A-Za-z0-9_-]+)/.exec(src || '');
    if (!m) return;
    const their = Duel.decodeDuel(m[1]);
    history.replaceState(null, '', location.pathname);
    if (!their) { toast('Ссылка дуэли повреждена'); return; }
    const r = Duel.compareDuel(Duel.buildDuel(state.log, cats(), their.start), their, today());
    const out = $('duel-result');
    const st = { upcoming: 'Дуэль ещё не началась', active: 'Дуэль идёт', finished: 'Дуэль окончена' }[r.status];
    const win = r.status !== 'finished' ? '' : r.winner === 'me' ? ' Победа!' : r.winner === 'them' ? ' Соперник победил.' : ' Ничья.';
    out.textContent = `${st}. Ты: ${r.me.total}, соперник: ${r.them.total}.${win}`;
    show('more');
  }
  $('duel-open').onclick = () => openDuel($('duel-in').value);
  window.addEventListener('hashchange', () => openDuel(location.hash));
  openDuel(location.hash);

  // Другая вкладка изменила прогресс: берём свежий, чтобы не затереть его старым.
  window.addEventListener('storage', (e) => { if (e.key === KEY) { state = load(); applySettings(); render(); } });
  $('chest-open').onclick = () => {
    const c = summary().chestToday;
    if (!c?.ready || c.opened) return;
    state.chestOpened = { date: today() };
    save();
    $('chest-result').textContent = c.item ? `Находка: ${c.item}` : `+${c.coins} монет`;
    sfx('done', 25);
    render();   // render не стирает текст: chestToday.opened уже true
  };
  setInterval(() => { if (today() !== shownDay) render(); else { applySky(); renderTimer(); } }, 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });

  document.querySelectorAll('[data-icon]').forEach((n) => { n.innerHTML = Icons.svg(n.dataset.icon); });
  applySettings();
  show('today');
  render();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js');
})();
