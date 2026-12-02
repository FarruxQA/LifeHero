// LifeHero 3.1, часть 5: карточка героя (PNG). Без сети.
(function (root) {
  'use strict';
  const G = typeof module !== 'undefined' ? require('./logic.js') : root.Game;
  const num = (x) => Math.max(0, Math.floor(Number(x) || 0));

  // Единственная строка от игрока: чистим управляющие и bidi-символы, режем по кодовым точкам.
  function cleanName(raw) {
    const n = String(raw || 'Герой').replace(/[\u0000-\u001f\u007f‎‏‪-‮⁦-⁩]/g, '').trim();
    return [...n].slice(0, 24).join('') || 'Герой';
  }

  function buildShareData(s, state, today) {
    const pet = G.PETS.find((p) => p.id === state.pet);
    return {
      name: cleanName(state.name),
      title: s.title,
      level: num(s.levels),
      totalXp: num(s.totalXp),
      streak: num(s.streak.current),
      best: num(s.streak.best),
      pet: { name: pet ? pet.name : 'Котёнок-хакер', stage: G.petStage((s.petXp || {})[state.pet] || 0).name },
      boss: { name: (s.bossTheme && s.bossTheme.name) || 'Робо-босс', damage: num(s.boss.damage), hp: num(s.boss.hp), defeated: !!s.boss.defeated },
      raid: s.raid ? { damage: num(s.raid.damage), hp: num(s.raid.hp), trophy: (s.raid.trophy && s.raid.trophy.name) || null } : null,
      date: today,
    };
  }

  function loadSvg(svg) {
    return new Promise((resolve) => {
      const src = /<svg[^>]*xmlns=/.test(svg) ? svg : svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
      const url = URL.createObjectURL(new Blob([src], { type: 'image/svg+xml' }));
      const img = new Image();
      img.onload = () => resolve({ img, url });
      img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
      img.src = url;
    });
  }

  async function renderShareCard(data, canvas, sceneSvg) {
    const W = 1080;
    canvas.width = W; canvas.height = W;
    const c = canvas.getContext('2d');
    const g = c.createLinearGradient(0, 0, 0, W);
    g.addColorStop(0, '#1b1f3b'); g.addColorStop(1, '#3b2a5c');
    c.fillStyle = g; c.fillRect(0, 0, W, W);
    c.textAlign = 'center';
    const text = (t, y, size, color) => { c.font = `bold ${size}px system-ui, sans-serif`; c.fillStyle = color; c.fillText(t, W / 2, y, 960); };

    text(data.name, 100, 72, '#fff');
    text(`${data.title} · уровень ${data.level}`, 170, 44, '#ffd36b');

    if (typeof sceneSvg === 'string' && sceneSvg) {
      try {
        const r = await loadSvg(sceneSvg);
        if (r) {
          c.imageSmoothingEnabled = false;
          c.drawImage(r.img, 240, 210, 600, 460);
          URL.revokeObjectURL(r.url);
        }
      } catch (e) { /* карточка без героя */ }
    }

    text(`Серия: ${data.streak} дн. (рекорд ${data.best}) · ${data.totalXp} XP`, 730, 38, '#cfd3ff');
    text(`${data.pet.name} · ${data.pet.stage}`, 785, 38, '#cfd3ff');
    const bar = (label, y, dmg, hp, color) => {
      text(label, y, 30, '#fff');
      c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(140, y + 14, 800, 28);
      c.fillStyle = color; c.fillRect(140, y + 14, hp ? 800 * Math.min(1, dmg / hp) : 0, 28);
    };
    bar(`${data.boss.name}: ${data.boss.damage}/${data.boss.hp}${data.boss.defeated ? ' · повержен' : ''}`, 850, data.boss.damage, data.boss.hp, '#ff6b6b');
    if (data.raid) bar(`Рейд: ${data.raid.damage}/${data.raid.hp}${data.raid.trophy ? ' · ' + data.raid.trophy : ''}`, 925, data.raid.damage, data.raid.hp, '#6bd6ff');
    c.font = '28px system-ui, sans-serif'; c.fillStyle = '#9aa0d0';
    c.textAlign = 'left'; c.fillText(data.date, 40, 1050);
    c.textAlign = 'right'; c.fillText('LifeHero', W - 40, 1050);
  }

  function downloadCard(canvas, today) {
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'lifehero-' + today + '.png';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
  }

  const api = { buildShareData, renderShareCard, downloadCard };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Share = api;
})(typeof window !== 'undefined' ? window : globalThis);
