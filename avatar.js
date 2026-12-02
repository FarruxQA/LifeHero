// Сцена героя: фон, пиксельный герой, активный питомец.
// Всё, что вставляется в SVG, приходит из проверенных списков (parseState) или констант.
(function () {
  'use strict';
  const BG = {
    day: ['#8ec5ff', '#dff0ff', '#6bbf59'],
    night: ['#10163a', '#3b2a63', '#232838'],
    forest: ['#7fc8a9', '#d5f0d0', '#2f6b3a'],
    space: ['#03040c', '#1c1147', '#3a3f55'],
  };

  function pet(id, state, stage) {
    if (!window.Pets) return '';
    return `<g class="pet-slot" transform="translate(6 204)" role="button" tabindex="0" aria-label="Питомец. Погладить">${window.Pets.render(id, state, stage)}</g>`;
  }

  // opts: { equipped, shop, look, classes, pet, petState }
  function render({ stats, levels }, opts) {
    const { equipped, shop, look, classes } = opts;
    const worn = (slot) => shop.find((i) => i.id === equipped[slot]);
    const body = stats['спорт'].level, mind = stats['учеба'].level, craft = stats['код'].level;
    const bgName = worn('bg')?.value || 'day';
    const [top, bottom, ground] = BG[bgName];
    const belt = classes.find((c) => c.id === look.cls).color;
    const cape = worn('cape')?.value, wings = worn('wings')?.value, visor = worn('face')?.value, bolt = worn('aura')?.value;
    const stars = bgName === 'night' || bgName === 'space'
      ? [[30, 30], [70, 62], [190, 26], [212, 80], [150, 48], [44, 108], [105, 20]]
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#fff"/>`).join('') : '';
    const end = () => {
      parts.push('</g></g>', pet(opts.pet, opts.petState, opts.petStage));
      return `<svg viewBox="0 0 240 270" role="group" aria-label="Твой персонаж и питомец">${parts.join('')}</svg>`;
    };

    const parts = [
      `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>`,
      `<rect width="240" height="270" fill="url(#sky)"/>${stars}<ellipse cx="120" cy="272" rx="170" ry="38" fill="${ground}"/>`,
    ];
    if (craft >= 8) parts.push('<circle class="aura" cx="120" cy="140" r="98" fill="#ffd34d" opacity=".28"/>');
    if (bolt) parts.push(`<circle class="bolt" cx="120" cy="150" r="92" fill="none" stroke="${bolt}" stroke-width="4" stroke-dasharray="14 10"/>`);
    parts.push('<g class="breathe"><g class="hop">');

    // Только пиксельный герой (pixel.js): все настройки Студии работают.
    if (window.Pixel) parts.push(window.Pixel.hero({ look, belt, levels, body, mind, craft, worn: { cape, wings, visor } }));
    return end();
  }
  window.Avatar = { render };
})();
