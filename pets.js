// Пиксельные питомцы LifeHero: спрайты 16x16 в viewBox 0 0 64 64 (scale 4). Только константы, данных игрока нет.
// Pets.render(id, state) -> строка <g>. state: idle | happy | sleep | cheer | tap (старое celebrate = cheer).
// Анимации — на стороне style.css по классам pet-<id> pet-<state> и .pet-body, .spark, .heart, .zzz.
// Символы: . прозрачно, o контур, a/b/c цвета питомца, e глаз, w белок, k румянец (только в радости),
// m рот (виден в радости, иначе цвет b), n рот (виден в радости, иначе цвет a).
(function () {
  'use strict';
  const INK = '#3b2a3f';
  const STATES = ['idle', 'happy', 'sleep', 'cheer', 'tap'];
  const GLAD = ['happy', 'cheer', 'tap'];
  const ALIAS = { celebrate: 'cheer', cyberowl: 'owl', firefox: 'fox', robodog: 'dog', focusdragon: 'dragon' };

  const PET = {
    kitten: { a: '#f7b267', b: '#fff3e2', c: '#e5637a', rows: [
      '................',
      '..oo........oo..',
      '.oaao......oaao.',
      '.oaaaaaaaaaaaao.',
      '.oaaaaaaaaaaaao.',
      '.oaaeaaaaaaeaao.',
      '.oakabbbbbbakao.',
      '.oaaabbccbbaaao.',
      '.oaaabbmmbbaaao.',
      '..oooooooooooo..',
      '...oaaaaaaaao...',
      '..oaabbbbbbaao..',
      '..oaabbbbbbaao..',
      '..oaaaaaaaaaao..',
      '..obbo....obbo..',
      '..oooo....oooo..'] },
    owl: { a: '#8a7bd8', b: '#ece8ff', c: '#ffb43a', rows: [
      '................',
      '..oo........oo..',
      '.oaao......oaao.',
      '.oaaaaaaaaaaaao.',
      '.oawwwaaaawwwao.',
      '.oawewaaaawewao.',
      '.oawwwaccawwwao.',
      '.oaaaaaccaaaaao.',
      '.oaaabbbbbbaaao.',
      '..oaabbbbbbaao..',
      '..oaabbbbbbaao..',
      '..oaabbbbbbaao..',
      '...oaabbbbaao...',
      '....oaaaaaao....',
      '....occo..occo..',
      '....oooo..oooo..'] },
    fox: { a: '#f08a3c', b: '#fff', c: '#6b3a1e', rows: [
      '..o..........o..',
      '..oo........oo..',
      '.oaao......oaao.',
      '.oaaaaaaaaaaaao.',
      '.oaaaaaaaaaaaao.',
      '.oaaeaaaaaaeaao.',
      '.obbaaaaaaaabbo.',
      '.obbbbaaaabbbbo.',
      '..obbbbccbbbbo..',
      '...obbbmmbbbo...',
      '....oooooooo.oo.',
      '...oaabbbbaaoaao',
      '...oaabbbbaaobbo',
      '...oaaaaaaaaoo..',
      '...occo..occo...',
      '...oooo..oooo...'] },
    dog: { a: '#d9a066', b: '#fff0d6', c: '#7a4a2a', rows: [
      '................',
      '....oooooooo....',
      '...oaaaaaaaao...',
      '.occaaaaaaaacco.',
      '.occaaaaaaaacco.',
      '.occaeaaaaeacco.',
      '.occaaabbaaacco.',
      '..oaabbbbbbaao..',
      '..oabbbccbbbao..',
      '..oabbbmmbbbao..',
      '...oooooooooo...',
      '...oaabbbbaaoca.',
      '...oaabbbbaao.c.',
      '...oaaaaaaaao...',
      '...obbo..obbo...',
      '...oooo..oooo...'] },
    dragon: { a: '#5fd08f', b: '#ffe9a8', c: '#ffd34d', rows: [
      '...c........c...',
      '...co......oc...',
      '...oaaaaaaaao...',
      '..oaaaaaaaaaao..',
      '..oaaaaaaaaaao..',
      '..oaaeaaaaeaao..',
      '..oaaaaaaaaaao..',
      '..oaabbbbbbaao..',
      '..oaabbbbbbaao..',
      '...oaabmmbaao...',
      '....oooooooo....',
      '..coaabbbbaaoc..',
      '.ccoaabbbbaaocc.',
      '..coaabbbbaaoc..',
      '...obbo..obbo...',
      '...oooo..oooo...'] },
    axolotl: { a: '#ffb8d4', b: '#ffe0ec', c: '#ff5c8a', rows: [
      '................',
      '....oooooooo....',
      'c..oaaaaaaaao..c',
      'cc.oaaaaaaaao.cc',
      '.coaaaaaaaaaaoc.',
      'ccoaaeaaaaeaaocc',
      '.coaakaaaakaaoc.',
      '..oaaaannaaaao..',
      '...oaaaaaaaao...',
      '....oooooooo....',
      '...oaabbbbaao...',
      '..oaabbbbbbaao..',
      '..oaabbbbbbaaoc.',
      '..oaaaaaaaaaao..',
      '..obbo....obbo..',
      '..oooo....oooo..'] },
    robot: { a: '#9fb4cc', b: '#dce7f3', c: '#ff5470', rows: [
      '.......cc.......',
      '.......oo.......',
      '..oooooooooooo..',
      '..oaaaaaaaaaao..',
      '..oabbbbbbbbao..',
      '..oabebbbbebao..',
      '..oabbbbbbbbao..',
      '..oabbmmmmbbao..',
      '..oaaaaaaaaaao..',
      '...oooooooooo...',
      '.oaaoaaaaaaoaao.',
      '.oaaoabccbaoaao.',
      '.ooooaaaaaaoooo.',
      '....oaaaaaao....',
      '...oaao..oaao...',
      '...oooo..oooo...'] },
  };

  // Sleep: глаза — тонкая линия. Радость: рот и румянец.
  function sprite(p, st) {
    const glad = GLAD.includes(st);
    const col = { o: INK, a: p.a, b: p.b, c: p.c, w: '#fff', e: '#1d1a2b', k: glad ? '#ff8fa3' : p.a, m: glad ? INK : p.b, n: glad ? INK : p.a };
    let out = '';
    p.rows.forEach((row, y) => {
      let x = 0;
      while (x < 16) {
        const ch = row[x];
        if (ch === '.' || !col[ch]) { x++; continue; }
        let n = 1;
        while (x + n < 16 && row[x + n] === ch) n++;
        const sleepEye = ch === 'e' && st === 'sleep';
        out += `<rect x="${x}" y="${sleepEye ? y + 0.5 : y}" width="${n}" height="${sleepEye ? 0.5 : 1}" fill="${col[ch]}"/>`;
        x += n;
      }
    });
    return out;
  }

  const r = (x, y, w, h, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;
  const spark = (x, y, i) => `<g class="spark spark-${i}">${r(x, y + 2, 6, 2, '#ffd34d')}${r(x + 2, y, 2, 6, '#ffd34d')}</g>`;
  const EFFECT = {
    sleep: `<g class="zzz">${r(52, 2, 8, 2, '#fff')}${r(56, 4, 2, 2, '#fff')}${r(54, 6, 2, 2, '#fff')}${r(52, 8, 8, 2, '#fff')}</g>`,
    cheer: spark(4, 6, 1) + spark(54, 4, 2) + spark(28, 0, 3),
    tap: `<g class="heart">${r(50, 2, 4, 2, '#ff5c8a')}${r(58, 2, 4, 2, '#ff5c8a')}${r(50, 4, 12, 2, '#ff5c8a')}${r(52, 6, 8, 2, '#ff5c8a')}${r(54, 8, 4, 2, '#ff5c8a')}</g>`,
  };

  // Стадии: 0 Малыш (уменьшен к низу по центру), 1 Адепт (шарф цвета питомца + медальон), 2 Легенда (Адепт + корона + аура).
  const GOLD = '#ffd34d';
  const gear = (p) => `<g shape-rendering="crispEdges">${r(12, 38, 40, 4, p.a)}${r(12, 42, 8, 6, p.a)}${r(14, 38, 36, 1, '#ffffff55')}`
    + `${r(30, 46, 4, 4, GOLD)}${r(31, 47, 2, 2, '#fff3b0')}</g>`;
  const crown = `<g class="pet-crown" shape-rendering="crispEdges">${r(24, 0, 16, 2, GOLD)}${r(24, -4, 2, 4, GOLD)}${r(31, -6, 2, 6, GOLD)}${r(38, -4, 2, 4, GOLD)}</g>`;
  const aura = `<g class="pet-aura"><ellipse cx="32" cy="34" rx="30" ry="30" fill="${GOLD}" opacity="0.22"/></g>`;

  function render(id, state, stage = 0) {
    const k = ALIAS[id] || id;
    const pid = Object.prototype.hasOwnProperty.call(PET, k) ? k : 'kitten';
    const s = ALIAS[state] || state;
    const st = STATES.includes(s) ? s : 'idle';
    const sg = stage === 1 || stage === 2 ? stage : 0;
    const body = `<g class="pet-body"><g transform="scale(4)" shape-rendering="crispEdges">${sprite(PET[pid], st)}</g></g>`
      + (sg ? gear(PET[pid]) : '') + (sg === 2 ? crown : '') + (EFFECT[st] || '');
    return `<g class="pet pet-${pid} pet-${st} pet-stage-${sg}">${sg === 2 ? aura : ''}<rect x="12" y="61" width="40" height="2" fill="#00000026"/>`
      + (sg ? body : `<g transform="translate(6.4 12.8) scale(0.8)">${body}</g>`) + '</g>';
  }

  window.Pets = { render };
})();
