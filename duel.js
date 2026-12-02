// LifeHero 3.1, часть 5: дуэль на 7 дней через ссылку. Сервера нет: дружеская дуэль на доверии.
(function (root) {
  'use strict';
  const G = typeof module !== 'undefined' ? require('./logic.js') : root.Game;
  const DUEL_KEYS = ['код', 'учеба', 'спорт', 'свои'];
  const validDate = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && G.shiftDay(d, 0) === d;
  const clampMin = (x) => (Number.isFinite(+x) ? Math.min(480, Math.max(0, Math.floor(+x))) : 0);
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  function buildDuel(log, map, start) {
    const byDay = G.byDay(log, map);
    const days = [];
    for (let i = 0; i < 7; i++) {
      const src = byDay[G.shiftDay(start, i)] || {}, minutes = {};
      for (const cat of Object.keys(src)) {
        const key = G.CATS[cat] ? cat : (map[cat] && map[cat].custom ? 'свои' : null);
        if (key) minutes[key] = clampMin((minutes[key] || 0) + src[cat].minutes);
      }
      days.push({ minutes });
    }
    return { v: 1, start, days };
  }

  function encodeDuel(data) {
    const bytes = new TextEncoder().encode(JSON.stringify(data));
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  // Граница доверия: результат собирается заново по белому списку.
  function decodeDuel(str) {
    if (typeof str !== 'string' || str.length < 1 || str.length > 4096 || !/^[A-Za-z0-9_-]+$/.test(str)) return null;
    try {
      let b = str.replace(/-/g, '+').replace(/_/g, '/');
      while (b.length % 4) b += '=';
      const bytes = Uint8Array.from(atob(b), (ch) => ch.charCodeAt(0));
      const o = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
      if (!o || typeof o !== 'object' || o.v !== 1 || !validDate(o.start) || !Array.isArray(o.days) || o.days.length !== 7) return null;
      const days = o.days.map((d) => {
        const minutes = {}, m = d && typeof d === 'object' && d.minutes && typeof d.minutes === 'object' ? d.minutes : {};
        for (const k of DUEL_KEYS) if (has(m, k)) minutes[k] = clampMin(m[k]);
        return { minutes };
      });
      return { v: 1, start: o.start, days };
    } catch (e) { return null; }
  }

  const limit = (k) => (G.CATS[k] ? G.CATS[k].limit : G.CUSTOM_DAY_LIMIT);
  function scoreDay(day) {
    const m = (day && day.minutes) || {};
    return DUEL_KEYS.reduce((a, k) => a + Math.min(has(m, k) ? clampMin(m[k]) : 0, limit(k)), 0);
  }

  function compareDuel(mine, theirs, today) {
    const side = (d) => { const days = d.days.map(scoreDay); return { total: days.reduce((a, b) => a + b, 0), days }; };
    const me = side(mine), them = side(theirs);
    const status = today < mine.start ? 'upcoming' : today > G.shiftDay(mine.start, 6) ? 'finished' : 'active';
    const mismatch = mine.start !== theirs.start;
    const winner = status !== 'finished' || mismatch ? null : me.total > them.total ? 'me' : me.total < them.total ? 'them' : 'draw';
    return { me, them, winner, status, mismatch };
  }

  const duelLink = (data, base) => base.split('#')[0] + '#duel=' + encodeDuel(data);

  const api = { DUEL_KEYS, buildDuel, encodeDuel, decodeDuel, scoreDay, compareDuel, duelLink };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Duel = api;
})(typeof window !== 'undefined' ? window : globalThis);
