// Сцена героя: фон, герой одного из стилей, активный питомец.
// Всё, что вставляется в SVG, приходит из проверенных списков (parseState) или констант.
(function () {
  'use strict';
  const BG = {
    day: ['#8ec5ff', '#dff0ff', '#6bbf59'],
    night: ['#10163a', '#3b2a63', '#232838'],
    forest: ['#7fc8a9', '#d5f0d0', '#2f6b3a'],
    space: ['#03040c', '#1c1147', '#3a3f55'],
  };
  const FIGURE = { slim: 20, standard: 24, broad: 30 };   // половина ширины плеч

  // Причёски «Классики»: задний слой (за головой) и передний (чёлка).
  function hair(style, color) {
    const front = {
      short: 'M86 86 Q86 48 122 50 Q158 52 154 90 Q142 68 126 72 Q102 78 86 86 Z',
      long: 'M86 92 Q84 48 122 50 Q160 52 154 94 Q146 66 120 70 Q98 72 86 92 Z',
      bun: 'M88 82 Q90 52 122 52 Q154 54 152 84 Q138 66 120 68 Q102 68 88 82 Z',
      spiky: 'M86 88 L90 60 L100 70 L104 46 L116 64 L124 40 L132 62 L144 48 L146 70 L156 62 L154 90 Q140 70 120 72 Q100 74 86 88 Z',
    }[style];
    const back = {
      long: `<path d="M84 80 Q78 130 92 140 L104 118 Q96 96 98 80 Z M156 80 Q162 130 148 140 L136 118 Q144 96 142 80 Z" fill="${color}"/>`,
      bun: `<circle cx="120" cy="44" r="13" fill="${color}"/>`,
    }[style] || '';
    return { back, front: `<path d="${front}" fill="${color}"/>` };
  }

  function pet(id, state) {
    if (!window.Pets) return '';
    return `<g class="pet-slot" transform="translate(6 204)" role="button" tabindex="0" aria-label="Питомец. Погладить">${window.Pets.render(id, state)}</g>`;
  }

  // opts: { equipped, shop, look, classes, pet, petState }
  function render({ stats, levels }, opts) {
    const { equipped, shop, look, classes } = opts;
    const worn = (slot) => shop.find((i) => i.id === equipped[slot]);
    const body = stats['спорт'].level, mind = stats['учеба'].level, craft = stats['код'].level;
    const bgName = worn('bg')?.value || 'day';
    const [top, bottom, ground] = BG[bgName];
    const shirt = look.outfit, skin = look.skin;
    const belt = classes.find((c) => c.id === look.cls).color;
    const cape = worn('cape')?.value, wings = worn('wings')?.value, visor = worn('face')?.value, bolt = worn('aura')?.value;
    const buff = Math.min(body - 1, 10);            // ширина плеч растёт с «Телом»
    const half = (FIGURE[look.figure] || 24) + buff * 1.6, arm = 11 + buff * 0.8;
    const l = 120 - half, r = 120 + half;
    const stars = bgName === 'night' || bgName === 'space'
      ? [[30, 30], [70, 62], [190, 26], [212, 80], [150, 48], [44, 108], [105, 20]]
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#fff"/>`).join('') : '';
    const end = () => {
      parts.push('</g></g>', pet(opts.pet, opts.petState));
      return `<svg viewBox="0 0 240 270" role="group" aria-label="Твой персонаж и питомец">${parts.join('')}</svg>`;
    };

    const parts = [
      `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>`,
      `<rect width="240" height="270" fill="url(#sky)"/>${stars}<ellipse cx="120" cy="272" rx="170" ry="38" fill="${ground}"/>`,
    ];
    if (craft >= 8) parts.push('<circle class="aura" cx="120" cy="140" r="98" fill="#ffd34d" opacity=".28"/>');
    if (bolt) parts.push(`<circle class="bolt" cx="120" cy="150" r="92" fill="none" stroke="${bolt}" stroke-width="4" stroke-dasharray="14 10"/>`);
    parts.push('<g class="breathe"><g class="hop">');

    // Пиксели: герой из клеток (pixel.js), все настройки Студии работают.
    if (look.style === 'pixel' && window.Pixel) {
      parts.push(window.Pixel.hero({ look, belt, levels, body, mind, craft, worn: { cape, wings, visor } }));
      return end();
    }
    // 3D: готовый рендер KayKit из Blender для класса героя. cls проверен по списку в logic.js.
    if (look.style === '3d') {
      if (wings) parts.push(`<g class="wings" fill="${wings}" opacity=".9"><path d="M108 120 Q40 70 34 150 Q70 130 108 148 Z"/><path d="M132 120 Q200 70 206 150 Q170 130 132 148 Z"/></g>`);
      parts.push(`<image href="img/3d/${look.cls}.webp" x="20" y="38" width="200" height="225"/>`);
      if (levels >= 56) parts.push('<path d="M100 44 L104 16 L115 32 L124 10 L133 32 L144 16 L148 44 Z" fill="#ffd43b" stroke="#b78900" stroke-width="2"/>');
      return end();
    }

    if (wings) parts.push(`<g class="wings" fill="${wings}" opacity=".9"><path d="M108 140 Q40 90 34 170 Q70 150 108 168 Z"/><path d="M132 140 Q200 90 206 170 Q170 150 132 168 Z"/></g>`);
    if (cape) parts.push(`<path d="M${l + 6} 126 L${l - 26} 226 Q120 244 ${r + 26} 226 L${r - 6} 126 Z" fill="${cape}"/>`);
    // ноги и обувь
    parts.push('<path d="M106 190 L102 242 M134 190 L138 242" stroke="#2b3350" stroke-width="17" stroke-linecap="round"/>',
      '<ellipse cx="98" cy="248" rx="15" ry="7" fill="#15161c"/><ellipse cx="142" cy="248" rx="15" ry="7" fill="#15161c"/>');
    // руки
    parts.push(`<path d="M${l + 4} 134 Q${l - 16} 164 ${l - 10} 188 M${r - 4} 134 Q${r + 16} 164 ${r + 10} 188" stroke="${skin}" stroke-width="${arm}" stroke-linecap="round" fill="none"/>`);
    // туловище и пояс цвета класса
    parts.push(`<path d="M${l} 132 Q120 112 ${r} 132 L138 196 Q120 202 102 196 Z" fill="${shirt}" stroke="#00000030" stroke-width="2"/>`,
      `<path d="M104 186 L136 186 L137 194 L103 194 Z" fill="${belt}"/>`);

    // голова: в стилях DiceBear рисует библиотека, остальное тело — наше
    const dice = look.style !== 'classic' && window.Heads ? window.Heads.svg(look.style, look) : null;
    if (dice) {
      const box = look.style === 'peeps' ? 'x="58" y="26" width="124" height="124"' : 'x="66" y="30" width="108" height="108"';
      // У Open Peeps в рисунке есть плечи: обрезаем по шею, тело рисуем своё.
      const head = dice.replace('<svg ', `<svg ${box} `);
      parts.push(look.style === 'peeps' ? `<clipPath id="neck"><rect width="240" height="136"/></clipPath><g clip-path="url(#neck)">${head}</g>` : head);
    } else {
      const h = hair(look.hairStyle, look.hair);
      parts.push(h.back, `<circle cx="120" cy="88" r="34" fill="${skin}"/>`, h.front,
        '<g class="eyes"><circle cx="108" cy="90" r="3.6" fill="#20222c"/><circle cx="133" cy="90" r="3.6" fill="#20222c"/></g>',
        levels >= 6 ? '<path d="M106 103 Q120 117 135 103" stroke="#8a3b2b" stroke-width="3" fill="none" stroke-linecap="round"/>'
          : '<path d="M110 105 Q120 111 131 105" stroke="#8a3b2b" stroke-width="3" fill="none" stroke-linecap="round"/>');
      // Вещи на голове подогнаны под классическую голову; у голов DiceBear свои черты.
      if (visor) parts.push(`<rect class="visor" x="96" y="83" width="49" height="13" rx="6" fill="${visor}"/>`);
      else if (mind >= 3) parts.push('<g stroke="#1b1d26" stroke-width="2.4" fill="#bfe3ff40"><circle cx="108" cy="90" r="9"/><circle cx="133" cy="90" r="9"/><path d="M117 89 h7"/></g>');
      if (mind >= 6) parts.push('<path d="M82 60 L120 42 L158 60 L120 76 Z" fill="#171923"/><path d="M155 60 v24" stroke="#ffcf33" stroke-width="3"/><circle cx="155" cy="86" r="4" fill="#ffcf33"/>');
      if (craft >= 3) parts.push('<path d="M85 90 Q82 44 120 44 Q158 44 155 90" stroke="#ff5c8a" stroke-width="6" fill="none"/><rect x="78" y="80" width="13" height="24" rx="6" fill="#ff5c8a"/><rect x="149" y="80" width="13" height="24" rx="6" fill="#ff5c8a"/>');
    }
    // Мастерство: ноутбук с 5 уровня
    if (craft >= 5) parts.push('<rect x="94" y="160" width="52" height="33" rx="4" fill="#cfd6e4" stroke="#656d80" stroke-width="2"/><text x="120" y="182" font-size="15" text-anchor="middle" fill="#3e4a66" font-family="monospace">&lt;/&gt;</text>');
    // Звание: медаль, корона
    if (levels >= 16) parts.push('<circle cx="120" cy="146" r="8" fill="#ffcf33" stroke="#b78900" stroke-width="2"/>');
    if (levels >= 56) parts.push('<path d="M96 50 L100 22 L111 38 L120 16 L129 38 L140 22 L144 50 Z" fill="#ffd43b" stroke="#b78900" stroke-width="2"/>');
    // Тело: гантель с 4 уровня
    if (body >= 4) parts.push(`<g transform="translate(${l - 10} 190)"><rect x="-17" y="-3" width="34" height="6" fill="#777e8c"/><rect x="-22" y="-11" width="8" height="22" rx="2" fill="#30343f"/><rect x="14" y="-11" width="8" height="22" rx="2" fill="#30343f"/></g>`);
    return end();
  }
  window.Avatar = { render };
})();
