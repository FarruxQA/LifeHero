// Головы в стилях DiceBear. Модуль грузится отдельно и только когда выбран такой стиль,
// поэтому классический герой работает без этих файлов.
import { Avatar, Style } from './vendor/dicebear/lib/index.js';

const FILES = { peeps: 'open-peeps', adventurer: 'adventurer' };
const styles = {};
const loading = {};

function load(id) {
  if (styles[id] || loading[id] || !FILES[id]) return;
  loading[id] = fetch(`vendor/dicebear/styles/${FILES[id]}.min.json`)
    .then((r) => r.json())
    .then((def) => {
      styles[id] = new Style(def);
      window.dispatchEvent(new Event('heads-ready'));
    })
    .catch(() => { delete loading[id]; });
}

// Опции собираются только из проверенного облика (logic.js), поэтому SVG можно вставлять в аватар.
function svg(id, look) {
  if (!styles[id]) { load(id); return null; }
  const hex = (c) => c.replace('#', '');
  const options = id === 'adventurer'
    ? { seed: `hero-${look.seed}`, skinColor: [hex(look.skin)], hairColor: [hex(look.hair)] }
    : { seed: `hero-${look.seed}`, skinColor: [hex(look.skin)], headContrastColor: [hex(look.hair)], clothingColor: [hex(look.outfit)],
        // только дружелюбные выражения лица: злой герой не мотивирует
        expressionVariant: ['smile', 'smileBig', 'calm', 'cute', 'lovingGrin1', 'driven', 'cheeky', 'awe'] };
  return new Avatar(styles[id], options).toString();
}

window.Heads = { svg, load };
window.dispatchEvent(new Event('heads-ready'));
