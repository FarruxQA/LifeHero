(function () {
  'use strict';
  const G = window.Game;
  const KEY = 'lifehero-v1';
  const $ = (id) => document.getElementById(id);

  // Всё хранение идёт через load и save: сюда позже подключается сервер.
  let storageBroken = false;
  function load() {
    let raw = null;
    try {
      raw = localStorage.getItem(KEY);
      return raw ? G.parseState(raw) : G.emptyState();
    } catch (err) {
      // Не затираем нечитаемые данные: откладываем копию и не сохраняем поверх, если не вышло.
      try { if (raw) localStorage.setItem(`${KEY}-broken`, raw); else storageBroken = true; } catch { storageBroken = true; }
      setTimeout(() => toast(`Сохранение не прочиталось: ${err.message}`), 0);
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
  const today = () => G.dayKey(new Date());
  const summary = () => G.summary(state.log, today());

  // Текст пользователя попадает в страницу только через textContent.
  function el(tag, props = {}, ...children) {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
    return node;
  }
  const button = (text, onclick, cls = '') => el('button', { type: 'button', textContent: text, onclick, className: cls });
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

  function addEntry(input) {
    const entry = G.makeEntry(input);
    const before = summary();
    state.log.push(entry);
    const after = summary();
    save();

    const stat = G.CATS[entry.category].stat;
    const was = before.stats[entry.category], now = after.stats[entry.category];
    const lines = [`+${fmt(now.xp - was.xp)} XP → ${stat}`];
    const used = G.byDay(state.log)[entry.date][entry.category].minutes;
    if (used > G.CATS[entry.category].limit) lines.push(`Дневной лимит ${G.CATS[entry.category].limit} мин: лишнее не даёт опыта`);
    if (now.level > was.level) lines.push(`🎉 ${stat}: уровень ${now.level}`);
    if (after.title !== before.title) lines.push(`👑 Новое звание: ${after.title}`);
    for (const a of after.awards) if (a.got && !before.awards.find((x) => x.id === a.id).got) lines.push(`${a.icon} Награда «${a.name}»`);
    if (after.coinsEarned > before.coinsEarned) lines.push(`🪙 +${after.coinsEarned - before.coinsEarned} монет`);
    toast(lines.join('\n'));
    const levelUp = now.level > was.level;
    if (levelUp) {
      $('hero-card').classList.remove('levelup');
      void $('hero-card').offsetWidth;
      $('hero-card').classList.add('levelup');
    }
    // Праздник после render(): иначе перерисовка аватара сотрёт прыжок.
    requestAnimationFrame(() => celebrate(levelUp ? 36 : 14, levelUp ? '#ffd34d' : G.LOOK.cls.find((c) => c.id === state.look.cls).color));
  }

  // Частицы и прыжок героя. Чисто визуально: опыт за них не даётся.
  function celebrate(count, color) {
    const hop = document.querySelector('#avatar .hop');
    if (hop) { hop.classList.remove('jump'); void hop.getBoundingClientRect(); hop.classList.add('jump'); }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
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

  // Облик: класс, одежда, волосы, кожа. Бесплатно и без влияния на опыт.
  function renderLook() {
    $('styles').replaceChildren(...G.LOOK.style.map((st) => {
      const b = button(st.name, () => { state.look.style = st.id; save(); render(); });
      b.setAttribute('aria-pressed', state.look.style === st.id);
      return b;
    }));
    $('new-face').hidden = state.look.style === 'classic' || state.look.style === '3d';
    $('classes').replaceChildren(...G.LOOK.cls.map((c) => {
      const b = button(`${c.icon} ${c.name}`, () => { state.look.cls = c.id; save(); render(); });
      b.setAttribute('aria-pressed', state.look.cls === c.id);
      return b;
    }));
    for (const key of ['outfit', 'hair', 'skin']) {
      $(`sw-${key}`).replaceChildren(...G.LOOK[key].map(([value, name]) => {
        const b = button('', () => { state.look[key] = value; save(); render(); }, 'swatch');
        b.style.background = value;
        b.setAttribute('aria-label', name);
        b.setAttribute('aria-pressed', state.look[key] === value);
        return b;
      }));
    }
  }

  function renderHero(s) {
    $('avatar').innerHTML = window.Avatar.render(s, state.equipped, G.SHOP, state.look, G.LOOK.cls); // только константы и числа
    const phrase = `🐱 ${G.coach(s, state.log, today())}`;
    if ($('say').textContent !== phrase) $('say').textContent = phrase;
    $('name').textContent = state.name;
    $('rank').textContent = `${s.title} · сумма уровней ${s.levels} · ${fmt(s.totalXp)} XP`;
    $('streak').textContent = `🔥 ${s.streak.current}`;
    $('coins').textContent = `🪙 ${G.coins(s, state.owned)}`;
    $('stats').replaceChildren(...Object.entries(s.stats).map(([id, v]) => el('div', { className: 'stat' },
      el('div', {}, el('b', { textContent: `${G.CATS[id].icon} ${G.CATS[id].stat} · ур. ${v.level}` }),
        el('small', { textContent: `ещё ${fmt(v.left)} XP` })),
      bar(v.into, v.need, `${G.CATS[id].stat}: прогресс уровня`))));
  }

  function renderToday(s) {
    $('quests').replaceChildren(...Object.entries(G.CATS).map(([id, c]) => {
      const m = s.today[id]?.minutes || 0;
      return el('li', { className: m >= c.quest ? 'got' : '' },
        el('div', {}, el('b', { textContent: `${m >= c.quest ? '✅' : c.icon} ${c.label}: ${c.quest} мин` }),
          el('small', { textContent: `${Math.min(m, c.quest)}/${c.quest} · 🪙 ${G.QUEST_COINS}` })),
        bar(m, c.quest, `Квест «${c.label}»`));
    }));
    const { hp, damage } = s.boss;
    $('boss').replaceChildren(
      el('p', { textContent: damage >= hp ? `🏆 Босс побеждён! +${G.BOSS_COINS} монет` : `Осталось ${fmt(hp - damage)} из ${hp} здоровья. Каждый XP за эту неделю — удар.` }),
      bar(hp - damage, hp, 'Здоровье босса'));
    $('boss').lastChild.classList.add('boss');
  }

  function renderTasks() {
    $('tasks').replaceChildren(...(state.tasks.length ? state.tasks.map((t) => el('li', { className: 'row' },
      el('span', {}, el('b', { textContent: `${G.CATS[t.category].icon} ${t.text}` }),
        t.when ? el('small', { className: 'when', textContent: `⏰ ${t.when}` }) : null),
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
      el('span', {}, el('b', { textContent: `${G.CATS[e.category].icon} ${e.minutes} мин${e.done ? ' ✅' : ''}` }),
        el('small', { textContent: ` ${e.date}${e.note ? ' · ' + e.note : ''}` })),
      button('✕', () => {
        if (!confirm('Удалить эту запись? Опыт и монеты пересчитаются.')) return;
        state.log.splice(i, 1);
        save(); render();
      }, 'ghost')))
      : [empty('Здесь появятся твои дела.')]));
  }

  function renderShop(s) {
    const balance = G.coins(s, state.owned);
    $('shop').replaceChildren(...G.SHOP.map((item) => {
      const owned = state.owned.includes(item.id), on = state.equipped[item.slot] === item.id;
      const action = owned
        ? button(on ? 'Снять' : 'Надеть', () => {
          if (on) delete state.equipped[item.slot]; else state.equipped[item.slot] = item.id;
          save(); render();
        })
        : button(`Купить · 🪙 ${item.price}`, () => {
          state.owned.push(item.id);
          state.equipped[item.slot] = item.id;
          save(); render();
          toast(`Куплено: ${item.name}`);
          celebrate(20, '#ffd34d');
        }, 'primary');
      if (!owned && balance < item.price) action.disabled = true;
      return el('li', { className: 'row' }, el('span', { textContent: item.name }), action);
    }));
  }

  function renderAwards(s) {
    $('awards').replaceChildren(...s.awards.map((a) => el('li', { className: `row ${a.got ? 'got' : 'locked'}` },
      el('span', {}, el('b', { textContent: `${a.got ? a.icon : '🔒'} ${a.name}` }), el('small', { textContent: ` ${a.hint}` })),
      el('small', { textContent: `🪙 ${G.AWARD_COINS}` }))));
  }

  function renderTimer() {
    const t = state.timer;
    const sec = t ? Math.max(0, Math.floor((Date.now() - t.start) / 1000)) : 0;
    const p = (n) => String(n).padStart(2, '0');
    $('timer-view').textContent = `${sec >= 3600 ? p(Math.floor(sec / 3600)) + ':' : ''}${p(Math.floor(sec / 60) % 60)}:${p(sec % 60)}`;
    $('timer-btn').textContent = t ? `Стоп · ${G.CATS[t.category].label}` : `Старт · ${G.CATS[category].label}`;
    $('timer-cancel').hidden = !t;
  }

  let shownDay = today();
  function render() {
    const s = summary();
    shownDay = today();
    renderHero(s); renderToday(s); renderTasks(); renderHistory(s); renderShop(s); renderLook(); renderAwards(s); renderTimer();
  }

  function selectCat(id) {
    category = id;
    for (const input of document.querySelectorAll('#cats input')) input.checked = input.value === id;
    renderTimer();
  }

  function show(tab) {
    for (const page of document.querySelectorAll('[data-page]')) page.hidden = page.dataset.page !== tab;
    for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-current', b.dataset.tab === tab ? 'page' : 'false');
    window.scrollTo(0, 0);
  }

  for (const [id, c] of Object.entries(G.CATS)) {
    const input = el('input', { type: 'radio', name: 'cat', value: id, checked: id === category, onchange: () => selectCat(id) });
    $('cats').append(el('label', {}, input, el('span', { textContent: `${c.icon} ${c.label}` })));
    $('task-cat').append(el('option', { value: id, textContent: `${c.icon} ${c.label}` }));
  }
  $('rules').replaceChildren(...[
    ...Object.values(G.CATS).map((c) => `${c.icon} ${c.label}: ${c.rate} XP за минуту, до ${c.limit} мин в день → ${c.stat}`),
    `✅ Законченная задача: +${G.DONE_XP} XP, до ${G.DONE_LIMIT} в день на категорию`,
    '🛡️ Пропуски не отнимают опыт. Записать можно только сегодня и вчера.',
    '🔥 Серия считает активные дни. Один день отдыха её не обрывает, два подряд обрывают.',
    '🤝 Игра верит тебе на слово. Честность — это правило, без которого персонаж ничего не значит.',
    '🎨 Стили героя: «Adventurer» Лизы Вишофски (CC BY 4.0) и «Open Peeps» Пабло Стэнли (CC0) в версиях DiceBear (код MIT); 3D-герои — KayKit Adventurers, Kay Lousberg (CC0).',
  ].map((text) => el('li', { textContent: text })));

  for (const b of document.querySelectorAll('nav button')) b.onclick = () => show(b.dataset.tab);
  for (const b of document.querySelectorAll('[data-min]')) b.onclick = () => { $('minutes').value = b.dataset.min; };

  $('add-form').onsubmit = (event) => {
    event.preventDefault();
    $('form-error').textContent = '';
    try {
      addEntry({
        category, minutes: $('minutes').value, note: $('note').value, done: $('done').checked,
        date: $('yesterday').checked ? G.shiftDay(today(), -1) : today(),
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

  $('timer-btn').onclick = () => {
    if (!state.timer) {
      state.timer = { category, start: Date.now() };
    } else {
      const minutes = Math.floor((Date.now() - state.timer.start) / 60000);
      if (minutes < 1) return toast('Прошло меньше минуты');
      selectCat(state.timer.category);
      $('minutes').value = Math.min(minutes, G.MAX_MIN);
      state.timer = null;
      toast('Минуты подставлены в форму. Нажми «Получить опыт».');
    }
    save(); renderTimer();
  };
  $('timer-cancel').onclick = () => { state.timer = null; save(); renderTimer(); };

  function petKitten(target) {
    const cat = target.closest('.kitten');
    if (!cat) return;
    cat.classList.remove('petted');
    void cat.getBoundingClientRect();
    cat.classList.add('petted');
    toast(Object.keys(summary().today).length ? 'Мур-мур! 🐾' : 'Мрр… котёнок спит. Сделай первое дело, и он проснётся 😴');
  }
  $('avatar').onclick = (e) => petKitten(e.target);
  $('avatar').onkeydown = (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    petKitten(e.target);
  };

  $('new-face').onclick = () => {
    state.look.seed = Math.floor(Math.random() * (G.MAX_SEED + 1));
    save(); render();
  };
  // Модуль со стилями DiceBear загрузился: перерисовываем героя.
  window.addEventListener('heads-ready', () => render());

  $('rename').onclick = () => {
    const name = prompt('Имя героя', state.name)?.trim();
    if (name) { state.name = name.slice(0, 24); save(); render(); }
  };

  $('export').onclick = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
    el('a', { href: url, download: `lifehero-${today()}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  $('import').onchange = async (event) => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    try {
      const next = G.parseState(await file.text());
      if (!confirm(`Заменить текущий прогресс (${state.log.length} записей) данными из файла (${next.log.length} записей)?`)) return;
      state = next;
      save(); render();
      toast('Прогресс загружен');
    } catch (err) {
      toast(`Файл не загружен: ${err.message}`);
    }
  };

  // Другая вкладка изменила прогресс: берём свежий, чтобы не затереть его старым.
  window.addEventListener('storage', (e) => { if (e.key === KEY) { state = load(); render(); } });
  setInterval(() => { if (today() !== shownDay) render(); else renderTimer(); }, 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });

  show('today');
  render();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js');
})();
