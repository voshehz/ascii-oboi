/* ============================================================
   ASCII-обои — интерфейс, настройки, цикл анимации
   ============================================================ */
(function () {
  'use strict';

  var STORAGE_KEY = 'ascii-oboi:v1';
  var DEFAULTS = {
    scene: 'dna', density: 96, speed: 9, fps: 120, thickness: 1.0,
    fgColor: '#f3f8ef', fgColor2: '#bdf29b', fgGradient: false,
    bgColor: '#020403', bgColor2: '#0b2419', bgGradient: false, gradDir: 'd'
  };
  var FPS_OPTIONS = [30, 45, 60, 90, 120];
  var sceneOrder = window.AsciiScenes.META.map(function (m) { return m.id; });

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function isHexColor(v) {
    return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v);
  }

  function sanitizeInto(target, o) {
    if (!o || typeof o !== 'object') return target;
    if (typeof o.scene === 'string' && sceneOrder.indexOf(o.scene) !== -1) target.scene = o.scene;
    if (typeof o.density === 'number' && isFinite(o.density)) target.density = Math.round(clamp(o.density, 40, 200));
    if (typeof o.speed === 'number' && isFinite(o.speed)) target.speed = Math.round(clamp(o.speed, 1, 40));
    if (FPS_OPTIONS.indexOf(o.fps) !== -1) target.fps = o.fps;
    if (typeof o.thickness === 'number' && isFinite(o.thickness)) target.thickness = Math.round(clamp(o.thickness, 0.5, 2) * 10) / 10;
    if (isHexColor(o.fgColor)) target.fgColor = o.fgColor.toLowerCase();
    if (isHexColor(o.fgColor2)) target.fgColor2 = o.fgColor2.toLowerCase();
    if (isHexColor(o.bgColor)) target.bgColor = o.bgColor.toLowerCase();
    if (isHexColor(o.bgColor2)) target.bgColor2 = o.bgColor2.toLowerCase();
    if (typeof o.fgGradient === 'boolean') target.fgGradient = o.fgGradient;
    if (typeof o.bgGradient === 'boolean') target.bgGradient = o.bgGradient;
    if (o.gradDir === 'v' || o.gradDir === 'h' || o.gradDir === 'd') target.gradDir = o.gradDir;
    return target;
  }

  function loadSettings() {
    var s = {};
    for (var k in DEFAULTS) s[k] = DEFAULTS[k];
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) sanitizeInto(s, JSON.parse(raw));
    } catch (e) { /* localStorage может быть недоступен — работаем на дефолтах */ }
    return s;
  }

  function saveSettings() {
    var json = JSON.stringify(settings);
    try { localStorage.setItem(STORAGE_KEY, json); } catch (e) {}
    // в Android-приложении дублируем настройки в нативный слой (для живых обоев)
    if (window.AsciiAndroid && typeof window.AsciiAndroid.saveSettings === 'function') {
      try { window.AsciiAndroid.saveSettings(json); } catch (e) {}
    }
  }

  function pluralSymbols(n) {
    var d = n % 10, h = n % 100;
    if (d === 1 && h !== 11) return 'символ';
    if (d >= 2 && d <= 4 && (h < 12 || h > 14)) return 'символа';
    return 'символов';
  }

  var settings = loadSettings();
  var state = { angle: 0, time: 0, thickness: settings.thickness };
  var activeScene = null;
  var needsFrame = true;

  var stage = document.getElementById('stage');
  var canvas = document.getElementById('scene');
  var grid = new window.AsciiGrid(canvas);

  var metaEl = document.getElementById('meta');
  var sceneCodeEl = document.getElementById('sceneCode');
  var sceneList = document.getElementById('sceneList');
  var densityInput = document.getElementById('density');
  var speedInput = document.getElementById('speed');
  var thickInput = document.getElementById('thick');
  var densityVal = document.getElementById('densityVal');
  var speedVal = document.getElementById('speedVal');
  var thickVal = document.getElementById('thickVal');
  var fpsVal = document.getElementById('fpsVal');
  var fpsRow = document.getElementById('fpsRow');
  var exitHint = document.getElementById('exitHint');
  var fg1 = document.getElementById('fg1');
  var fg2 = document.getElementById('fg2');
  var fgGradientInput = document.getElementById('fgGradient');
  var bg1 = document.getElementById('bg1');
  var bg2 = document.getElementById('bg2');
  var bgGradientInput = document.getElementById('bgGradient');
  var fg1Hex = document.getElementById('fg1Hex');
  var fg2Hex = document.getElementById('fg2Hex');
  var bg1Hex = document.getElementById('bg1Hex');
  var bg2Hex = document.getElementById('bg2Hex');
  var fg2Wrap = document.getElementById('fg2Wrap');
  var bg2Wrap = document.getElementById('bg2Wrap');
  var gradDirEl = document.getElementById('gradDir');
  var btnResetColors = document.getElementById('btnResetColors');
  var root = document.documentElement;

  // ------------------------------------------------------------ scene rows
  var sceneRows = {};

  window.AsciiScenes.META.forEach(function (m) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'scene-row';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', 'false');
    b.dataset.scene = m.id;
    b.innerHTML =
      '<span class="radio" aria-hidden="true"></span>' +
      '<span class="scene-text"><span class="scene-name"></span><span class="scene-desc"></span></span>' +
      '<span class="scene-tag"></span>';
    b.querySelector('.scene-name').textContent = m.title;
    b.querySelector('.scene-desc').textContent = m.desc;
    b.querySelector('.scene-tag').textContent = m.tag;
    b.addEventListener('click', function () { setScene(m.id); });
    b.addEventListener('keydown', onRowKey);
    sceneList.appendChild(b);
    sceneRows[m.id] = b;
  });

  function onRowKey(e) {
    var idx = sceneOrder.indexOf(settings.scene);
    var next = -1;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = (idx + 1) % sceneOrder.length;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = (idx - 1 + sceneOrder.length) % sceneOrder.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = sceneOrder.length - 1;
    if (next < 0) return;
    e.preventDefault();
    setScene(sceneOrder[next]);
    sceneRows[sceneOrder[next]].focus();
  }

  function setScene(id) {
    var sc = window.AsciiScenes.get(id);
    if (!sc) return;
    settings.scene = id;
    activeScene = sc;
    state.angle = 0;
    needsFrame = true;
    scheduleTick();
    sceneOrder.forEach(function (k) {
      var row = sceneRows[k];
      var on = k === id;
      row.setAttribute('aria-checked', on ? 'true' : 'false');
      row.tabIndex = on ? 0 : -1;
    });
    sceneCodeEl.textContent = sc.meta.code;
    saveSettings();
  }

  // ------------------------------------------------------------ sliders
  function paintRange(input) {
    var min = +input.min, max = +input.max, val = +input.value;
    var p = max > min ? ((val - min) / (max - min)) * 100 : 0;
    input.style.setProperty('--fill', p.toFixed(2) + '%');
  }

  function updateLabels() {
    var effCols = (grid.ready && grid.cols) ? grid.cols : settings.density;
    if (effCols !== settings.density) {
      // окно слишком узкое для выбранной плотности при данном размере клетки
      densityVal.textContent = settings.density + ' → ' + effCols + ' ' + pluralSymbols(effCols) + ' в окне';
    } else {
      densityVal.textContent = settings.density + ' ' + pluralSymbols(settings.density) + ' по ширине';
    }
    speedVal.textContent = settings.speed + '°/с';
    thickVal.textContent = settings.thickness.toFixed(1) + 'x';
    fpsVal.textContent = settings.fps + ' FPS';
    metaEl.textContent = effCols + ' COLS · ' + settings.fps + ' FPS';
  }

  function updateFpsButtons() {
    var btns = fpsRow.querySelectorAll('.fps-btn');
    for (var i = 0; i < btns.length; i++) {
      var on = (+btns[i].dataset.fps) === settings.fps;
      btns[i].setAttribute('aria-checked', on ? 'true' : 'false');
      btns[i].tabIndex = on ? 0 : -1;
    }
  }

  function focusFpsButton(fps) {
    var btns = fpsRow.querySelectorAll('.fps-btn');
    for (var i = 0; i < btns.length; i++) {
      if ((+btns[i].dataset.fps) === fps) { btns[i].focus(); return; }
    }
  }

  function setFps(f) {
    if (FPS_OPTIONS.indexOf(f) === -1) return;
    settings.fps = f;
    updateFpsButtons();
    updateLabels();
    saveSettings();
  }

  fpsRow.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('.fps-btn') : null;
    if (btn) setFps(+btn.dataset.fps);
  });
  fpsRow.addEventListener('keydown', function (e) {
    var idx = FPS_OPTIONS.indexOf(settings.fps);
    var next = -1;
    if (e.key === 'ArrowRight') next = (idx + 1) % FPS_OPTIONS.length;
    else if (e.key === 'ArrowLeft') next = (idx - 1 + FPS_OPTIONS.length) % FPS_OPTIONS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = FPS_OPTIONS.length - 1;
    if (next < 0) return;
    e.preventDefault();
    setFps(FPS_OPTIONS[next]);
    focusFpsButton(FPS_OPTIONS[next]);
  });

  densityInput.addEventListener('input', function () {
    settings.density = Math.round(clamp(+densityInput.value, 40, 200));
    paintRange(densityInput);
    resizeGrid(true);
    saveSettings();
  });

  speedInput.addEventListener('input', function () {
    settings.speed = Math.round(clamp(+speedInput.value, 1, 40));
    paintRange(speedInput);
    updateLabels();
    saveSettings();
  });

  thickInput.addEventListener('input', function () {
    settings.thickness = Math.round(clamp(+thickInput.value, 0.5, 2) * 10) / 10;
    paintRange(thickInput);
    updateLabels();
    needsFrame = true;
    scheduleTick();
    saveSettings();
  });

  // ------------------------------------------------------------ colors
  function syncColorControls() {
    fg1.value = settings.fgColor;
    fg2.value = settings.fgColor2;
    bg1.value = settings.bgColor;
    bg2.value = settings.bgColor2;
    fgGradientInput.checked = !!settings.fgGradient;
    bgGradientInput.checked = !!settings.bgGradient;
    fg1Hex.textContent = settings.fgColor.toUpperCase();
    fg2Hex.textContent = settings.fgColor2.toUpperCase();
    bg1Hex.textContent = settings.bgColor.toUpperCase();
    bg2Hex.textContent = settings.bgColor2.toUpperCase();
    fg2.disabled = !settings.fgGradient;
    bg2.disabled = !settings.bgGradient;
    fg2Wrap.classList.toggle('is-off', !settings.fgGradient);
    bg2Wrap.classList.toggle('is-off', !settings.bgGradient);
    var btns = gradDirEl.querySelectorAll('.seg-btn');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].dataset.dir === settings.gradDir;
      btns[i].setAttribute('aria-checked', on ? 'true' : 'false');
      btns[i].tabIndex = on ? 0 : -1;
    }
  }

  function applyColors() {
    grid.setStyle(settings);
    syncColorControls();
    needsFrame = true;
    scheduleTick();
    saveSettings();
  }

  function onColorInput(prop, input, hexEl) {
    input.addEventListener('input', function () {
      if (!isHexColor(input.value)) return;
      settings[prop] = input.value.toLowerCase();
      hexEl.textContent = settings[prop].toUpperCase();
      grid.setStyle(settings);
      needsFrame = true;
      saveSettings();
    });
  }

  onColorInput('fgColor', fg1, fg1Hex);
  onColorInput('fgColor2', fg2, fg2Hex);
  onColorInput('bgColor', bg1, bg1Hex);
  onColorInput('bgColor2', bg2, bg2Hex);

  fgGradientInput.addEventListener('change', function () {
    settings.fgGradient = !!fgGradientInput.checked;
    applyColors();
  });
  bgGradientInput.addEventListener('change', function () {
    settings.bgGradient = !!bgGradientInput.checked;
    applyColors();
  });

  gradDirEl.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('.seg-btn') : null;
    if (!btn) return;
    settings.gradDir = btn.dataset.dir;
    applyColors();
  });
  gradDirEl.addEventListener('keydown', function (e) {
    var dirs = ['v', 'h', 'd'];
    var idx = dirs.indexOf(settings.gradDir);
    var next = -1;
    if (e.key === 'ArrowRight') next = (idx + 1) % dirs.length;
    else if (e.key === 'ArrowLeft') next = (idx - 1 + dirs.length) % dirs.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = dirs.length - 1;
    if (next < 0) return;
    e.preventDefault();
    settings.gradDir = dirs[next];
    applyColors();
    var btns = gradDirEl.querySelectorAll('.seg-btn');
    for (var i = 0; i < btns.length; i++) if (btns[i].dataset.dir === dirs[next]) btns[i].focus();
  });

  btnResetColors.addEventListener('click', function () {
    settings.fgColor = DEFAULTS.fgColor;
    settings.fgColor2 = DEFAULTS.fgColor2;
    settings.fgGradient = DEFAULTS.fgGradient;
    settings.bgColor = DEFAULTS.bgColor;
    settings.bgColor2 = DEFAULTS.bgColor2;
    settings.bgGradient = DEFAULTS.bgGradient;
    settings.gradDir = DEFAULTS.gradDir;
    applyColors();
  });

  // ------------------------------------------------------------ sizing
  var lastW = 0, lastH = 0, lastDpr = 0, lastCols = 0;

  function resizeGrid(force) {
    var rect = stage.getBoundingClientRect();
    var w = Math.max(40, Math.round(rect.width));
    var h = Math.max(40, Math.round(rect.height));
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!force && grid.ready && w === lastW && h === lastH && dpr === lastDpr && settings.density === lastCols) return;
    lastW = w; lastH = h; lastDpr = dpr; lastCols = settings.density;
    grid.resize(w, h, dpr, settings.density);
    grid.setStyle(settings);
    needsFrame = true;
    scheduleTick();
    updateLabels();
  }

  if ('ResizeObserver' in window) {
    new ResizeObserver(function () { resizeGrid(false); }).observe(stage);
  }
  window.addEventListener('resize', function () { resizeGrid(false); });

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () {
      grid.resetFontMetrics();
      resizeGrid(true);
    });
  }

  // ------------------------------------------------------------ fullscreen wallpaper
  var hintTimer = 0;
  var lastFocus = null;
  var lastExitT = -Infinity;
  var lastEnterT = -Infinity;

  function showHint() {
    exitHint.classList.add('show');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(function () { exitHint.classList.remove('show'); }, 3600);
  }

  function enterWallpaper() {
    if (root.classList.contains('wallpaper')) return;
    lastFocus = document.activeElement;
    lastEnterT = performance.now();
    root.classList.add('wallpaper');
    resizeGrid(true);
    showHint();
    if (root.requestFullscreen) {
      try {
        var p = root.requestFullscreen({ navigationUI: 'hide' });
        if (p && p.catch) p.catch(function () {});
      } catch (e) { /* CSS-фолбэк */ }
    }
    setTimeout(function () { resizeGrid(true); }, 80);
    setTimeout(function () { resizeGrid(true); }, 320);
  }

  function restoreFocus() {
    var el = lastFocus;
    lastFocus = null;
    if (el && el !== document.body && typeof el.focus === 'function' && document.contains(el)) {
      try { el.focus({ preventScroll: true }); } catch (e) {}
    }
  }

  function closeWallpaper() {
    var wasWallpaper = root.classList.contains('wallpaper');
    root.classList.remove('wallpaper');
    exitHint.classList.remove('show');
    lastExitT = performance.now();
    if (wasWallpaper) restoreFocus();
    resizeGrid(true);
  }

  function leaveWallpaper() {
    closeWallpaper();
    if (document.fullscreenElement) {
      try {
        var p = document.exitFullscreen();
        if (p && p.catch) p.catch(function () {});
      } catch (e) {}
    }
  }

  document.addEventListener('fullscreenchange', function () {
    if (document.fullscreenElement) {
      resizeGrid(true);
    } else if (root.classList.contains('wallpaper')) {
      closeWallpaper();
    }
  });

  document.getElementById('btnApply').addEventListener('click', function () {
    // В Android-приложении кнопка открывает системный выбор живых обоев
    if (window.AsciiAndroid && typeof window.AsciiAndroid.applyWallpaper === 'function') {
      try { window.AsciiAndroid.applyWallpaper(); return; } catch (e) {}
    }
    enterWallpaper();
  });
  document.getElementById('btnExpand').addEventListener('click', function (e) {
    e.stopPropagation();
    enterWallpaper();
  });
  stage.addEventListener('click', function (e) {
    if (!root.classList.contains('wallpaper')) return;
    // второй клик двойного нажатия по кнопке входа не должен сразу закрывать обои
    if (performance.now() - lastEnterT < 400) return;
    e.stopPropagation();
    leaveWallpaper();
  });
  stage.addEventListener('dblclick', function () {
    if (root.classList.contains('wallpaper')) return;
    if (performance.now() - lastExitT < 600) return;
    enterWallpaper();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && root.classList.contains('wallpaper')) leaveWallpaper();
  });

  // ------------------------------------------------------------ animation loop
  var lastT = performance.now();
  var lastFrameT = lastT;
  var acc = 0;
  var tickScheduled = false;
  var reducedMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  function scheduleTick() {
    if (tickScheduled) return;
    tickScheduled = true;
    requestAnimationFrame(tick);
  }

  function renderFrame(simDt) {
    state.time += simDt;
    state.angle += simDt * settings.speed * Math.PI / 180;
    state.thickness = settings.thickness;
    grid.clear();
    activeScene.draw(grid, state);
    grid.render();
  }

  function tick(now) {
    tickScheduled = false;
    if (!activeScene || !grid.ready) { scheduleTick(); return; }

    if (reducedMotion && reducedMotion.matches) {
      // при включённом «уменьшении движения» показываем статичный кадр
      if (!needsFrame) return; // цикл засыпает до следующего изменения
      renderFrame(0);
      needsFrame = false;
      return;
    }

    var dt = (now - lastT) / 1000;
    lastT = now;
    if (dt < 0) dt = 0;
    if (dt > 0.25) dt = 0.25;
    acc += dt;
    var step = 1 / settings.fps;
    if (acc < step - 0.0005) { scheduleTick(); return; }

    var simDt = (now - lastFrameT) / 1000;
    if (simDt < 0) simDt = 0;
    if (simDt > 0.1) simDt = 0.1;
    lastFrameT = now;

    acc -= step;
    if (acc < 0) acc = 0; else if (acc > step) acc = step;

    needsFrame = false;
    renderFrame(simDt);
    scheduleTick();
  }

  function onMotionPrefChange() {
    lastT = performance.now();
    lastFrameT = lastT;
    acc = 0;
    needsFrame = true;
    scheduleTick();
  }
  if (reducedMotion) {
    if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', onMotionPrefChange);
    else if (reducedMotion.addListener) reducedMotion.addListener(onMotionPrefChange);
  }

  // ------------------------------------------------------------ PWA (только по http/https)
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }

  // ------------------------------------------------------------ Android-приложение (WebView-мост)
  function refreshAndroidUi() {
    var bridge = window.AsciiAndroid;
    if (!bridge) return;
    var active = false;
    try { active = !!bridge.isWallpaperActive(); } catch (e) {}
    var hint = document.getElementById('actionsHint');
    var key = document.querySelector('.apply-key');
    if (key) key.textContent = 'LIVE';
    if (hint) {
      hint.textContent = active
        ? 'Живые обои активны. Меняйте сцену и настройки — обои обновятся сразу. Кнопка откроет системный выбор обоев.'
        : 'Откроется системный выбор живых обоев. Выберите «ASCII-обои» и нажмите «Установить».';
    }
  }
  window.onAsciiAndroidResume = refreshAndroidUi;

  // ------------------------------------------------------------ boot
  var androidSynced = false;
  if (window.AsciiAndroid) {
    try {
      var nativeRaw = window.AsciiAndroid.getSettings();
      if (nativeRaw) sanitizeInto(settings, JSON.parse(nativeRaw));
      androidSynced = true;
    } catch (e) {}
  }
  densityInput.value = settings.density;
  speedInput.value = settings.speed;
  thickInput.value = settings.thickness;
  paintRange(densityInput);
  paintRange(speedInput);
  paintRange(thickInput);
  updateFpsButtons();
  syncColorControls();
  setScene(settings.scene);
  resizeGrid(true);
  if (androidSynced) {
    refreshAndroidUi();
    saveSettings();
  }
  lastT = performance.now();
  lastFrameT = lastT;
  scheduleTick();
})();
