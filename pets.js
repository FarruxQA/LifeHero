// SVG-питомцы для LifeHero. Рисуются в квадрате 0..64 (пол на y = 62). Только константы, данных игрока нет.
// Pets.render(id, state) -> строка <g>. state: sleep | idle | happy | celebrate | cheer.
// Реакция на нажатие: app.js ставит класс .pet-tap на корневой <g>; скрытые элементы .react показывает style.css.
(function () {
  'use strict';
  const O = '#3b2a3f';
  const S = `stroke="${O}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"`;
  const STATES = ['sleep', 'idle', 'happy', 'celebrate', 'cheer'];
  const glad = (s) => s === 'happy' || s === 'celebrate' || s === 'cheer';

  function eyes(xs, y, r, s, col) {
    if (s === 'sleep') {
      return xs.map((x) => `<path d="M${x - r} ${y} q${r} ${r} ${2 * r} 0" fill="none" stroke="${O}" stroke-width="1.6" stroke-linecap="round"/>`).join('');
    }
    return '<g class="blink">' + xs.map((x) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.2}" fill="${col || O}"/><circle cx="${x + r * 0.35}" cy="${y - r * 0.45}" r="${r * 0.38}" fill="#fff"/>`).join('') + '</g>';
  }
  function mouth(cx, y, s) {
    return glad(s)
      ? `<path d="M${cx - 3.5} ${y} q3.5 6 7 0 z" fill="#c2455f" stroke="${O}" stroke-width="1.2" stroke-linejoin="round"/>`
      : `<path d="M${cx - 3} ${y} q1.5 2 3 0 q1.5 2 3 0" fill="none" stroke="${O}" stroke-width="1.3" stroke-linecap="round"/>`;
  }
  const cheeks = (y, s, dx = 14) => (glad(s) ? `<ellipse cx="${32 - dx}" cy="${y}" rx="3" ry="2" fill="#ff8fa3" opacity=".7"/><ellipse cx="${32 + dx}" cy="${y}" rx="3" ry="2" fill="#ff8fa3" opacity=".7"/>` : '');
  const sparkle = (x, y, k = 1, fill = '#ffd34d') => `<path transform="translate(${x} ${y}) scale(${k})" d="M0 -3 L1 -1 L3 0 L1 1 L0 3 L-1 1 L-3 0 L-1 -1Z" fill="${fill}" stroke="${O}" stroke-width=".6" stroke-linejoin="round"/>`;

  const PET = {
    kitten(s) {
      return `<g class="tail"><path d="M44 55 C58 55 58 40 50 37" fill="none" stroke="${O}" stroke-width="7.6" stroke-linecap="round"/><path d="M44 55 C58 55 58 40 50 37" fill="none" stroke="#f4a259" stroke-width="5" stroke-linecap="round"/></g>`
        + `<ellipse cx="32" cy="49" rx="13" ry="12" fill="#f7b267" ${S}/><ellipse cx="32" cy="52" rx="7" ry="8" fill="#fff3e2"/>`
        + `<ellipse cx="25" cy="59.5" rx="5" ry="3" fill="#fff3e2" ${S}/><ellipse cx="39" cy="59.5" rx="5" ry="3" fill="#fff3e2" ${S}/>`
        + `<path d="M17 24 L18 7 L29 16 Z M47 24 L46 7 L35 16 Z" fill="#f7b267" ${S}/><path d="M20 19 L20.5 12 L25 16 Z M44 19 L43.5 12 L39 16 Z" fill="#ff9db0"/>`
        + `<ellipse cx="32" cy="29" rx="16" ry="14" fill="#f7b267" ${S}/><path d="M28 16 l1 5 M32 15 v6 M36 16 l-1 5" stroke="#d9823b" stroke-width="1.6" stroke-linecap="round"/>`
        + '<ellipse cx="32" cy="35" rx="7" ry="5" fill="#fff3e2"/>' + eyes([25, 39], 28, 2.8, s)
        + '<path d="M30 32 h4 l-2 2.5 Z" fill="#e5637a"/>' + mouth(32, 36.5, s) + cheeks(33, s)
        + '<path d="M17 31 l-8 -2 M17 34 l-7 2 M47 31 l8 -2 M47 34 l7 2" stroke="#fff" stroke-width="1" stroke-linecap="round"/>'
        // маленький монитор
        + `<rect x="1" y="44" width="19" height="13" rx="2.5" fill="#cfd6e4" ${S}/><rect x="3.5" y="46.5" width="14" height="8" rx="1" fill="#2b3350"/>`
        + `<rect x="8" y="57" width="5" height="3" fill="#8b93a8" ${S}/>`
        + '<g class="screen-idle"><path d="M5.5 49 h5 M5.5 52 h8" stroke="#5ef0b0" stroke-width="1.2" stroke-linecap="round"/></g>'
        + '<g class="react react-wink"><path d="M5.5 49 q1.5 -2.2 3 0 M11.5 49 h3" stroke="#5ef0b0" stroke-width="1.2" fill="none" stroke-linecap="round"/><path d="M6 52 q4.5 3 9 0" stroke="#5ef0b0" stroke-width="1.2" fill="none" stroke-linecap="round"/></g>'
        + '<g class="react react-purr" fill="#ff5c8a"><text x="46" y="13" font-size="9">♪</text><text x="52" y="22" font-size="7">♪</text></g>';
    },
    cyberowl(s) {
      const awake = s !== 'sleep';
      return `<path d="M26 60 h-3 M26 60 h3 M38 60 h-3 M38 60 h3" stroke="#ffb43a" stroke-width="2.4" stroke-linecap="round"/>`
        + `<ellipse cx="32" cy="42" rx="17" ry="19" fill="#8a7bd8" ${S}/><ellipse cx="32" cy="47" rx="10" ry="12" fill="#ece8ff"/>`
        + '<path d="M27 44 q5 3 10 0 M27 51 q5 3 10 0" fill="none" stroke="#b9aef0" stroke-width="1.4" stroke-linecap="round"/>'
        + `<path d="M16 37 Q8 49 16 58 Q21 49 20 39 Z M48 37 Q56 49 48 58 Q43 49 44 39 Z" fill="#6d5bd0" ${S}/>`
        + `<path d="M17 25 L14 10 L27 19 Z M47 25 L50 10 L37 19 Z" fill="#6d5bd0" ${S}/>`
        + `<ellipse cx="32" cy="27" rx="17" ry="14" fill="#8a7bd8" ${S}/>`
        + `<rect class="visor" x="13" y="19" width="38" height="14" rx="7" fill="${awake ? '#34d6ea' : '#6b7694'}" ${S}/>`
        + (awake ? '<circle cx="24" cy="26" r="5" fill="#fff"/><circle cx="40" cy="26" r="5" fill="#fff"/>' : '')
        + eyes([24, 40], 26, 2.6, s)
        + `<path d="M29.5 33.5 h5 l-2.5 5 Z" fill="#ffb43a" ${S}/>` + cheeks(35, s, 15)
        + '<rect class="react react-scan" x="14" y="20" width="3" height="12" rx="1.5" fill="#fff"/>';
    },
    firefox(s) {
      return `<g class="tail"><path d="M44 57 C64 59 68 36 54 31 C56 41 48 46 40 47 Z" fill="#f08a3c" ${S}/><path d="M54 31 C58 33 61 38 59 44 C56 40 54 36 54 31 Z" fill="#fff"/>`
        + '<g class="flame"><path d="M55 33 C49 28 52 22 54 15 C59 20 63 27 59 33 Z" fill="#ff5a1f"/><path d="M55 33 C52 30 54 26 55 22 C58 26 59 30 57 33 Z" fill="#ffd34d"/></g></g>'
        + `<ellipse cx="32" cy="50" rx="12" ry="11" fill="#f08a3c" ${S}/><ellipse cx="32" cy="53" rx="6" ry="8" fill="#fff"/>`
        + `<ellipse cx="26" cy="60" rx="4.5" ry="2.8" fill="#6b3a1e" ${S}/><ellipse cx="38" cy="60" rx="4.5" ry="2.8" fill="#6b3a1e" ${S}/>`
        + `<path d="M16 26 L13 7 L27 19 Z M48 26 L51 7 L37 19 Z" fill="#f08a3c" ${S}/><path d="M17 21 L16 13 L23 19 Z M47 21 L48 13 L41 19 Z" fill="#5b2a14"/>`
        + `<path d="M15 30 Q15 19 32 19 Q49 19 49 30 Q45 43 32 43 Q19 43 15 30 Z" fill="#f08a3c" ${S}/>`
        + '<path d="M16 32 Q24 38 32 36 Q40 38 48 32 Q45 43 32 43 Q19 43 16 32 Z" fill="#fff"/>'
        + eyes([25, 39], 29, 2.6, s) + `<ellipse cx="32" cy="36.5" rx="2.4" ry="1.8" fill="${O}"/>` + mouth(32, 39, s) + cheeks(34, s, 15)
        + '<g class="react react-sparks">' + sparkle(10, 18, 1.4, '#ffd34d') + sparkle(54, 14, 1.2, '#ff7a3c') + sparkle(6, 40, 1, '#ffd34d') + sparkle(58, 52, 1.1, '#ffd34d') + '</g>';
    },
    robodog(s) {
      return `<g class="tail"><path d="M43 50 L52 43" stroke="${O}" stroke-width="6.6" stroke-linecap="round"/><path d="M43 50 L52 43" stroke="#7c92ad" stroke-width="4" stroke-linecap="round"/></g>`
        + `<rect x="20" y="40" width="24" height="19" rx="6" fill="#9fb4cc" ${S}/><rect x="26" y="44" width="12" height="9" rx="2" fill="#dce7f3" stroke="${O}" stroke-width="1.2"/><circle cx="32" cy="48.5" r="2" fill="#ff5470"/>`
        + `<rect x="21" y="56" width="9" height="6" rx="3" fill="#7c92ad" ${S}/><rect x="34" y="56" width="9" height="6" rx="3" fill="#7c92ad" ${S}/>`
        + `<rect x="7" y="17" width="9" height="17" rx="4.5" fill="#5f7590" ${S}/><rect x="48" y="17" width="9" height="17" rx="4.5" fill="#5f7590" ${S}/>`
        + `<rect x="14" y="14" width="36" height="27" rx="9" fill="#b8c9dc" ${S}/>`
        + `<rect x="22" y="38" width="20" height="5" rx="2" fill="#ff5470" ${S}/><circle cx="32" cy="44.5" r="2" fill="#ffd34d" stroke="${O}" stroke-width="1"/>`
        + '<g class="antenna"><path d="M32 14 L32 7" stroke="' + O + '" stroke-width="2" stroke-linecap="round"/><circle cx="32" cy="5.5" r="3" fill="#ff5470" ' + S + '/></g>'
        + eyes([24, 40], 24, 3.2, s, '#1d3b5a')
        + `<rect x="24" y="28" width="16" height="9" rx="4" fill="#dce7f3" ${S}/><ellipse cx="32" cy="30" rx="3" ry="2" fill="${O}"/>` + mouth(32, 33.5, s) + cheeks(27, s, 17)
        + `<g class="react react-coin"><circle cx="52" cy="11" r="6" fill="#ffd34d" ${S}/><path d="M52 7 v8 M49.5 9 h5 M49.5 13 h5" stroke="#b78900" stroke-width="1.1" stroke-linecap="round"/></g>`;
    },
    focusdragon(s) {
      return `<g class="tail"><path d="M44 56 C58 58 61 46 54 41" fill="none" stroke="${O}" stroke-width="8.6" stroke-linecap="round"/><path d="M44 56 C58 58 61 46 54 41" fill="none" stroke="#5fd08f" stroke-width="6" stroke-linecap="round"/><path d="M53 36 L57 42 L50 42 Z" fill="#ffd34d" ${S}/></g>`
        + `<path class="wing wing-l" d="M19 40 L4 27 L8 41 L2 46 L15 48 Z" fill="#3aa876" ${S}/><path class="wing wing-r" d="M45 40 L60 27 L56 41 L62 46 L49 48 Z" fill="#3aa876" ${S}/>`
        + `<ellipse cx="32" cy="49" rx="13" ry="12.5" fill="#5fd08f" ${S}/><ellipse cx="32" cy="52" rx="7" ry="9" fill="#ffe9a8"/><path d="M27 48 h10 M27 52 h10 M28 56 h8" stroke="#e8c870" stroke-width="1.1" stroke-linecap="round"/>`
        + `<ellipse cx="25" cy="60" rx="5" ry="2.8" fill="#4bb87b" ${S}/><ellipse cx="39" cy="60" rx="5" ry="2.8" fill="#4bb87b" ${S}/>`
        + `<path d="M21 19 L18 7 L28 15 Z M43 19 L46 7 L36 15 Z" fill="#ffd34d" ${S}/>`
        + `<ellipse cx="32" cy="28" rx="15" ry="13" fill="#5fd08f" ${S}/><path d="M29 15 L32 10 L35 15 Z" fill="#ffd34d" ${S}/>`
        + `<ellipse cx="32" cy="34" rx="8.5" ry="5.5" fill="#8be6b0"/><circle cx="29" cy="32.5" r=".9" fill="${O}"/><circle cx="35" cy="32.5" r=".9" fill="${O}"/>`
        + eyes([24.5, 39.5], 26, 2.8, s) + mouth(32, 36, s) + cheeks(31, s, 15)
        + '<g class="react react-flame"><path d="M32 37 C23 41 25 50 32 56 C39 50 41 41 32 37 Z" fill="#ff5a1f"/><path d="M32 41 C28 44 29 49 32 52 C35 49 36 44 32 41 Z" fill="#ffd34d"/></g>';
    },
    axolotl(s) {
      const gill = (cx, cy, rot, side) => `<ellipse cx="${cx}" cy="${cy}" rx="7" ry="2.4" transform="rotate(${rot} ${cx} ${cy})" fill="#ff7aa8" ${side}/>`;
      return `<g class="tail"><path d="M44 55 C58 57 61 45 55 38 C53 46 48 49 42 48 Z" fill="#ffc2da" ${S}/></g>`
        + `<g class="gills gills-l">${gill(12, 22, -28, S)}${gill(9, 29, 0, S)}${gill(12, 36, 28, S)}</g><g class="gills gills-r">${gill(52, 22, 28, S)}${gill(55, 29, 0, S)}${gill(52, 36, -28, S)}</g>`
        + `<ellipse cx="32" cy="49" rx="13" ry="11" fill="#ffb8d4" ${S}/><ellipse cx="32" cy="53" rx="7" ry="6" fill="#ffe0ec"/>`
        + `<ellipse cx="22" cy="59" rx="4.5" ry="3" fill="#ffb8d4" ${S}/><ellipse cx="42" cy="59" rx="4.5" ry="3" fill="#ffb8d4" ${S}/>`
        + `<ellipse cx="32" cy="30" rx="17" ry="14" fill="#ffb8d4" ${S}/><ellipse cx="19" cy="34" rx="3.4" ry="2.2" fill="#ff8fb3" opacity=".8"/><ellipse cx="45" cy="34" rx="3.4" ry="2.2" fill="#ff8fb3" opacity=".8"/>`
        + eyes([24, 40], 29, 2.2, s) + `<path d="M26 35 q6 ${glad(s) ? 7 : 4.5} 12 0" fill="${glad(s) ? '#c2455f' : 'none'}" stroke="${O}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>`
        + '<g class="stars">' + sparkle(8, 10, 1.3) + sparkle(56, 8, 1.1) + sparkle(59, 50, 1.2) + sparkle(5, 52, 1) + '</g>'
        + '<g class="react react-wave">' + [[10, 8], [20, 3], [32, 1], [44, 3], [54, 8]].map(([x, y]) => sparkle(x, y, 1.3, '#fff2a8')).join('') + '</g>';
    },
  };

  function render(id, state) {
    const pid = Object.prototype.hasOwnProperty.call(PET, id) ? id : 'kitten';
    const st = STATES.includes(state) ? state : 'idle';
    const extra = (st === 'celebrate' || st === 'cheer') && pid !== 'axolotl'
      ? '<g class="stars">' + sparkle(8, 12, 1.2) + sparkle(57, 10, 1.2) + sparkle(32, 3, 1) + '</g>' : '';
    const zzz = st === 'sleep' ? `<text class="zzz" x="47" y="14" font-size="10" font-weight="700" fill="#fff" stroke="${O}" stroke-width=".6" paint-order="stroke">z</text>` : '';
    return `<g class="pet pet-${pid} pet-${st}"><ellipse cx="32" cy="62" rx="19" ry="2.6" fill="#00000026"/>${PET[pid](st)}${extra}${zzz}</g>`;
  }

  window.Pets = { render };
})();
