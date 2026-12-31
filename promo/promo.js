/* ASCII-обои — промо-ролик. Детерминированная таймлайн-анимация: window.renderAt(t) рисует кадр для момента t. */
(function () {
  'use strict';

  var FPS = 30;
  var BPM = 108;
  var BEAT = 60 / BPM;
  var BAR = BEAT * 4;                 // 2.2222 c
  var DURATION = BAR * 15;            // 33.3333 c
  var T2 = BAR * 2;                   // 4.444
  var T3 = BAR * 7;                   // 15.556
  var T4 = BAR * 9;                   // 20.0
  var T5 = BAR * 11;                  // 24.444
  var T6 = BAR * 13;                  // 28.889
  var SCENE_DUR = BAR;

  var CUTS = [T2, T2 + BAR, T2 + 2 * BAR, T2 + 3 * BAR, T2 + 4 * BAR, T3, T4, T5, T6];

  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function seg(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
  function easeOut(p) { return 1 - Math.pow(1 - p, 3); }
  function easeInOut(p) { return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; }
  function lerp(a, b, p) { return a + (b - a) * p; }

  function hexToRgb(h) {
    return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  }
  function rgbToHex(c) {
    function h(v) { var s = Math.round(clamp(v, 0, 255)).toString(16); return s.length < 2 ? '0' + s : s; }
    return '#' + h(c[0]) + h(c[1]) + h(c[2]);
  }
  function mixHex(a, b, p) {
    var ca = hexToRgb(a), cb = hexToRgb(b);
    return rgbToHex([lerp(ca[0], cb[0], p), lerp(ca[1], cb[1], p), lerp(ca[2], cb[2], p)]);
  }

  function makeGrid(id, w, h, density) {
    var c = $(id);
    c.style.width = w + 'px';
    c.style.height = h + 'px';
    var g = new AsciiGrid(c);
    g.resize(w, h, 1, density);
    return g;
  }

  var SCN = {};
  ['dna', 'blackhole', 'fusilli', 'cubes', 'bigcube'].forEach(function (id) { SCN[id] = AsciiScenes.get(id); });

  function style(o) {
    var s = {
      fgColor: '#f3f8ef', fgColor2: '#bdf29b', fgGradient: false,
      bgColor: '#020403', bgColor2: '#0b2419', bgGradient: false, gradDir: 'd'
    };
    for (var k in o) s[k] = o[k];
    return s;
  }
  function drawGrid(g, sc, state, st) {
    g.setStyle(st);
    g.clear();
    sc.draw(g, state);
    g.render();
  }

  // ------------------------------------------------------------------ canvases
  var g1 = makeGrid('c1bg', 1080, 1920, 74);
  var g2 = makeGrid('c2scene', 1080, 1920, 84);
  var g3 = makeGrid('c3prev', 920, 470, 96);
  var g4 = makeGrid('c4prev', 920, 620, 74);
  var g5 = makeGrid('c5home', 446, 1096, 46);
  var g6 = makeGrid('c6bg', 1080, 1920, 74);

  var state = { angle: 0, time: 0, thickness: 1 };
  function setState(angle, time, thickness) {
    state.angle = angle; state.time = time; state.thickness = thickness || 1;
    return state;
  }

  // ------------------------------------------------------------------ DOM cache
  var shots = { s1: $('s1'), s2: $('s2'), s3: $('s3'), s4: $('s4'), s5: $('s5'), s6: $('s6') };
  var fadeEl = $('fade');
  var activeShot = '';
  function showShot(id) {
    if (activeShot === id) return;
    for (var k in shots) shots[k].style.display = (k === id) ? 'block' : 'none';
    activeShot = id;
  }

  function anim(el, t, start, dur, dist, scaleFrom) {
    var p = easeOut(seg(t, start, start + dur));
    el.style.opacity = p.toFixed(3);
    var tr = 'translateY(' + ((1 - p) * (dist == null ? 44 : dist)).toFixed(1) + 'px)';
    if (scaleFrom != null) tr += ' scale(' + lerp(scaleFrom, 1, p).toFixed(4) + ')';
    el.style.transform = tr;
    return p;
  }

  // ================================================================== S1 TITLE
  var s1 = {
    eyebrow: $('s1eyebrow'), title: $('s1title'), tag: $('s1tag'), pills: $('s1pills'), foot: $('s1foot'), cursor: $('s1cursor')
  };
  function renderS1(t) {
    drawGrid(g1, SCN.dna, setState(0.55 + t * 0.28, t, 1), style({
      fgColor: '#6fe0a0', fgColor2: '#1e8a5a', fgGradient: true,
      bgColor: '#020403', bgColor2: '#05140d', bgGradient: true, gradDir: 'd'
    }));
    anim(s1.eyebrow, t, 0.10, 0.45, 28);
    anim(s1.title, t, 0.30, 0.55, 34, 0.92);
    anim(s1.tag, t, 0.80, 0.45, 30);
    var pp = anim(s1.pills, t, 1.12, 0.45, 26);
    var pillEls = s1.pills.children;
    for (var i = 0; i < pillEls.length; i++) {
      var pi = easeOut(seg(t, 1.12 + i * 0.08, 1.52 + i * 0.08));
      pillEls[i].style.opacity = pi.toFixed(3);
      pillEls[i].style.transform = 'translateY(' + ((1 - pi) * 24).toFixed(1) + 'px)';
    }
    s1.pills.style.opacity = pp > 0 ? 1 : 0;
    anim(s1.foot, t, 1.75, 0.5, 24);
    s1.cursor.style.opacity = (Math.floor(t * 2.6) % 2 === 0) ? '1' : '0';
  }

  // ================================================================== S2 SCENES
  var SCENES2 = [
    { id: 'dna', title: 'ДНК', sub: 'DNA HELIX', omega: 0.52, tmul: 1.0 },
    { id: 'blackhole', title: 'ЧЁРНАЯ ДЫРА', sub: 'EVENT HORIZON', omega: 0.34, tmul: 1.2 },
    { id: 'fusilli', title: 'МАКАРОНЫ', sub: 'FUSILLI ×2', omega: 0.62, tmul: 1.0 },
    { id: 'cubes', title: 'КУБЫ', sub: 'CUBES ×2', omega: 0.82, tmul: 1.0 },
    { id: 'bigcube', title: 'БОЛЬШОЙ КУБ', sub: 'BIG CUBE', omega: 0.62, tmul: 1.0 }
  ];
  var s2 = { title: $('s2title'), sub: $('s2sub'), count: $('s2count'), text: $('s2text'), bar: $('s2bar') };
  var lastIdx = -1;
  function renderS2(t) {
    var idx = clamp(Math.floor((t - T2) / SCENE_DUR), 0, 4);
    var tau = t - (T2 + idx * SCENE_DUR);
    var def = SCENES2[idx];
    if (idx !== lastIdx) {
      lastIdx = idx;
      s2.title.textContent = def.title;
      s2.sub.textContent = def.sub;
      s2.count.innerHTML = '0' + (idx + 1) + '<span>/05</span>';
    }
    drawGrid(g2, SCN[def.id], setState(tau * def.omega + (idx === 4 ? 0.45 : 0), tau * def.tmul + idx * 1.7, 1), style({
      bgColor: '#020403', bgColor2: '#081a12', bgGradient: true, gradDir: 'd'
    }));
    var lp = easeOut(seg(tau, 0.0, 0.34));
    s2.text.style.opacity = lp.toFixed(3);
    s2.text.style.transform = 'translateX(' + ((1 - lp) * -44).toFixed(1) + 'px)';
    s2.count.style.opacity = lp.toFixed(3);
    s2.count.style.transform = 'translateX(' + ((1 - lp) * 44).toFixed(1) + 'px)';
    s2.bar.style.width = (seg(t, T2, T3) * 100).toFixed(2) + '%';
  }

  // ================================================================== S3 SETTINGS
  var s3 = {
    cards: [$('s3c1'), $('s3c2'), $('s3c3'), $('s3c4')],
    denVal: $('s3denVal'), denFill: $('s3denFill'), denKnob: $('s3denKnob'),
    speedVal: $('s3speedVal'), speedFill: $('s3speedFill'), speedKnob: $('s3speedKnob'),
    thVal: $('s3thVal'), thFill: $('s3thFill'), thKnob: $('s3thKnob'),
    pvMeta: $('s3pvmeta'), fpsVal: $('s3fpsVal'), fpsPills: $('s3fps').children
  };
  var g3density = 0;
  var S3_DEN_STEPS = [[0.0, 96], [0.55, 120], [1.15, 150], [1.75, 180], [2.35, 200]];
  function renderS3(t) {
    var u = t - T3;
    // плотность превью (ступенями, как при реальном перетаскивании ползунка)
    var gridDen = 96;
    for (var i = 0; i < S3_DEN_STEPS.length; i++) if (u >= S3_DEN_STEPS[i][0]) gridDen = S3_DEN_STEPS[i][1];
    if (gridDen !== g3density) {
      g3density = gridDen;
      g3.resize(920, 470, 1, gridDen);
      s3.pvMeta.textContent = gridDen + ' COLS';
    }
    drawGrid(g3, SCN.blackhole, setState(u * 0.38 + 0.2, u * 1.1, 1), style({
      fgColor: '#f3f8ef', bgColor: '#020403', bgColor2: '#0a1f16', bgGradient: true, gradDir: 'd'
    }));

    for (var c = 0; c < s3.cards.length; c++) {
      var p = easeOut(seg(u, 0.10 + c * 0.10, 0.52 + c * 0.10));
      s3.cards[c].style.opacity = p.toFixed(3);
      s3.cards[c].style.transform = 'translateY(' + ((1 - p) * 48).toFixed(1) + 'px)';
    }

    var den = Math.round(96 + 104 * easeInOut(seg(u, 0.55, 2.9)));
    s3.denVal.textContent = den + ' симв.';
    var dp = ((den - 40) / 160) * 100;
    s3.denFill.style.width = dp.toFixed(2) + '%';
    s3.denKnob.style.left = dp.toFixed(2) + '%';

    var spd = Math.round(lerp(9, 40, easeInOut(seg(u, 0.6, 3.0))));
    s3.speedVal.textContent = spd + '°/с';
    var sp = ((spd - 1) / 39) * 100;
    s3.speedFill.style.width = sp.toFixed(2) + '%';
    s3.speedKnob.style.left = sp.toFixed(2) + '%';

    var th = lerp(1.0, 2.0, easeInOut(seg(u, 0.8, 3.1)));
    s3.thVal.textContent = th.toFixed(1) + 'x';
    var tp = ((th - 0.5) / 1.5) * 100;
    s3.thFill.style.width = tp.toFixed(2) + '%';
    s3.thKnob.style.left = tp.toFixed(2) + '%';

    var fps = u < 0.8 ? 60 : (u < 1.6 ? 90 : 120);
    s3.fpsVal.textContent = fps + ' FPS';
    for (var f = 0; f < s3.fpsPills.length; f++) {
      s3.fpsPills[f].className = (+s3.fpsPills[f].textContent === fps) ? 'on' : '';
    }
  }

  // ================================================================== S4 COLORS
  var s4 = {
    fgSw1: $('s4fgSw1'), fgSw2: $('s4fgSw2'), bgSw1: $('s4bgSw1'), bgSw2: $('s4bgSw2'),
    fgHex1: $('s4fgHex1'), fgHex2: $('s4fgHex2'), bgHex1: $('s4bgHex1'), bgHex2: $('s4bgHex2'),
    ui: $('s4ui'), note: $('s4note')
  };
  var PALETTES = [
    { t: 0.0, fg1: '#f3f8ef', fg2: '#bdf29b', bg1: '#020403', bg2: '#0b2419' },
    { t: 1.15, fg1: '#ffd27a', fg2: '#ff6ec7', bg1: '#060312', bg2: '#1c0a2e' },
    { t: 2.55, fg1: '#7df9ff', fg2: '#b388ff', bg1: '#020814', bg2: '#0a1f33' },
    { t: 3.75, fg1: '#d9ffe6', fg2: '#4dff9a', bg1: '#020604', bg2: '#052315' }
  ];
  function paletteAt(u) {
    var i = 0;
    while (i < PALETTES.length - 1 && u >= PALETTES[i + 1].t) i++;
    var a = PALETTES[i], b = PALETTES[Math.min(i + 1, PALETTES.length - 1)];
    var p = (i === PALETTES.length - 1) ? 0 : easeInOut(seg(u, a.t, b.t));
    return {
      fg1: mixHex(a.fg1, b.fg1, p), fg2: mixHex(a.fg2, b.fg2, p),
      bg1: mixHex(a.bg1, b.bg1, p), bg2: mixHex(a.bg2, b.bg2, p)
    };
  }
  function renderS4(t) {
    var u = t - T4;
    var pv = paletteAt(u);
    drawGrid(g4, SCN.dna, setState(0.65 + u * 0.46, u, 1), style({
      fgColor: pv.fg1, fgColor2: pv.fg2, fgGradient: true,
      bgColor: pv.bg1, bgColor2: pv.bg2, bgGradient: true, gradDir: 'v'
    }));
    s4.fgSw1.style.background = pv.fg1;
    s4.fgSw2.style.background = pv.fg2;
    s4.bgSw1.style.background = pv.bg1;
    s4.bgSw2.style.background = pv.bg2;
    s4.fgHex1.textContent = pv.fg1.toUpperCase();
    s4.fgHex2.textContent = pv.fg2.toUpperCase();
    s4.bgHex1.textContent = pv.bg1.toUpperCase();
    s4.bgHex2.textContent = pv.bg2.toUpperCase();
    var p1 = easeOut(seg(u, 0.05, 0.5));
    s4.ui.style.opacity = p1.toFixed(3);
    s4.ui.style.transform = 'translateY(' + ((1 - p1) * 44).toFixed(1) + 'px)';
    s4.note.style.opacity = easeOut(seg(u, 0.55, 1.0)).toFixed(3);
  }

  // ================================================================== S5 ANDROID
  var s5 = {
    head: $('s5head'), phone: $('phone'), foot: $('s5foot'), dim: $('phoneDim'),
    clock: document.querySelector('.clock')
  };
  var S5_SWITCH = 2.05;
  function renderS5(t) {
    var u = t - T5;
    var p = easeOut(seg(u, 0.12, 0.68));
    s5.head.style.opacity = easeOut(seg(u, 0.02, 0.45)).toFixed(3);
    s5.head.style.transform = 'translateY(' + ((1 - easeOut(seg(u, 0.02, 0.45))) * 36).toFixed(1) + 'px)';
    s5.phone.style.opacity = p.toFixed(3);
    s5.phone.style.transform = 'translateY(' + ((1 - p) * 70 + 11 * Math.sin(u * 1.6)).toFixed(1) + 'px) scale(' + lerp(0.93, 1, p).toFixed(4) + ')';
    s5.foot.style.opacity = easeOut(seg(u, 0.65, 1.1)).toFixed(3);
    s5.foot.style.transform = 'translateY(' + ((1 - easeOut(seg(u, 0.65, 1.1))) * 26).toFixed(1) + 'px)';

    // смена сцены и палитры на лету
    var d = Math.abs(u - S5_SWITCH);
    s5.dim.style.opacity = clamp(1 - d / 0.075, 0, 1).toFixed(3);
    if (u < S5_SWITCH) {
      drawGrid(g5, SCN.dna, setState(0.45 + u * 0.52, u, 1), style({
        fgColor: '#f3f8ef', fgColor2: '#7dffb0', fgGradient: true,
        bgColor: '#020403', bgColor2: '#082018', bgGradient: true, gradDir: 'd'
      }));
    } else {
      var uu = u - S5_SWITCH;
      drawGrid(g5, SCN.blackhole, setState(0.25 + uu * 0.38, u * 1.1 - 1.2, 1), style({
        fgColor: '#ffd27a', fgColor2: '#ff6ec7', fgGradient: true,
        bgColor: '#060312', bgColor2: '#1c0a2e', bgGradient: true, gradDir: 'v'
      }));
    }
  }

  // ================================================================== S6 CTA
  var s6 = {
    icon: $('s6icon'), title: $('s6title'), sub: $('s6sub'), link: $('s6link'),
    pills: $('s6pills'), vibe: $('s6vibe'), star: $('s6star')
  };
  function renderS6(t) {
    var u = t - T6;
    drawGrid(g6, SCN.dna, setState(1.25 + u * 0.27, u, 1), style({
      fgColor: '#ffd27a', fgColor2: '#ff6ec7', fgGradient: true,
      bgColor: '#0a0518', bgColor2: '#1c0a2e', bgGradient: true, gradDir: 'd'
    }));
    anim(s6.icon, u, 0.08, 0.5, 40, 0.86);
    anim(s6.title, u, 0.22, 0.5, 36, 0.94);
    anim(s6.sub, u, 0.36, 0.5, 32);
    var lp = anim(s6.link, u, 0.52, 0.5, 32);
    s6.link.style.transform += ' scale(' + (1 + 0.014 * Math.sin(Math.max(0, u - 1.2) * 3.0) * lp).toFixed(4) + ')';
    anim(s6.pills, u, 0.68, 0.5, 28);
    var pillEls = s6.pills.children;
    for (var i = 0; i < pillEls.length; i++) {
      var pi = easeOut(seg(u, 0.68 + i * 0.06, 1.08 + i * 0.06));
      pillEls[i].style.opacity = pi.toFixed(3);
      pillEls[i].style.transform = 'translateY(' + ((1 - pi) * 22).toFixed(1) + 'px)';
    }
    s6.pills.style.opacity = 1;
    anim(s6.vibe, u, 0.86, 0.5, 26);
    anim(s6.star, u, 1.02, 0.5, 24);
  }

  // ================================================================== master
  function renderAt(t) {
    t = clamp(t, 0, DURATION);
    if (t < T2) { showShot('s1'); renderS1(t); }
    else if (t < T3) { showShot('s2'); renderS2(t); }
    else if (t < T4) { showShot('s3'); renderS3(t); }
    else if (t < T5) { showShot('s4'); renderS4(t); }
    else if (t < T6) { showShot('s5'); renderS5(t); }
    else { showShot('s6'); renderS6(t); }

    var fade = 0;
    if (t < 0.22) fade = Math.max(fade, 1 - t / 0.22);
    if (t > DURATION - 0.45) fade = Math.max(fade, (t - (DURATION - 0.45)) / 0.45);
    for (var i = 0; i < CUTS.length; i++) {
      var d = Math.abs(t - CUTS[i]);
      if (d < 0.075) fade = Math.max(fade, 1 - d / 0.075);
    }
    fadeEl.style.opacity = Math.min(1, fade * 0.96).toFixed(3);
  }

  window.PROMO_FPS = FPS;
  window.PROMO_DURATION = DURATION;
  window.renderAt = renderAt;

  // стартовый кадр для отладки в браузере
  renderAt(0);
})();
