/* ============================================================
   AsciiGrid — символьная сетка и быстрый рендер через атлас глифов
   ============================================================ */
(function (global) {
  'use strict';

  // Рампа плотности: от пустоты к самому плотному символу.
  var RAMP = ' .:-=+*#%@';

  function AsciiGrid(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.fontFamily = '"JetBrainsMono Nerd Font", "JetBrains Mono", "DejaVu Sans Mono", "Liberation Mono", monospace';
    this.cols = 0;
    this.rows = 0;
    this.cellW = 0;
    this.cellH = 0;
    this.W = 0;
    this.H = 0;
    this.ready = false;
    this.buf = null;
    this.zbuf = null;
    this.atlas = null;
    this.view = null;
    this._ratio = 0;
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

  AsciiGrid.prototype.resize = function (cssW, cssH, dpr, cols) {
    var W = Math.max(32, Math.round(cssW * dpr));
    var H = Math.max(32, Math.round(cssH * dpr));
    if (this.canvas.width !== W) this.canvas.width = W;
    if (this.canvas.height !== H) this.canvas.height = H;
    this.W = W;
    this.H = H;

    cols = Math.max(16, Math.min(260, cols | 0));
    var ratio = this.measureRatio();
    var cellW = Math.floor(W / cols);
    if (cellW < 2) {
      cellW = 2;
      cols = Math.min(260, Math.floor(W / cellW));
    }
    var fontPx = cellW / ratio;
    var cellH = Math.max(4, Math.round(fontPx * 1.12));
    var rows = Math.max(4, Math.floor(H / cellH));

    var gridW = cols * cellW;
    var gridH = rows * cellH;
    var minDim = Math.min(gridW, gridH);

    this.cols = cols;
    this.rows = rows;
    this.cellW = cellW;
    this.cellH = cellH;
    this.fontPx = fontPx;
    this.offX = Math.floor((W - gridW) / 2);
    this.offY = Math.floor((H - gridH) / 2);
    this.buf = new Float32Array(cols * rows);
    this.zbuf = new Float32Array(cols * rows);
    this.view = {
      cols: cols,
      rows: rows,
      cx: (cols - 1) / 2,
      cy: (rows - 1) / 2,
      cellW: cellW,
      cellH: cellH,
      S: minDim / 2,
      halfW: gridW / minDim,
      halfH: gridH / minDim
    };
    this.buildAtlas();
    this.ready = true;
  };

  AsciiGrid.prototype.buildAtlas = function () {
    var cellW = this.cellW;
    var cellH = this.cellH;
    var fontPx = this.fontPx;
    var n = RAMP.length - 1;
    var a = document.createElement('canvas');
    a.width = cellW * n;
    a.height = cellH;
    var c = a.getContext('2d');
    c.font = '700 ' + fontPx.toFixed(2) + 'px ' + this.fontFamily;
    c.textAlign = 'center';
    c.textBaseline = 'alphabetic';
    c.fillStyle = '#f3f8ef';
    var baseY = cellH / 2 + fontPx * 0.36;
    for (var i = 1; i < RAMP.length; i++) {
      c.fillText(RAMP[i], (i - 1) * cellW + cellW / 2, baseY);
    }
    this.atlas = a;
  };

  AsciiGrid.prototype.clear = function () {
    this.buf.fill(0);
    this.zbuf.fill(Infinity);
  };

  AsciiGrid.prototype.render = function () {
    var ctx = this.ctx;
    var W = this.W;
    var H = this.H;
    var buf = this.buf;
    var cols = this.cols;
    var rows = this.rows;
    var atlas = this.atlas;
    var cellW = this.cellW;
    var cellH = this.cellH;
    var offX = this.offX;
    var offY = this.offY;
    var N = RAMP.length;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#020403';
    ctx.fillRect(0, 0, W, H);

    for (var y = 0; y < rows; y++) {
      var ro = y * cols;
      var dy = offY + y * cellH;
      for (var x = 0; x < cols; x++) {
        var v = buf[ro + x];
        if (v < 0.095) continue;
        var idx = (v * N) | 0;
        if (idx >= N) idx = N - 1;
        if (idx < 1) continue;
        ctx.drawImage(atlas, (idx - 1) * cellW, 0, cellW, cellH, offX + x * cellW, dy, cellW, cellH);
      }
    }
  };

  global.AsciiGrid = AsciiGrid;
})(window);
