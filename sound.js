// Звуки и вибрация LifeHero: только Web Audio (осцилляторы), без файлов. Любая ошибка глотается молча.
(function () {
  'use strict';
  const VOL = 0.12; // пик громкости не выше 0.15
  const on = { sound: true, vibrate: true };
  let ctx = null;

  // Нота: [частота Гц, старт с, длительность с, тип волны]. Ноты одной мелодии не перекрываются.
  const N = (f, t, d, w = 'sine') => [f, t, d, w];
  const TUNES = {
    click: [N(880, 0, 0.05, 'triangle')],
    done: [N(523, 0, 0.09), N(659, 0.09, 0.09), N(784, 0.18, 0.18)],
    levelup: [N(523, 0, 0.1, 'triangle'), N(659, 0.1, 0.1, 'triangle'), N(784, 0.2, 0.1, 'triangle'), N(1047, 0.3, 0.28, 'triangle')],
    crit: [N(1319, 0, 0.07, 'square'), N(1760, 0.07, 0.07, 'square'), N(2093, 0.14, 0.2, 'square')],
    boss: [N(196, 0, 0.15, 'sawtooth'), N(262, 0.15, 0.15, 'sawtooth'), N(392, 0.3, 0.15, 'sawtooth'), N(523, 0.45, 0.35, 'sawtooth')],
    wake: [N(440, 0, 0.08, 'triangle'), N(660, 0.08, 0.08, 'triangle'), N(880, 0.16, 0.16, 'triangle')],
    pet: [N(700, 0, 0.09, 'triangle'), N(950, 0.09, 0.14, 'triangle')],
  };

  const OFF = [0, 2, 4, 7, 9, 12]; // полутоны пентатоники для растущего тона

  function play(name, step) {
    try {
      const k = (Number.isInteger(step) && step >= 1 ? step : 1) - 1;
      const mul = name === 'done' || name === 'crit' ? 2 ** (OFF[Math.min(k, 5)] / 12) : 1;
      if (typeof name === 'string' && name.startsWith('pet:')) name = 'pet'; // совместимость со старым app.js
      const tune = Object.prototype.hasOwnProperty.call(TUNES, name) ? TUNES[name] : null;
      if (!on.sound || !tune) return;
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC(); // лениво, при первом звуке (после жеста)
      }
      if (ctx.state === 'suspended') ctx.resume();
      const t0 = ctx.currentTime + 0.01;
      for (const [f, t, d, w] of tune) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = w;
        o.frequency.setValueAtTime(f * mul, t0 + t);
        g.gain.setValueAtTime(0.0001, t0 + t);
        g.gain.exponentialRampToValueAtTime(VOL, t0 + t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + d);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(t0 + t);
        o.stop(t0 + t + d + 0.02);
      }
    } catch (e) { /* звук необязателен */ }
  }

  function vibrate(pattern) {
    try {
      if (on.vibrate && typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(pattern);
    } catch (e) { /* вибрация необязательна */ }
  }

  function configure(opts) {
    if (!opts) return;
    if (typeof opts.sound === 'boolean') on.sound = opts.sound;
    if (typeof opts.vibrate === 'boolean') on.vibrate = opts.vibrate;
  }

  window.Sound = { play, vibrate, configure };
})();
