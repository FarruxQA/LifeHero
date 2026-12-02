// Персонаж рисуется из уровней: каждая характеристика меняет свою часть тела.
(function () {
  'use strict';
  const BG = {
    day: ['#8ec5ff', '#dff0ff', '#6bbf59'],
    night: ['#10163a', '#3b2a63', '#232838'],
    forest: ['#7fc8a9', '#d5f0d0', '#2f6b3a'],
    space: ['#03040c', '#1c1147', '#3a3f55'],
  };
  const PET = (item) => (item ? `<text class="pet" x="188" y="238" font-size="38" text-anchor="middle">${item.value}</text>` : '');

  // Котёнок бесплатный: спит, пока сегодня нет дел, и просыпается после первой записи.
  function kitten(awake) {
    const line = 'stroke="#7a4a2a" stroke-width="1.6"';
    const eyes = awake
      ? '<g class="eyes"><ellipse cx="-8" cy="-34" rx="4.2" ry="5.2" fill="#2b2230"/><ellipse cx="8" cy="-34" rx="4.2" ry="5.2" fill="#2b2230"/><circle cx="-6.6" cy="-36" r="1.6" fill="#fff"/><circle cx="9.4" cy="-36" r="1.6" fill="#fff"/></g>'
      : '<path d="M-13 -34 q5 5 10 0 M3 -34 q5 5 10 0" fill="none" stroke="#2b2230" stroke-width="2" stroke-linecap="round"/><text class="zzz" x="21" y="-52" font-size="14" font-weight="700" fill="#fff" stroke="#3b4470" stroke-width=".6">z</text>';
    return `<g transform="translate(40 258)"><g class="kitten" role="button" tabindex="0" aria-label="${awake ? 'Погладить котёнка' : 'Котёнок спит. Погладить'}">`
      + '<ellipse cx="0" cy="0" rx="25" ry="5" fill="#00000028"/>'
      + '<path class="tail" d="M13 -7 C33 -5 33 -24 25 -29" fill="none" stroke="#f4a259" stroke-width="7" stroke-linecap="round"/>'
      + `<path d="M-15 -2 C-20 -26 -8 -28 0 -28 C8 -28 20 -26 15 -2 Q0 3 -15 -2 Z" fill="#f7b267" ${line}/>`
      + '<ellipse cx="0" cy="-10" rx="8" ry="10" fill="#fff3e2"/>'
      + `<ellipse cx="-7" cy="-1.5" rx="6" ry="4" fill="#fff3e2" ${line}/><ellipse cx="7" cy="-1.5" rx="6" ry="4" fill="#fff3e2" ${line}/>`
      + `<path d="M-19 -40 L-18 -59 L-5 -51 Z M19 -40 L18 -59 L5 -51 Z" fill="#f7b267" stroke-linejoin="round" ${line}/>`
      + '<path d="M-15.5 -46 L-15 -54 L-9 -50 Z M15.5 -46 L15 -54 L9 -50 Z" fill="#ff9db0"/>'
      + `<ellipse cx="0" cy="-35" rx="21" ry="17" fill="#f7b267" ${line}/>`
      + '<path d="M-5 -51 l1.5 6 M0 -52 v7 M5 -51 l-1.5 6" stroke="#d9823b" stroke-width="2" stroke-linecap="round"/>'
      + '<ellipse cx="0" cy="-26.5" rx="9" ry="6" fill="#fff3e2"/>'
      + eyes
      + '<ellipse cx="-14" cy="-27" rx="3.6" ry="2.2" fill="#ff8fa3" opacity=".6"/><ellipse cx="14" cy="-27" rx="3.6" ry="2.2" fill="#ff8fa3" opacity=".6"/>'
      + '<path d="M-2.4 -29.5 h4.8 L0 -26.8 Z" fill="#e5637a"/><path d="M0 -26.8 q-1 3.6 -4.2 2 M0 -26.8 q1 3.6 4.2 2" fill="none" stroke="#7a4a2a" stroke-width="1.3" stroke-linecap="round"/>'
      + '<path d="M-17 -30 l-11 -2 M-17 -26 l-10 2 M17 -30 l11 -2 M17 -26 l10 2" stroke="#fff" stroke-width="1" stroke-linecap="round"/>'
      + '<g class="hearts" fill="#ff5c8a" font-size="15"><text x="-24" y="-52">♥</text><text x="8" y="-62">♥</text><text x="22" y="-46">♥</text></g>'
      + '</g></g>';
  }

  // look приходит только из проверенных списков LOOK (parseState), поэтому его можно вставлять в SVG.
  function render({ stats, levels, today }, equipped, shop, look, classes) {
    const worn = (slot) => shop.find((i) => i.id === equipped[slot]);
    const body = stats['спорт'].level, mind = stats['учеба'].level, craft = stats['код'].level;
    const bgName = worn('bg')?.value || 'day';
    const [top, bottom, ground] = BG[bgName];
    const shirt = look.outfit, skin = look.skin;
    const belt = classes.find((c) => c.id === look.cls).color;
    const cape = worn('cape')?.value, wings = worn('wings')?.value, visor = worn('face')?.value, bolt = worn('aura')?.value;
    const buff = Math.min(body - 1, 10);            // ширина плеч растёт с «Телом»
    const half = 24 + buff * 1.6, arm = 11 + buff * 0.8;
    const l = 120 - half, r = 120 + half;
    const stars = bgName === 'night' || bgName === 'space'
      ? [[30, 30], [70, 62], [190, 26], [212, 80], [150, 48], [44, 108], [105, 20]]
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#fff"/>`).join('') : '';

    const parts = [
      `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>`,
      `<rect width="240" height="270" fill="url(#sky)"/>${stars}<ellipse cx="120" cy="272" rx="170" ry="38" fill="${ground}"/>`,
    ];
    if (craft >= 8) parts.push('<circle class="aura" cx="120" cy="140" r="98" fill="#ffd34d" opacity=".28"/>');
    if (bolt) parts.push(`<circle class="bolt" cx="120" cy="150" r="92" fill="none" stroke="${bolt}" stroke-width="4" stroke-dasharray="14 10"/>`);
    parts.push('<g class="breathe"><g class="hop">');
    // 3D: готовый рендер KayKit из Blender для класса героя. cls проверен по списку в logic.js.
    if (look.style === '3d') {
      if (wings) parts.push(`<g class="wings" fill="${wings}" opacity=".9"><path d="M108 120 Q40 70 34 150 Q70 130 108 148 Z"/><path d="M132 120 Q200 70 206 150 Q170 130 132 148 Z"/></g>`);
      parts.push(`<image href="img/3d/${look.cls}.webp" x="20" y="38" width="200" height="225"/>`);
      if (levels >= 56) parts.push('<path d="M100 44 L104 16 L115 32 L124 10 L133 32 L144 16 L148 44 Z" fill="#ffd43b" stroke="#b78900" stroke-width="2"/>');
      parts.push('</g></g>', PET(worn('pet')), kitten(Object.keys(today).length > 0));
      return `<svg viewBox="0 0 240 270" role="group" aria-label="Твой персонаж и котёнок">${parts.join('')}</svg>`;
    }
    if (wings) parts.push(`<g class="wings" fill="${wings}" opacity=".9"><path d="M108 140 Q40 90 34 170 Q70 150 108 168 Z"/><path d="M132 140 Q200 90 206 170 Q170 150 132 168 Z"/></g>`);
    if (cape) parts.push(`<path d="M${l + 6} 126 L${l - 26} 226 Q120 244 ${r + 26} 226 L${r - 6} 126 Z" fill="${cape}"/>`);
    // ноги и обувь
    parts.push('<path d="M106 190 L102 242 M134 190 L138 242" stroke="#2b3350" stroke-width="17" stroke-linecap="round"/>',
      '<ellipse cx="98" cy="248" rx="15" ry="7" fill="#15161c"/><ellipse cx="142" cy="248" rx="15" ry="7" fill="#15161c"/>');
    // руки
    parts.push(`<path d="M${l + 4} 134 Q${l - 16} 164 ${l - 10} 188 M${r - 4} 134 Q${r + 16} 164 ${r + 10} 188" stroke="${skin}" stroke-width="${arm}" stroke-linecap="round" fill="none"/>`);
    // туловище
    parts.push(`<path d="M${l} 132 Q120 112 ${r} 132 L138 196 Q120 202 102 196 Z" fill="${shirt}" stroke="#00000030" stroke-width="2"/>`,
      `<path d="M104 186 L136 186 L137 194 L103 194 Z" fill="${belt}"/>`); // пояс цвета класса
    // голова: в стилях DiceBear рисует библиотека, остальное тело — наше
    const dice = look.style !== 'classic' && window.Heads ? window.Heads.svg(look.style, look) : null;
    if (dice) {
      const box = look.style === 'peeps' ? 'x="58" y="26" width="124" height="124"' : 'x="66" y="30" width="108" height="108"';
      // У Open Peeps в рисунке есть плечи: обрезаем по шею, тело рисуем своё.
      const head = dice.replace('<svg ', `<svg ${box} `);
      parts.push(look.style === 'peeps' ? `<clipPath id="neck"><rect width="240" height="136"/></clipPath><g clip-path="url(#neck)">${head}</g>` : head);
    } else parts.push(`<circle cx="120" cy="88" r="34" fill="${skin}"/>`,
      `<path d="M86 86 Q86 48 122 50 Q158 52 154 90 Q142 68 126 72 Q102 78 86 86 Z" fill="${look.hair}"/>`,
      '<g class="eyes"><circle cx="108" cy="90" r="3.6" fill="#20222c"/><circle cx="133" cy="90" r="3.6" fill="#20222c"/></g>',
      levels >= 6 ? '<path d="M106 103 Q120 117 135 103" stroke="#8a3b2b" stroke-width="3" fill="none" stroke-linecap="round"/>'
        : '<path d="M110 105 Q120 111 131 105" stroke="#8a3b2b" stroke-width="3" fill="none" stroke-linecap="round"/>');
    // Знания: очки с 3 уровня, шапочка выпускника с 6
    // Вещи на голове подогнаны под классическую голову; у голов DiceBear свои черты.
    if (dice) { /* без очков, шапки и наушников */ } else if (visor) parts.push(`<rect class="visor" x="96" y="83" width="49" height="13" rx="6" fill="${visor}"/>`);
    else if (mind >= 3) parts.push('<g stroke="#1b1d26" stroke-width="2.4" fill="#bfe3ff40"><circle cx="108" cy="90" r="9"/><circle cx="133" cy="90" r="9"/><path d="M117 89 h7"/></g>');
    if (!dice && mind >= 6) parts.push('<path d="M82 60 L120 42 L158 60 L120 76 Z" fill="#171923"/><path d="M155 60 v24" stroke="#ffcf33" stroke-width="3"/><circle cx="155" cy="86" r="4" fill="#ffcf33"/>');
    // Мастерство: наушники с 3 уровня, ноутбук с 5
    if (!dice && craft >= 3) parts.push('<path d="M85 90 Q82 44 120 44 Q158 44 155 90" stroke="#ff5c8a" stroke-width="6" fill="none"/><rect x="78" y="80" width="13" height="24" rx="6" fill="#ff5c8a"/><rect x="149" y="80" width="13" height="24" rx="6" fill="#ff5c8a"/>');
    if (craft >= 5) parts.push('<rect x="94" y="160" width="52" height="33" rx="4" fill="#cfd6e4" stroke="#656d80" stroke-width="2"/><text x="120" y="182" font-size="15" text-anchor="middle" fill="#3e4a66" font-family="monospace">&lt;/&gt;</text>');
    // Звание: пояс, медаль, корона
    if (levels >= 16) parts.push('<circle cx="120" cy="146" r="8" fill="#ffcf33" stroke="#b78900" stroke-width="2"/>');
    if (levels >= 56) parts.push('<path d="M96 50 L100 22 L111 38 L120 16 L129 38 L140 22 L144 50 Z" fill="#ffd43b" stroke="#b78900" stroke-width="2"/>');
    // Тело: гантель с 4 уровня
    if (body >= 4) parts.push(`<g transform="translate(${l - 10} 190)"><rect x="-17" y="-3" width="34" height="6" fill="#777e8c"/><rect x="-22" y="-11" width="8" height="22" rx="2" fill="#30343f"/><rect x="14" y="-11" width="8" height="22" rx="2" fill="#30343f"/></g>`);
    parts.push('</g></g>', PET(worn('pet')), kitten(Object.keys(today).length > 0));
    return `<svg viewBox="0 0 240 270" role="group" aria-label="Твой персонаж и котёнок">${parts.join('')}</svg>`;
  }
  window.Avatar = { render };
})();
