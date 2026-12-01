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

  function render({ stats, levels }, equipped, shop) {
    const worn = (slot) => shop.find((i) => i.id === equipped[slot]);
    const body = stats['спорт'].level, mind = stats['учеба'].level, craft = stats['код'].level;
    const bgName = worn('bg')?.value || 'day';
    const [top, bottom, ground] = BG[bgName];
    const shirt = worn('shirt')?.value || '#3e7bfa';
    const cape = worn('cape')?.value;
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
    parts.push('<g class="breathe">');
    if (cape) parts.push(`<path d="M${l + 6} 126 L${l - 26} 226 Q120 244 ${r + 26} 226 L${r - 6} 126 Z" fill="${cape}"/>`);
    // ноги и обувь
    parts.push('<path d="M106 190 L102 242 M134 190 L138 242" stroke="#2b3350" stroke-width="17" stroke-linecap="round"/>',
      '<ellipse cx="98" cy="248" rx="15" ry="7" fill="#15161c"/><ellipse cx="142" cy="248" rx="15" ry="7" fill="#15161c"/>');
    // руки
    parts.push(`<path d="M${l + 4} 134 Q${l - 16} 164 ${l - 10} 188 M${r - 4} 134 Q${r + 16} 164 ${r + 10} 188" stroke="#f0bd93" stroke-width="${arm}" stroke-linecap="round" fill="none"/>`);
    // туловище
    parts.push(`<path d="M${l} 132 Q120 112 ${r} 132 L138 196 Q120 202 102 196 Z" fill="${shirt}" stroke="#00000030" stroke-width="2"/>`);
    // голова
    parts.push('<circle cx="120" cy="88" r="34" fill="#f6cba5"/>',
      '<path d="M86 86 Q86 48 122 50 Q158 52 154 90 Q142 68 126 72 Q102 78 86 86 Z" fill="#4a2f22"/>',
      '<g class="eyes"><circle cx="108" cy="90" r="3.6" fill="#20222c"/><circle cx="133" cy="90" r="3.6" fill="#20222c"/></g>',
      levels >= 6 ? '<path d="M106 103 Q120 117 135 103" stroke="#8a3b2b" stroke-width="3" fill="none" stroke-linecap="round"/>'
        : '<path d="M110 105 Q120 111 131 105" stroke="#8a3b2b" stroke-width="3" fill="none" stroke-linecap="round"/>');
    // Знания: очки с 3 уровня, шапочка выпускника с 6
    if (mind >= 3) parts.push('<g stroke="#1b1d26" stroke-width="2.4" fill="#bfe3ff40"><circle cx="108" cy="90" r="9"/><circle cx="133" cy="90" r="9"/><path d="M117 89 h7"/></g>');
    if (mind >= 6) parts.push('<path d="M82 60 L120 42 L158 60 L120 76 Z" fill="#171923"/><path d="M155 60 v24" stroke="#ffcf33" stroke-width="3"/><circle cx="155" cy="86" r="4" fill="#ffcf33"/>');
    // Мастерство: наушники с 3 уровня, ноутбук с 5
    if (craft >= 3) parts.push('<path d="M85 90 Q82 44 120 44 Q158 44 155 90" stroke="#ff5c8a" stroke-width="6" fill="none"/><rect x="78" y="80" width="13" height="24" rx="6" fill="#ff5c8a"/><rect x="149" y="80" width="13" height="24" rx="6" fill="#ff5c8a"/>');
    if (craft >= 5) parts.push('<rect x="94" y="160" width="52" height="33" rx="4" fill="#cfd6e4" stroke="#656d80" stroke-width="2"/><text x="120" y="182" font-size="15" text-anchor="middle" fill="#3e4a66" font-family="monospace">&lt;/&gt;</text>');
    // Звание: пояс, медаль, корона
    if (levels >= 16) parts.push('<circle cx="120" cy="146" r="8" fill="#ffcf33" stroke="#b78900" stroke-width="2"/>');
    if (levels >= 56) parts.push('<path d="M96 50 L100 22 L111 38 L120 16 L129 38 L140 22 L144 50 Z" fill="#ffd43b" stroke="#b78900" stroke-width="2"/>');
    // Тело: гантель с 4 уровня
    if (body >= 4) parts.push(`<g transform="translate(${l - 10} 190)"><rect x="-17" y="-3" width="34" height="6" fill="#777e8c"/><rect x="-22" y="-11" width="8" height="22" rx="2" fill="#30343f"/><rect x="14" y="-11" width="8" height="22" rx="2" fill="#30343f"/></g>`);
    parts.push('</g>', PET(worn('pet')));
    return `<svg viewBox="0 0 240 270" role="img" aria-label="Твой персонаж">${parts.join('')}</svg>`;
  }
  window.Avatar = { render };
})();
