// Пиксельный герой 24×32 клетки. Каждая часть — прямоугольник в клетках;
// сначала рисуется контур всех частей, потом заливка, поэтому силуэт получает ровную обводку.
// Все значения приходят из проверенных списков (parseState) или констант.
(function () {
  'use strict';
  const INK = '#1d1a2b';

  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const ch = (s) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * f)));
    return `#${[16, 8, 0].map((s) => ch(s).toString(16).padStart(2, '0')).join('')}`;
  }

  const HAIR = {
    short: [[7, 3, 10, 3], [6, 4, 2, 4], [16, 4, 2, 4], [8, 6, 3, 1], [13, 6, 2, 1]],
    long: [[7, 3, 10, 3], [6, 4, 2, 11], [16, 4, 2, 11], [8, 6, 3, 1], [13, 6, 2, 1]],
    bun: [[7, 3, 10, 3], [6, 4, 2, 4], [16, 4, 2, 4], [8, 6, 3, 1], [10, 0, 4, 3]],
    spiky: [[7, 3, 10, 3], [6, 4, 2, 3], [16, 4, 2, 3], [7, 2, 1, 1], [9, 1, 2, 2], [13, 1, 2, 2], [16, 2, 1, 1], [8, 6, 2, 1], [14, 6, 2, 1]],
  };
  const WIDTH = { slim: 6, standard: 8, broad: 10 };

  // opts: { look, belt, levels, body, mind, craft, worn: { cape, wings, visor } }
  function hero({ look, belt, levels, body, mind, craft, worn }) {
    const skin = look.skin, hair = look.hair, cloth = look.outfit;
    const w = Math.min((WIDTH[look.figure] || 8) + (body >= 6 ? 2 : 0), 12);   // «Тело» расширяет плечи
    const tx = 12 - w / 2;
    const outline = [], fill = [], top = [];
    const part = (x, y, wd, h, color, list = fill) => {
      outline.push([x - 1, y - 1, wd + 2, h + 2]);
      list.push([x, y, wd, h, color]);
    };
    const dot = (x, y, wd, h, color) => top.push([x, y, wd, h, color]);

    if (worn.wings) {
      part(1, 13, 5, 7, worn.wings); part(18, 13, 5, 7, worn.wings);
      dot(2, 14, 3, 1, shade(worn.wings, 1.25)); dot(19, 14, 3, 1, shade(worn.wings, 1.25));
    }
    if (worn.cape) part(tx - 1, 15, w + 2, 12, worn.cape);
    // ноги и обувь
    part(9, 23, 3, 6, '#2b3350'); part(12, 23, 3, 6, '#2b3350');
    dot(9, 23, 6, 1, '#2b3350'); dot(12, 25, 1, 4, INK);
    part(8, 29, 4, 2, '#3b2a22'); part(12, 29, 4, 2, '#3b2a22');
    dot(9, 29, 2, 1, '#6b4a3a'); dot(13, 29, 2, 1, '#6b4a3a');
    // туловище, рукава, руки
    part(tx, 15, w, 8, cloth);
    dot(tx + w - 2, 15, 2, 8, shade(cloth, 0.78));
    part(tx - 2, 15, 2, 5, cloth); part(tx + w, 15, 2, 5, cloth);
    part(tx - 2, 20, 2, 2, skin); part(tx + w, 20, 2, 2, skin);
    dot(tx, 21, w, 1, belt); dot(11, 21, 2, 1, '#ffd34d');
    if (levels >= 16) dot(11, 17, 2, 2, '#ffd34d');                       // медаль за звание
    // шея и голова
    part(11, 13, 2, 2, shade(skin, 0.85));
    part(8, 5, 8, 8, skin); part(7, 6, 10, 6, skin);
    dot(7, 11, 1, 1, shade(skin, 0.85)); dot(16, 11, 1, 1, shade(skin, 0.85)); dot(8, 12, 8, 1, shade(skin, 0.9));
    // лицо
    dot(9, 8, 2, 2, INK); dot(13, 8, 2, 2, INK);
    dot(9, 8, 1, 1, '#ffffff'); dot(13, 8, 1, 1, '#ffffff');
    dot(8, 10, 1, 1, '#f08a8a'); dot(15, 10, 1, 1, '#f08a8a');
    if (levels >= 6) { dot(10, 11, 4, 1, '#a3423b'); dot(11, 12, 2, 1, '#a3423b'); } else dot(11, 11, 2, 1, '#a3423b');
    // причёска
    for (const [x, y, wd, h] of HAIR[look.hairStyle] || HAIR.short) part(x, y, wd, h, hair);
    dot(9, 4, 3, 1, shade(hair, 1.35)); dot(13, 5, 3, 1, shade(hair, 0.75));

    // знак класса
    if (look.cls === 'coder') {                                           // наушники
      part(6, 2, 12, 1, belt); part(5, 7, 2, 3, belt); part(17, 7, 2, 3, belt);
    } else if (look.cls === 'scholar') {                                  // очки и книга
      dot(8, 7, 4, 1, INK); dot(12, 7, 4, 1, INK); dot(12, 8, 1, 1, INK);
      part(tx - 4, 18, 3, 4, belt); dot(tx - 3, 19, 1, 2, '#ffffff');
    } else if (look.cls === 'athlete') {                                  // повязка
      part(7, 5, 10, 1, belt); part(17, 5, 2, 1, belt);
    } else {                                                              // звезда героя на груди
      dot(11, 16, 2, 2, belt);
    }
    // вещи за уровни
    if (craft >= 5) { part(tx + w + 1, 18, 5, 3, '#cfd6e4'); dot(tx + w + 2, 19, 3, 1, '#4cc9ff'); }   // ноутбук
    if (body >= 4) { part(tx - 6, 20, 4, 1, '#777e8c'); part(tx - 7, 19, 1, 3, '#30343f'); part(tx - 2, 19, 1, 3, '#30343f'); } // гантель
    if (mind >= 6) { part(7, 1, 10, 2, '#171923'); dot(16, 3, 1, 3, '#ffd34d'); }                        // шапочка выпускника
    if (worn.visor) part(8, 8, 8, 2, worn.visor);
    if (levels >= 56) { part(8, 0, 8, 2, '#ffd34d'); dot(8, -1, 1, 1, '#ffd34d'); dot(11, -1, 2, 1, '#ffd34d'); dot(15, -1, 1, 1, '#ffd34d'); }

    const rect = ([x, y, wd, h, color]) => `<rect x="${x}" y="${y}" width="${wd}" height="${h}" fill="${color || INK}"/>`;
    return `<g transform="translate(36 34) scale(7)" shape-rendering="crispEdges">${outline.map(rect).join('')}${fill.map(rect).join('')}${top.map(rect).join('')}</g>`;
  }

  window.Pixel = { hero, shade };
})();
