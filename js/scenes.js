/* ============================================================
   ASCII-сцены: пять 3D-сюжетов, рисуемых символами
   ============================================================ */
(function (global) {
  'use strict';

  var TAU = Math.PI * 2;

  var META = [
    { id: 'fusilli',   tag: 'FUSILLI',    code: 'FUSILLI ×2',    title: 'Макароны',     desc: 'Fusilli · две спиральные макаронины' },
    { id: 'cubes',     tag: 'CUBES',      code: 'CUBES ×2',      title: 'Кубы',         desc: 'Два куба · чистый 3D-каркас' },
    { id: 'bigcube',   tag: 'BIG CUBE',   code: 'BIG CUBE',      title: 'Большой куб',  desc: 'Один куб · фиксированная дистанция' },
    { id: 'dna',       tag: 'DNA',        code: 'DNA HELIX',     title: 'ДНК',          desc: 'Двойная спираль · бесконечная диагональ' },
    { id: 'blackhole', tag: 'BLACK HOLE', code: 'EVENT HORIZON', title: 'Чёрная дыра',  desc: 'Аккреционный диск · фотонное кольцо' }
  ];

  // ------------------------------------------------------------ math
  // R = Rz(az) * Ry(ay) * Rx(ax), row-major 3x3
  function rotMat(ax, ay, az) {
    var cx = Math.cos(ax), sx = Math.sin(ax);
    var cy = Math.cos(ay), sy = Math.sin(ay);
    var cz = Math.cos(az), sz = Math.sin(az);
    return [
      cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx,
      sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx,
      -sy,     cy * sx,                cy * cx
    ];
  }

  function makeRng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function hash01(x, y) {
    var h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return h - Math.floor(h);
  }

  // Масштаб штрихов относительно плотности: при 96 колонках в превью — 1.0.
  // Толщина линий держится примерно одинаковой долей кадра в рабочем диапазоне
  // (на краях 40/200 колонок возможен небольшой запас из-за клампов 0.7…2.9).
  function resScale(view) {
    var r = (view.S / view.cellW) / 24;
    if (r < 0.7) r = 0.7;
    if (r > 2.9) r = 2.9;
    return r;
  }

  // ------------------------------------------------------------ grid primitives
  function markAt(G, gx, gy, v) {
    if (v <= 0) return;
    var x = Math.round(gx), y = Math.round(gy);
    if (x < 0 || x >= G.cols || y < 0 || y >= G.rows) return;
    var i = y * G.cols + x;
    if (v > G.buf[i]) G.buf[i] = v;
  }

  // Кисть: ближайшая клетка всегда закрашивается (линия без разрывов),
  // соседние — с весом, зависящим от расстояния и толщины.
  // r — радиус в клетках: ~0.5 — тонкая линия, 1.0 — жирная, 1.5 — широкая.
  function markBrush(G, gx, gy, v, r, shade) {
    if (v <= 0.02) return;
    var cols = G.cols, rows = G.rows, buf = G.buf;
    var cx = Math.round(gx), cy = Math.round(gy);
    var R = Math.max(1, Math.ceil(r));
    var vv = v * (shade == null ? 1 : shade);
    var lim = r + 0.5;
    for (var yy = cy - R; yy <= cy + R; yy++) {
      if (yy < 0 || yy >= rows) continue;
      var ddy = Math.abs(yy - gy);
      var rowOff = yy * cols;
      for (var xx = cx - R; xx <= cx + R; xx++) {
        if (xx < 0 || xx >= cols) continue;
        var w;
        if (xx === cx && yy === cy) {
          w = 1;
        } else {
          var ddx = Math.abs(xx - gx);
          var d = ddx > ddy ? ddx : ddy;
          w = lim - d;
          if (w <= 0) continue;
          if (w > 1) w = 1;
        }
        var n = hash01(xx + 1, yy + 1);
        var val = vv * w * (0.90 + 0.18 * n);
        var idx = rowOff + xx;
        if (val > buf[idx]) buf[idx] = val;
      }
    }
  }

  function markSegment(G, ax, ay, bx, by, va, vb, r) {
    var dx = bx - ax, dy = by - ay;
    var dist = Math.sqrt(dx * dx + dy * dy);
    var steps = Math.max(1, Math.ceil(dist * 1.6));
    for (var i = 0; i <= steps; i++) {
      var t = i / steps;
      markBrush(G, ax + dx * t, ay + dy * t, va + (vb - va) * t, r);
    }
  }

  function addCell(G, x, y, a) {
    if (a <= 0.0005 || x < 0 || x >= G.cols || y < 0 || y >= G.rows) return;
    var i = y * G.cols + x;
    var b = G.buf[i];
    G.buf[i] = b + a * (1 - b);
  }

  function addBilinear(G, gx, gy, a) {
    var x0 = Math.floor(gx), y0 = Math.floor(gy);
    var fx = gx - x0, fy = gy - y0;
    addCell(G, x0, y0, a * (1 - fx) * (1 - fy));
    addCell(G, x0 + 1, y0, a * fx * (1 - fy));
    addCell(G, x0, y0 + 1, a * (1 - fx) * fy);
    addCell(G, x0 + 1, y0 + 1, a * fx * fy);
  }

  // ============================================================ FUSILLI
  var fusilliGeo = null;

  function buildFusilli() {
    var pieces = [];
    var defs = [
      { tx: -0.24, ty: -0.10, tz: 0.02, rx: 1.08, ry: 0.22, rz: 0.56, phase: 0.0 },
      { tx: 0.24, ty: 0.12, tz: -0.04, rx: -1.08, ry: -0.22, rz: 0.56, phase: Math.PI * 0.85 }
    ];
    for (var d = 0; d < defs.length; d++) {
      var def = defs[d];
      var M = rotMat(def.rx, def.ry, def.rz);
      var pts = [];
      var nrms = [];
      var turns = 2.15, L = 2.05, R = 0.35, r = 0.24;
      var nt = 340, nf = 38;
      var total = turns * TAU;
      var jr = makeRng(1000 + d * 17);
      for (var i = 0; i <= nt; i++) {
        var t = (i + (jr() - 0.5) * 0.6) / nt;
        var th = t * total + def.phase;
        var cx0 = R * Math.cos(th), cy0 = R * Math.sin(th), cz0 = (t - 0.5) * L;
        var dx = -R * Math.sin(th) * total;
        var dy = R * Math.cos(th) * total;
        var dz = L;
        var tl = Math.sqrt(dx * dx + dy * dy + dz * dz);
        var tx = dx / tl, ty = dy / tl, tz = dz / tl;
        // N = normalize(cross(T, up))
        var nx = ty, ny = -tx;
        var nl = Math.sqrt(nx * nx + ny * ny) || 1;
        nx /= nl; ny /= nl;
        var nz = 0;
        // B = cross(T, N)
        var bx = ty * nz - tz * ny;
        var by = tz * nx - tx * nz;
        var bz = tx * ny - ty * nx;
        for (var j = 0; j < nf; j++) {
          var ph = ((j + jr()) / nf) * TAU;
          var c = Math.cos(ph), s = Math.sin(ph);
          var ox = c * nx + s * bx;
          var oy = c * ny + s * by;
          var oz = c * nz + s * bz;
          var px = cx0 + r * ox, py = cy0 + r * oy, pz = cz0 + r * oz;
          pts.push(
            def.tx + M[0] * px + M[1] * py + M[2] * pz,
            def.ty + M[3] * px + M[4] * py + M[5] * pz,
            def.tz + M[6] * px + M[7] * py + M[8] * pz
          );
          nrms.push(
            M[0] * ox + M[1] * oy + M[2] * oz,
            M[3] * ox + M[4] * oy + M[5] * oz,
            M[6] * ox + M[7] * oy + M[8] * oz
          );
        }
      }
      pieces.push({ pts: new Float32Array(pts), nrms: new Float32Array(nrms), count: pts.length / 3 });
    }

    var rnd = makeRng(77);
    var sparkles = [];
    for (var k = 0; k < 190; k++) {
      var a = rnd() * TAU;
      var b = Math.acos(rnd() * 2 - 1);
      var rr = 1.0 + rnd() * 0.85;
      sparkles.push({
        x: rr * Math.sin(b) * Math.cos(a),
        y: rr * Math.sin(b) * Math.sin(a) * 0.85,
        z: rr * Math.cos(b) * 0.75,
        ph: rnd() * TAU,
        sp: 0.7 + rnd() * 2.4,
        b: 0.24 + rnd() * 0.34
      });
    }

    fusilliGeo = { pieces: pieces, sparkles: sparkles };
    return fusilliGeo;
  }

  function drawFusilli(G, st) {
    if (!fusilliGeo) buildFusilli();
    var view = G.view, cols = G.cols, rows = G.rows;
    var buf = G.buf, zbuf = G.zbuf;
    var cw = view.cellW, ch = view.cellH;

    var pitch = 0.38 + 0.10 * Math.sin(st.angle * 0.55);
    var Rg = rotMat(pitch, st.angle, 0.10);
    var r0 = Rg[0], r1 = Rg[1], r2 = Rg[2], r3 = Rg[3], r4 = Rg[4], r5 = Rg[5], r6 = Rg[6], r7 = Rg[7], r8 = Rg[8];

    var camDist = 4.2, zoom = 0.76;
    var k = camDist * zoom * view.S;

    // свет
    var lx = -0.44, ly = 0.64, lz = 0.63;
    var ll = Math.sqrt(lx * lx + ly * ly + lz * lz);
    lx /= ll; ly /= ll; lz /= ll;
    var hx = lx, hy = ly, hz = lz + 1;
    var hl = Math.sqrt(hx * hx + hy * hy + hz * hz);
    hx /= hl; hy /= hl; hz /= hl;

    var pieces = fusilliGeo.pieces;
    for (var p = 0; p < pieces.length; p++) {
      var pc = pieces[p];
      var pts = pc.pts, nrms = pc.nrms, n = pc.count;
      for (var i = 0; i < n; i++) {
        var i3 = i * 3;
        var px = pts[i3], py = pts[i3 + 1], pz = pts[i3 + 2];
        var x = r0 * px + r1 * py + r2 * pz;
        var y = r3 * px + r4 * py + r5 * pz;
        var z = r6 * px + r7 * py + r8 * pz;
        var d = camDist - z;
        if (d < 0.35) continue;
        var sc = k / d;
        var gx = view.cx + (x * sc) / cw;
        var gy = view.cy - (y * sc) / ch;
        var cellX = Math.round(gx), cellY = Math.round(gy);
        if (cellX < 0 || cellX >= cols || cellY < 0 || cellY >= rows) continue;
        var idx = cellY * cols + cellX;
        if (d >= zbuf[idx]) continue;

        var nx = nrms[i3], ny = nrms[i3 + 1], nz = nrms[i3 + 2];
        var wx = r0 * nx + r1 * ny + r2 * nz;
        var wy = r3 * nx + r4 * ny + r5 * nz;
        var wz = r6 * nx + r7 * ny + r8 * nz;
        var ndl = wx * lx + wy * ly + wz * lz;
        if (ndl < 0) ndl = 0;
        var ndh = wx * hx + wy * hy + wz * hz;
        if (ndh < 0) ndh = 0;
        var ndv = wz > 0 ? wz : 0;
        var spec = Math.pow(ndh, 16);
        var rim = Math.pow(1 - ndv, 2.1);
        var df = 1.04 - (d - camDist) * 0.16;
        if (df > 1.05) df = 1.05; else if (df < 0.7) df = 0.7;
        var v = (0.18 + 0.74 * ndl + 0.48 * spec + 0.32 * rim) * df;
        if (v > 1) v = 1;
        zbuf[idx] = d;
        buf[idx] = v;
      }
    }

    // искры
    var sp = fusilliGeo.sparkles;
    var R2 = rotMat(pitch * 0.5, st.angle * 0.45 + 0.3, 0);
    var s0 = R2[0], s1 = R2[1], s2 = R2[2], s3 = R2[3], s4 = R2[4], s5 = R2[5], s6 = R2[6], s7 = R2[7], s8 = R2[8];
    for (var j = 0; j < sp.length; j++) {
      var q = sp[j];
      var X = s0 * q.x + s1 * q.y + s2 * q.z;
      var Y = s3 * q.x + s4 * q.y + s5 * q.z;
      var Z = s6 * q.x + s7 * q.y + s8 * q.z;
      var D = camDist - Z;
      if (D < 0.4) continue;
      var gx2 = view.cx + (X * k / D) / cw;
      var gy2 = view.cy - (Y * k / D) / ch;
      var tw = 0.5 + 0.5 * Math.sin(st.time * q.sp + q.ph);
      var v2 = q.b * (0.25 + 0.75 * tw);
      if (v2 > 0.1) markAt(G, gx2, gy2, v2);
    }
  }

  // ============================================================ CUBES / BIG CUBE
  var CUBE_V = [
    [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
    [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]
  ];
  var CUBE_E = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 4], [1, 5], [2, 6], [3, 7]
  ];

  function drawWireCube(G, view, camDist, M, cx3, cy3, cz3, size, r) {
    var k = camDist * view.S;
    var cw = view.cellW, ch = view.cellH;
    var pv = new Float32Array(24);
    for (var i = 0; i < 8; i++) {
      var vx = CUBE_V[i][0], vy = CUBE_V[i][1], vz = CUBE_V[i][2];
      var x = cx3 + size * (M[0] * vx + M[1] * vy + M[2] * vz);
      var y = cy3 + size * (M[3] * vx + M[4] * vy + M[5] * vz);
      var z = cz3 + size * (M[6] * vx + M[7] * vy + M[8] * vz);
      var d = camDist - z;
      if (d < 0.3) d = 0.3;
      var s = k / d;
      pv[i * 3] = view.cx + (x * s) / cw;
      pv[i * 3 + 1] = view.cy - (y * s) / ch;
      pv[i * 3 + 2] = d;
    }
    function df(d) {
      var f = 0.96 + (camDist - d) * 0.24;
      return f < 0.84 ? 0.84 : (f > 1.1 ? 1.1 : f);
    }
    for (var e = 0; e < 12; e++) {
      var ia = CUBE_E[e][0], ib = CUBE_E[e][1];
      var ax = pv[ia * 3], ay = pv[ia * 3 + 1], ad = pv[ia * 3 + 2];
      var bx = pv[ib * 3], by = pv[ib * 3 + 1], bd = pv[ib * 3 + 2];
      var va = df(ad), vb = df(bd);
      markSegment(G, ax, ay, bx, by, va, vb, r);
    }
    // акценты на углах
    for (var c = 0; c < 8; c++) {
      markBrush(G, pv[c * 3], pv[c * 3 + 1], df(pv[c * 3 + 2]) * 1.05, r + 0.3);
    }
  }

  function drawCubes(G, st) {
    var view = G.view;
    var a = st.angle;
    var rs = resScale(view);
    var r = (0.34 + 0.36 * st.thickness) * rs;
    // в узком портрете уменьшаем кубы, чтобы углы не выходили за край кадра
    var fit = Math.min(1, view.halfW / 1.75);
    var size = 0.32 * fit;
    var ox = Math.min(0.95, view.halfW * 0.58);
    var MA = rotMat(0.55 + a * 1.15, 0.35 + a * 0.95, 0.15 + a * 0.4);
    drawWireCube(G, view, 4.6, MA, -ox, 0.33, 0.0, size, r);
    var MB = rotMat(-0.35 - a * 0.95, 0.85 - a * 1.2, -0.2 - a * 0.5);
    drawWireCube(G, view, 4.6, MB, ox, -0.33, 0.08, size, r);
  }

  function drawBigCube(G, st) {
    var view = G.view;
    var a = st.angle;
    var rs = resScale(view);
    var r = (0.38 + 0.38 * st.thickness) * rs;
    var M = rotMat(0.44 + 0.15 * Math.sin(a * 0.75), a + 0.62, 0.10);
    drawWireCube(G, view, 4.5, M, 0, 0, 0, 0.53, r);
  }

  // ============================================================ DNA
  function drawDNA(G, st) {
    var view = G.view, cols = G.cols, rows = G.rows;
    var cw = view.cellW, ch = view.cellH, S = view.S;
    var halfW = view.halfW, halfH = view.halfH;
    var diag = Math.sqrt(halfW * halfW + halfH * halfH);
    var ux = halfW / diag, uy = halfH / diag;   // ось: из левого нижнего угла в правый верхний
    var vx = -uy, vy = ux;                        // перпендикуляр в плоскости экрана
    // спираль длиннее диагонали кадра — «бесконечная» и всегда доходит до краёв
    var L = diag * 1.22;
    var R = 0.60;
    var turns = 3.6;
    var k = turns * TAU / (2 * diag);
    var spin = st.angle * 1.65 + 0.9;
    var camDist = 5.2;
    var zoom = 0.94;
    var t = st.thickness;
    var rs = resScale(view);
    var rStrand = (0.40 + 0.46 * t) * rs;
    var rRung = (0.20 + 0.28 * t) * rs;
    var minCell = Math.min(cw, ch);
    var du = 0.5 * minCell / S;
    var steps = Math.ceil((2 * L) / du);

    // две нити
    for (var pass = 0; pass < 2; pass++) {
      var off = pass * Math.PI;
      for (var i = 0; i <= steps; i++) {
        var u = -L + (2 * L) * (i / steps);
        var ph = k * u + spin + off;
        var v = R * Math.cos(ph);
        var z = R * Math.sin(ph) * 0.9;
        var x = u * ux + v * vx;
        var y = u * uy + v * vy;
        var f = camDist / (camDist - z);
        var gx = view.cx + (x * zoom * f * S) / cw;
        var gy = view.cy - (y * zoom * f * S) / ch;
        var df = 0.82 + 0.22 * (z / (R * 0.9) * 0.5 + 0.5);
        markBrush(G, gx, gy, 1.06 * df, rStrand);
      }
    }

    // перемычки-пары оснований (пунктиром)
    var lambda = TAU / k;
    var spacing = lambda / 8;
    var nR = Math.floor(L / spacing);
    for (var m = -nR; m <= nR; m++) {
      var u0 = m * spacing;
      var ph0 = k * u0 + spin;
      var c0 = Math.cos(ph0), s0 = Math.sin(ph0);
      var ax = u0 * ux + (R * c0) * vx, ay = u0 * uy + (R * c0) * vy, az = R * s0 * 0.9;
      var bx = u0 * ux - (R * c0) * vx, by = u0 * uy - (R * c0) * vy, bz = -R * s0 * 0.9;
      var fa = camDist / (camDist - az), fb = camDist / (camDist - bz);
      var gxa = view.cx + (ax * zoom * fa * S) / cw, gya = view.cy - (ay * zoom * fa * S) / ch;
      var gxb = view.cx + (bx * zoom * fb * S) / cw, gyb = view.cy - (by * zoom * fb * S) / ch;
      var dxs = gxb - gxa, dys = gyb - gya;
      var len = Math.sqrt(dxs * dxs + dys * dys);
      if (len < 0.35) continue;
      var rsteps = Math.max(1, Math.ceil(len * 1.7));
      for (var q = 0; q <= rsteps; q++) {
        var s = q / rsteps;
        var dash = Math.floor((s * len + m * 1.37) / 1.6);
        if (dash & 1) continue;
        var zz = az + (bz - az) * s;
        var dfz = 0.76 + 0.30 * (zz / (R * 0.9) * 0.5 + 0.5);
        markBrush(G, gxa + dxs * s, gya + dys * s, 0.90 * dfz, rRung);
      }
    }
  }

  // ============================================================ BLACK HOLE
  var bhGeo = null;

  function buildBH() {
    var rIn = 0.60, rOut = 1.86;
    var N = 2600;
    var rnd = makeRng(9001);
    var parts = new Float32Array(N * 8);
    for (var i = 0; i < N; i++) {
      var u = rnd();
      var r = rIn + (rOut - rIn) * Math.pow(u, 1.35);
      var rn = (r - rIn) / (rOut - rIn);
      var th = rnd() * TAU;
      var h = (rnd() - 0.5) * 0.045 * (0.6 + 0.6 * rn);
      var b = 0.36 + 0.54 * Math.pow(rnd(), 1.5);
      var o = i * 8;
      parts[o] = r;
      parts[o + 1] = th;
      parts[o + 2] = h;
      parts[o + 3] = b;
      parts[o + 4] = rnd() * TAU;
      parts[o + 5] = 1.4 + rnd() * 2.6;
      parts[o + 6] = rn;
      parts[o + 7] = rnd();
    }
    var rnd2 = makeRng(424242);
    var stars = [];
    for (var j = 0; j < 380; j++) {
      stars.push({
        x: rnd2() * 2 - 1,
        y: rnd2() * 2 - 1,
        ph: rnd2() * TAU,
        sp: 0.4 + rnd2() * 2.4,
        b: 0.14 + rnd2() * 0.44
      });
    }
    bhGeo = { parts: parts, count: N, stars: stars, rIn: rIn, rOut: rOut };
    return bhGeo;
  }

  function drawBlackHole(G, st) {
    if (!bhGeo) buildBH();
    var view = G.view, cols = G.cols, rows = G.rows;
    var cw = view.cellW, ch = view.cellH, S = view.S;
    var camDist = 5.6;
    var tilt = 1.32;
    var cosT = Math.cos(tilt), sinT = Math.sin(tilt);
    var rShadow = 0.58;
    var rPh = 0.60;
    var t = st.thickness;
    var rs = resScale(view);

    // звёздное поле на весь экран
    var stars = bhGeo.stars;
    for (var s = 0; s < stars.length; s++) {
      var q = stars[s];
      var sgx = view.cx + q.x * (cols - 1) * 0.5;
      var sgy = view.cy + q.y * (rows - 1) * 0.5;
      var sdx = ((sgx - view.cx) * cw) / S;
      var sdy = ((sgy - view.cy) * ch) / S;
      if (sdx * sdx + sdy * sdy < rPh * rPh * 0.88) continue;
      var tw = 0.5 + 0.5 * Math.sin(st.time * q.sp + q.ph);
      var sv = q.b * (0.3 + 0.7 * tw);
      if (sv > 0.095) markAt(G, sgx, sgy, sv);
    }

    // частицы аккреционного диска
    var parts = bhGeo.parts, N = bhGeo.count;
    var orbitK = 2.3, refR = 1.0;
    for (var i = 0; i < N; i++) {
      var o = i * 8;
      var r = parts[o];
      var th0 = parts[o + 1];
      var h = parts[o + 2];
      var b = parts[o + 3];
      var twPh = parts[o + 4];
      var twSp = parts[o + 5];
      var rn = parts[o + 6];
      var omega = orbitK * Math.pow(refR / r, 1.5);
      var th = th0 + st.angle * omega;
      var c = Math.cos(th), sn = Math.sin(th);
      var yl = r * sn;
      var wy = yl * cosT - h * sinT;
      var wz = yl * sinT + h * cosT;
      var d = camDist - wz;
      var f = camDist / d;
      var sx = r * c * f, sy = wy * f;
      if (sx * sx + sy * sy < rShadow * rShadow) continue;
      var gx = view.cx + (sx * S) / cw;
      var gy = view.cy - (sy * S) / ch;
      var radial = 1.14 - 0.5 * rn;
      var doppler = 0.90 + 0.20 * c;
      var twk = 0.84 + 0.16 * Math.sin(st.time * twSp + twPh);
      var amt = b * radial * doppler * twk * 0.19;
      addBilinear(G, gx, gy, amt);

      // короткий штрих-хвост по орбите (длина ~1.5 клетки при любой плотности)
      var dTh = Math.min(0.05, (1.5 * cw) / (r * f * S));
      var th2 = th - dTh;
      var c2 = Math.cos(th2), s2 = Math.sin(th2);
      var wy2 = r * s2 * cosT - h * sinT;
      var wz2 = r * s2 * sinT + h * cosT;
      var f2 = camDist / (camDist - wz2);
      var sx2 = r * c2 * f2, sy2 = wy2 * f2;
      if (sx2 * sx2 + sy2 * sy2 >= rShadow * rShadow) {
        addBilinear(G, view.cx + (sx2 * S) / cw, view.cy - (sy2 * S) / ch, amt * 0.42);
      }
    }

    // фотонное кольцо (круг в экранных координатах)
    var rx0 = rPh * S / cw;
    var ry0 = rPh * S / ch;
    var circum = Math.PI * (rx0 + ry0);
    var rings = [
      { sc: 1.065, v: 0.92, r: (0.34 + 0.30 * t) * rs },
      { sc: 1.0,   v: 1.12, r: (0.52 + 0.42 * t) * rs },
      { sc: 0.915, v: 0.96, r: (0.34 + 0.30 * t) * rs }
    ];
    for (var rr = 0; rr < rings.length; rr++) {
      var ring = rings[rr];
      var rsx = rx0 * ring.sc, rsy = ry0 * ring.sc;
      var steps = Math.max(24, Math.ceil(circum * ring.sc * 1.7));
      for (var kk = 0; kk < steps; kk++) {
        var ang = (kk / steps) * TAU;
        var dopp = 0.92 + 0.12 * Math.cos(ang - 0.4);
        markBrush(G, view.cx + Math.cos(ang) * rsx, view.cy + Math.sin(ang) * rsy, ring.v * dopp, ring.r);
      }
    }
  }

  // ============================================================ registry
  var DRAW = {
    fusilli: drawFusilli,
    cubes: drawCubes,
    bigcube: drawBigCube,
    dna: drawDNA,
    blackhole: drawBlackHole
  };

  var cache = Object.create(null);
  function get(id) {
    if (cache[id]) return cache[id];
    var meta = null;
    for (var i = 0; i < META.length; i++) if (META[i].id === id) meta = META[i];
    if (!meta) return null;
    var scene = { id: id, meta: meta, draw: DRAW[id] };
    cache[id] = scene;
    return scene;
  }

  global.AsciiScenes = { META: META, get: get };
})(window);
