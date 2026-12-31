/* ============================================================
   AsciiGrid — символьная сетка и быстрый рендер через атлас глифов.
   Сетка всегда покрывает весь кадр от края до края (без пустых полос),
   поддерживает цвет/градиент символов и цвет/градиент фона.
   ============================================================ */
(function (global) {
  'use strict';

  // Рампа плотности: от пустоты к самому плотному символу.
  var RAMP = ' .:-=+*#%@';
  var GLYPH_COUNT = RAMP.length - 1; // 9 видимых глифов
  var GRAD_STOPS = 64;               // квантованные ступени градиента символов

  var DEFAULT_FG = '#f3f8ef';
  var DEFAULT_FG2 = '#bdf29b';
  var DEFAULT_BG = '#020403';
  var DEFAULT_BG2 = '#0b2419';

  function normHex(v, fallback) {
    if (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v)) return v.toLowerCase();
    return fallback;
  }

  function hexToRgb(hex) {
    return [
      parseInt(hex.slice(1, 3), 16),
      parseInt(hex.slice(3, 5), 16),
      parseInt(hex.slice(5, 7), 16)
    ];
  }

  function AsciiGrid(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.fontFamily = '"JetBrainsMono Nerd Font", "JetBrains Mono", "DejaVu Sans Mono", "Liberation Mono", monospace';
    this.cols = 0;
    this.rows = 0;
    this.cellW = 0;
    this.cellH = 0;
    this.tileW = 0;
    this.tileH = 0;
    this.W = 0;
    this.H = 0;
    this.ready = false;
    this.buf = null;
    this.zbuf = null;
    this.atlas = null;
    this.view = null;
    this._ratio = 0;
    this.colX = null;
    this.rowY = null;

    // стиль (цвета/градиенты)
    this._styleSig = '';
    this.fgColor = DEFAULT_FG;
    this.fgColor2 = DEFAULT_FG2;
    this.fgGradient = false;
    this.bgColor = DEFAULT_BG;
    this.bgColor2 = DEFAULT_BG2;
    this.bgGradient = false;
    this.gradDir = 'd';
    this.stops = 1;
    this._bgFill = null;
  }

  AsciiGrid.prototype.resetFontMetrics = function () {
    this._ratio = 0;
  };

  AsciiGrid.prototype.measureRatio = function () {
    if (this._ratio) return this._ratio;
    var c = document.createElement('canvas').getContext('2d');
    c.font = '700 100px ' + this.fontFamily;
    var w = c.measureText('MMMMMMMMMM').width / 10 / 100;
    this._ratio = (w > 0.2 && w < 1.2) ? w : 0.6;
    return this._ratio;
  };

  // Применяет цвета и градиенты. Пересобирает атлас, только если что-то изменилось.
  AsciiGrid.prototype.setStyle = function (style) {
    if (!style) return;
    var fg = normHex(style.fgColor, DEFAULT_FG);
    var fg2 = normHex(style.fgColor2, DEFAULT_FG2);
    var bg = normHex(style.bgColor, DEFAULT_BG);
    var bg2 = normHex(style.bgColor2, DEFAULT_BG2);
    var dir = (style.gradDir === 'v' || style.gradDir === 'h') ? style.gradDir : 'd';
    var fgGrad = !!style.fgGradient;
    var bgGrad = !!style.bgGradient;
    var sig = fg + '|' + fg2 + '|' + (fgGrad ? 1 : 0) + '|' + bg + '|' + bg2 + '|' + (bgGrad ? 1 : 0) + '|' + dir;
    if (sig === this._styleSig) return;
    this._styleSig = sig;
    this.fgColor = fg;
    this.fgColor2 = fg2;
    this.fgGradient = fgGrad;
    this.bgColor = bg;
    this.bgColor2 = bg2;
    this.bgGradient = bgGrad;
    this.gradDir = dir;
    this._bgFill = null;
    if (this.ready) this.buildAtlas();
  };

  // Сетка растягивается на весь кадр: остаток пикселей распределяется по столбцам/строкам.
  AsciiGrid.prototype.resize = function (cssW, cssH, dpr, cols) {
    var W = Math.max(32, Math.round(cssW * dpr));
    var H = Math.max(32, Math.round(cssH * dpr));
    if (this.canvas.width !== W) this.canvas.width = W;
    if (this.canvas.height !== H) this.canvas.height = H;
    this.W = W;
    this.H = H;

    cols = Math.max(16, Math.min(260, cols | 0));
    var ratio = this.measureRatio();
    var cellWf = W / cols;
    if (cellWf < 2) {
      cols = Math.max(4, Math.min(260, Math.floor(W / 2)));
      cellWf = W / cols;
    }
    var fontPx = cellWf / ratio;
    var rows = Math.max(4, Math.round(H / (fontPx * 1.12)));
    var cellHf = H / rows;

    this.cols = cols;
    this.rows = rows;
    this.cellW = cellWf;
    this.cellH = cellHf;
    this.fontPx = fontPx;
    this.tileW = Math.max(2, Math.ceil(cellWf));
    this.tileH = Math.max(4, Math.ceil(cellHf));

    // точные границы клеток в пикселях: последняя колонка/строка заканчивается ровно на W/H
    this.colX = new Int32Array(cols + 1);
    for (var i = 0; i <= cols; i++) this.colX[i] = Math.round(i * W / cols);
    this.rowY = new Int32Array(rows + 1);
    for (var j = 0; j <= rows; j++) this.rowY[j] = Math.round(j * H / rows);

    var minDim = Math.min(W, H);
    this.view = {
      cols: cols,
      rows: rows,
      cx: (cols - 1) / 2,
      cy: (rows - 1) / 2,
      cellW: cellWf,
      cellH: cellHf,
      S: minDim / 2,
      halfW: W / minDim,
      halfH: H / minDim
    };
    this.buf = new Float32Array(cols * rows);
    this.zbuf = new Float32Array(cols * rows);
    this._bgFill = null;
    this.ready = true;
    this.buildAtlas();
  };

  AsciiGrid.prototype.buildAtlas = function () {
    var stops = this.fgGradient ? GRAD_STOPS : 1;
    this.stops = stops;
    var tileW = this.tileW;
    var tileH = this.tileH;
    var a = document.createElement('canvas');
    a.width = stops * GLYPH_COUNT * tileW;
    a.height = tileH;
    var c = a.getContext('2d');
    c.font = '700 ' + this.fontPx.toFixed(2) + 'px ' + this.fontFamily;
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    var baseY = tileH / 2 + this.fontPx * 0.36;
    var c1 = hexToRgb(this.fgColor);
    var c2 = hexToRgb(this.fgGradient ? this.fgColor2 : this.fgColor);
    for (var s = 0; s < stops; s++) {
      var t = stops === 1 ? 0 : s / (stops - 1);
      var r = Math.round(c1[0] + (c2[0] - c1[0]) * t);
      var g = Math.round(c1[1] + (c2[1] - c1[1]) * t);
      var b = Math.round(c1[2] + (c2[2] - c1[2]) * t);
      c.fillStyle = 'rgb(' + r + ',' + g + ',' + b + ')';
      for (var i = 1; i < RAMP.length; i++) {
        var tile = s * GLYPH_COUNT + (i - 1);
        c.fillText(RAMP[i], tile * tileW + tileW / 2, baseY);
      }
    }
    this.atlas = a;
  };

  AsciiGrid.prototype.clear = function () {
    this.buf.fill(0);
    this.zbuf.fill(Infinity);
  };

  AsciiGrid.prototype._bgStyle = function () {
    var ctx = this.ctx;
    if (!this.bgGradient) return this.bgColor;
    if (!this._bgFill) {
      var g;
      if (this.gradDir === 'v') g = ctx.createLinearGradient(0, 0, 0, this.H);
      else if (this.gradDir === 'h') g = ctx.createLinearGradient(0, 0, this.W, 0);
      else g = ctx.createLinearGradient(0, 0, this.W, this.H);
      g.addColorStop(0, this.bgColor);
      g.addColorStop(1, this.bgColor2);
      this._bgFill = g;
    }
    return this._bgFill;
  };

  AsciiGrid.prototype.render = function () {
    var ctx = this.ctx;
    var W = this.W;
    var H = this.H;
    var buf = this.buf;
    var cols = this.cols;
    var rows = this.rows;
    var atlas = this.atlas;
    var tileW = this.tileW;
    var tileH = this.tileH;
    var stops = this.stops;
    var colX = this.colX;
    var rowY = this.rowY;
    var N = RAMP.length;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = this._bgStyle();
    ctx.fillRect(0, 0, W, H);

    for (var y = 0; y < rows; y++) {
      var ro = y * cols;
      var y0 = rowY[y];
      var y1 = rowY[y + 1];
      var dh = y1 - y0;
      var ty = (y + 0.5) / rows;
      for (var x = 0; x < cols; x++) {
        var v = buf[ro + x];
        if (v < 0.095) continue;
        var idx = (v * N) | 0;
        if (idx >= N) idx = N - 1;
        if (idx < 1) continue;
        var stop = 0;
        if (stops > 1) {
          var tx = (x + 0.5) / cols;
          var t = this.gradDir === 'v' ? ty : (this.gradDir === 'h' ? tx : (tx + ty) * 0.5);
          stop = (t * (stops - 1) + 0.5) | 0;
          if (stop >= stops) stop = stops - 1;
        }
        var tile = stop * GLYPH_COUNT + (idx - 1);
        var x0 = colX[x];
        ctx.drawImage(atlas, tile * tileW, 0, tileW, tileH, x0, y0, colX[x + 1] - x0, dh);
      }
    }
  };

  global.AsciiGrid = AsciiGrid;
})(window);
