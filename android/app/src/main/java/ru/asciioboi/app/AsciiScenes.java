package ru.asciioboi.app;

/**
 * Пять ASCII-сцен для живых обоев — порт js/scenes.js на Java.
 * Вся математика (проекции, z-буфер, кисти, частицы) повторяет веб-версию.
 */
final class SceneState {
    float angle = 0f;
    float time = 0f;
    float thickness = 1f;
}

interface Scene {
    void draw(AsciiGrid G, SceneState st);
}

final class AsciiScenes {
    static final float TAU = (float) (Math.PI * 2.0);

    private AsciiScenes() {}

    static Scene create(String id) {
        if ("fusilli".equals(id)) return new FusilliScene();
        if ("cubes".equals(id)) return new CubesScene();
        if ("bigcube".equals(id)) return new BigCubeScene();
        if ("dna".equals(id)) return new DnaScene();
        if ("blackhole".equals(id)) return new BlackHoleScene();
        return new DnaScene();
    }

    // ------------------------------------------------------------ RNG / hash / math

    static final class Rng {
        private int s;

        Rng(int seed) {
            s = seed;
        }

        float next() {
            s = s * 1664525 + 1013904223;
            return (s & 0xFFFFFFFFL) / 4294967296f;
        }
    }

    static float hash01(float x, float y) {
        double h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
        return (float) (h - Math.floor(h));
    }

    /** R = Rz(az) * Ry(ay) * Rx(ax), row-major 3x3 */
    static float[] rotMat(float ax, float ay, float az) {
        float cx = (float) Math.cos(ax), sx = (float) Math.sin(ax);
        float cy = (float) Math.cos(ay), sy = (float) Math.sin(ay);
        float cz = (float) Math.cos(az), sz = (float) Math.sin(az);
        return new float[] {
            cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx,
            sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx,
            -sy,     cy * sx,                cy * cx
        };
    }

    /** Масштаб штрихов относительно плотности (как resScale в JS). */
    static float resScale(AsciiGrid G) {
        float r = (G.S / G.cellW) / 24f;
        if (r < 0.7f) r = 0.7f;
        if (r > 2.9f) r = 2.9f;
        return r;
    }

    // ------------------------------------------------------------ grid primitives

    static void markAt(AsciiGrid G, float gx, float gy, float v) {
        if (v <= 0f) return;
        int x = Math.round(gx), y = Math.round(gy);
        if (x < 0 || x >= G.cols || y < 0 || y >= G.rows) return;
        int i = y * G.cols + x;
        if (v > G.buf[i]) G.buf[i] = v;
    }

    /**
     * Кисть: ближайшая клетка закрашивается всегда (линия без разрывов),
     * соседние — с весом, зависящим от расстояния и толщины.
     */
    static void markBrush(AsciiGrid G, float gx, float gy, float v, float r) {
        if (v <= 0.02f) return;
        int cols = G.cols, rows = G.rows;
        float[] buf = G.buf;
        int cx = Math.round(gx), cy = Math.round(gy);
        int R = Math.max(1, (int) Math.ceil(r));
        float lim = r + 0.5f;
        for (int yy = cy - R; yy <= cy + R; yy++) {
            if (yy < 0 || yy >= rows) continue;
            float ddy = Math.abs(yy - gy);
            int rowOff = yy * cols;
            for (int xx = cx - R; xx <= cx + R; xx++) {
                if (xx < 0 || xx >= cols) continue;
                float w;
                if (xx == cx && yy == cy) {
                    w = 1f;
                } else {
                    float ddx = Math.abs(xx - gx);
                    float d = ddx > ddy ? ddx : ddy;
                    w = lim - d;
                    if (w <= 0f) continue;
                    if (w > 1f) w = 1f;
                }
                float n = hash01(xx + 1, yy + 1);
                float val = v * w * (0.90f + 0.18f * n);
                int idx = rowOff + xx;
                if (val > buf[idx]) buf[idx] = val;
            }
        }
    }

    static void markSegment(AsciiGrid G, float ax, float ay, float bx, float by, float va, float vb, float r) {
        float dx = bx - ax, dy = by - ay;
        float dist = (float) Math.sqrt(dx * dx + dy * dy);
        int steps = Math.max(1, (int) Math.ceil(dist * 1.6f));
        for (int i = 0; i <= steps; i++) {
            float t = (float) i / steps;
            markBrush(G, ax + dx * t, ay + dy * t, va + (vb - va) * t, r);
        }
    }

    static void addCell(AsciiGrid G, int x, int y, float a) {
        if (a <= 0.0005f || x < 0 || x >= G.cols || y < 0 || y >= G.rows) return;
        int i = y * G.cols + x;
        float b = G.buf[i];
        G.buf[i] = b + a * (1f - b);
    }

    static void addBilinear(AsciiGrid G, float gx, float gy, float a) {
        int x0 = (int) Math.floor(gx), y0 = (int) Math.floor(gy);
        float fx = gx - x0, fy = gy - y0;
        addCell(G, x0, y0, a * (1f - fx) * (1f - fy));
        addCell(G, x0 + 1, y0, a * fx * (1f - fy));
        addCell(G, x0, y0 + 1, a * (1f - fx) * fy);
        addCell(G, x0 + 1, y0 + 1, a * fx * fy);
    }

    // ------------------------------------------------------------ cubes wireframe

    private static final float[][] CUBE_V = {
        {-1, -1, -1}, {1, -1, -1}, {1, 1, -1}, {-1, 1, -1},
        {-1, -1, 1}, {1, -1, 1}, {1, 1, 1}, {-1, 1, 1}
    };
    private static final int[][] CUBE_E = {
        {0, 1}, {1, 2}, {2, 3}, {3, 0},
        {4, 5}, {5, 6}, {6, 7}, {7, 4},
        {0, 4}, {1, 5}, {2, 6}, {3, 7}
    };

    private static float wireDf(float d, float camDist) {
        float f = 0.96f + (camDist - d) * 0.24f;
        if (f < 0.84f) f = 0.84f;
        else if (f > 1.1f) f = 1.1f;
        return f;
    }

    static void drawWireCube(AsciiGrid G, float camDist, float[] M,
                             float cx3, float cy3, float cz3, float size, float r) {
        float k = camDist * G.S;
        float cw = G.cellW, ch = G.cellH;
        float[] pv = new float[24];
        for (int i = 0; i < 8; i++) {
            float vx = CUBE_V[i][0], vy = CUBE_V[i][1], vz = CUBE_V[i][2];
            float x = cx3 + size * (M[0] * vx + M[1] * vy + M[2] * vz);
            float y = cy3 + size * (M[3] * vx + M[4] * vy + M[5] * vz);
            float z = cz3 + size * (M[6] * vx + M[7] * vy + M[8] * vz);
            float d = camDist - z;
            if (d < 0.3f) d = 0.3f;
            float s = k / d;
            pv[i * 3] = G.cx + (x * s) / cw;
            pv[i * 3 + 1] = G.cy - (y * s) / ch;
            pv[i * 3 + 2] = d;
        }
        for (int e = 0; e < 12; e++) {
            int ia = CUBE_E[e][0], ib = CUBE_E[e][1];
            markSegment(G,
                pv[ia * 3], pv[ia * 3 + 1],
                pv[ib * 3], pv[ib * 3 + 1],
                wireDf(pv[ia * 3 + 2], camDist),
                wireDf(pv[ib * 3 + 2], camDist),
                r);
        }
        for (int c = 0; c < 8; c++) {
            markBrush(G, pv[c * 3], pv[c * 3 + 1], wireDf(pv[c * 3 + 2], camDist) * 1.05f, r + 0.3f);
        }
    }
}

// ============================================================ FUSILLI

final class FusilliScene implements Scene {
    private static final int NT = 340;
    private static final int NF = 38;
    private static final int PER_PIECE = (NT + 1) * NF;
    private static final int SPARKLES = 190;

    private static float[][] pts, nrms;
    private static float[] spark; // x, y, z, ph, sp, b
    private static boolean built = false;

    private static void ensureBuilt() {
        if (built) return;
        pts = new float[2][PER_PIECE * 3];
        nrms = new float[2][PER_PIECE * 3];

        float[] tx = {-0.24f, 0.24f};
        float[] ty = {-0.10f, 0.12f};
        float[] tz = {0.02f, -0.04f};
        float[] rx = {1.08f, -1.08f};
        float[] ry = {0.22f, -0.22f};
        float[] rz = {0.56f, 0.56f};
        float[] phase = {0f, (float) (Math.PI * 0.85)};

        float turns = 2.15f, L = 2.05f, R = 0.35f, r = 0.24f;
        float total = turns * AsciiScenes.TAU;

        for (int d = 0; d < 2; d++) {
            float[] M = AsciiScenes.rotMat(rx[d], ry[d], rz[d]);
            AsciiScenes.Rng jr = new AsciiScenes.Rng(1000 + d * 17);
            float[] pp = pts[d];
            float[] nn = nrms[d];
            int idx = 0;
            for (int i = 0; i <= NT; i++) {
                float t = (i + (jr.next() - 0.5f) * 0.6f) / NT;
                float th = t * total + phase[d];
                float cx0 = R * (float) Math.cos(th);
                float cy0 = R * (float) Math.sin(th);
                float cz0 = (t - 0.5f) * L;
                float dx = -R * (float) Math.sin(th) * total;
                float dy = R * (float) Math.cos(th) * total;
                float dz = L;
                float tl = (float) Math.sqrt(dx * dx + dy * dy + dz * dz);
                float txv = dx / tl, tyv = dy / tl, tzv = dz / tl;
                float nx = tyv, ny = -txv;
                float nl = (float) Math.sqrt(nx * nx + ny * ny);
                if (nl == 0f) nl = 1f;
                nx /= nl;
                ny /= nl;
                float nz = 0f;
                float bx = tyv * nz - tzv * ny;
                float by = tzv * nx - txv * nz;
                float bz = txv * ny - tyv * nx;
                for (int j = 0; j < NF; j++) {
                    float ph = ((j + jr.next()) / NF) * AsciiScenes.TAU;
                    float c = (float) Math.cos(ph), s = (float) Math.sin(ph);
                    float ox = c * nx + s * bx;
                    float oy = c * ny + s * by;
                    float oz = c * nz + s * bz;
                    float px = cx0 + r * ox, py = cy0 + r * oy, pz = cz0 + r * oz;
                    pp[idx] = tx[d] + M[0] * px + M[1] * py + M[2] * pz;
                    pp[idx + 1] = ty[d] + M[3] * px + M[4] * py + M[5] * pz;
                    pp[idx + 2] = tz[d] + M[6] * px + M[7] * py + M[8] * pz;
                    nn[idx] = M[0] * ox + M[1] * oy + M[2] * oz;
                    nn[idx + 1] = M[3] * ox + M[4] * oy + M[5] * oz;
                    nn[idx + 2] = M[6] * ox + M[7] * oy + M[8] * oz;
                    idx += 3;
                }
            }
        }

        spark = new float[SPARKLES * 6];
        AsciiScenes.Rng rnd = new AsciiScenes.Rng(77);
        for (int k = 0; k < SPARKLES; k++) {
            float a = rnd.next() * AsciiScenes.TAU;
            float b = (float) Math.acos(rnd.next() * 2f - 1f);
            float rr = 1.0f + rnd.next() * 0.85f;
            float sb = (float) Math.sin(b);
            int o = k * 6;
            spark[o] = rr * sb * (float) Math.cos(a);
            spark[o + 1] = rr * sb * (float) Math.sin(a) * 0.85f;
            spark[o + 2] = rr * (float) Math.cos(b) * 0.75f;
            spark[o + 3] = rnd.next() * AsciiScenes.TAU;
            spark[o + 4] = 0.7f + rnd.next() * 2.4f;
            spark[o + 5] = 0.24f + rnd.next() * 0.34f;
        }
        built = true;
    }

    @Override
    public void draw(AsciiGrid G, SceneState st) {
        ensureBuilt();
        int cols = G.cols, rows = G.rows;
        float[] buf = G.buf, zbuf = G.zbuf;
        float cw = G.cellW, ch = G.cellH;

        float pitch = 0.38f + 0.10f * (float) Math.sin(st.angle * 0.55f);
        float[] Rg = AsciiScenes.rotMat(pitch, st.angle, 0.10f);
        float r0 = Rg[0], r1 = Rg[1], r2 = Rg[2], r3 = Rg[3], r4 = Rg[4], r5 = Rg[5], r6 = Rg[6], r7 = Rg[7], r8 = Rg[8];

        float camDist = 4.2f, zoom = 0.76f;
        float k = camDist * zoom * G.S;

        float lx = -0.44f, ly = 0.64f, lz = 0.63f;
        float ll = (float) Math.sqrt(lx * lx + ly * ly + lz * lz);
        lx /= ll; ly /= ll; lz /= ll;
        float hx = lx, hy = ly, hz = lz + 1f;
        float hl = (float) Math.sqrt(hx * hx + hy * hy + hz * hz);
        hx /= hl; hy /= hl; hz /= hl;

        for (int p = 0; p < 2; p++) {
            float[] pp = pts[p];
            float[] nn = nrms[p];
            int n = PER_PIECE;
            for (int i = 0; i < n; i++) {
                int i3 = i * 3;
                float px = pp[i3], py = pp[i3 + 1], pz = pp[i3 + 2];
                float x = r0 * px + r1 * py + r2 * pz;
                float y = r3 * px + r4 * py + r5 * pz;
                float z = r6 * px + r7 * py + r8 * pz;
                float d = camDist - z;
                if (d < 0.35f) continue;
                float sc = k / d;
                float gx = G.cx + (x * sc) / cw;
                float gy = G.cy - (y * sc) / ch;
                int cellX = Math.round(gx), cellY = Math.round(gy);
                if (cellX < 0 || cellX >= cols || cellY < 0 || cellY >= rows) continue;
                int idx = cellY * cols + cellX;
                if (d >= zbuf[idx]) continue;

                float nx = nn[i3], ny = nn[i3 + 1], nz = nn[i3 + 2];
                float wx = r0 * nx + r1 * ny + r2 * nz;
                float wy = r3 * nx + r4 * ny + r5 * nz;
                float wz = r6 * nx + r7 * ny + r8 * nz;
                float ndl = wx * lx + wy * ly + wz * lz;
                if (ndl < 0f) ndl = 0f;
                float ndh = wx * hx + wy * hy + wz * hz;
                if (ndh < 0f) ndh = 0f;
                float ndv = wz > 0f ? wz : 0f;
                float spec = (float) Math.pow(ndh, 16);
                float rim = (float) Math.pow(1f - ndv, 2.1);
                float df = 1.04f - (d - camDist) * 0.16f;
                if (df > 1.05f) df = 1.05f;
                else if (df < 0.7f) df = 0.7f;
                float v = (0.18f + 0.74f * ndl + 0.48f * spec + 0.32f * rim) * df;
                if (v > 1f) v = 1f;
                zbuf[idx] = d;
                buf[idx] = v;
            }
        }

        // искры
        float[] R2 = AsciiScenes.rotMat(pitch * 0.5f, st.angle * 0.45f + 0.3f, 0f);
        float s0 = R2[0], s1 = R2[1], s2 = R2[2], s3 = R2[3], s4 = R2[4], s5 = R2[5], s6 = R2[6], s7 = R2[7], s8 = R2[8];
        for (int j = 0; j < SPARKLES; j++) {
            int o = j * 6;
            float qx = spark[o], qy = spark[o + 1], qz = spark[o + 2];
            float X = s0 * qx + s1 * qy + s2 * qz;
            float Y = s3 * qx + s4 * qy + s5 * qz;
            float Z = s6 * qx + s7 * qy + s8 * qz;
            float D = camDist - Z;
            if (D < 0.4f) continue;
            float gx2 = G.cx + (X * k / D) / cw;
            float gy2 = G.cy - (Y * k / D) / ch;
            float tw = 0.5f + 0.5f * (float) Math.sin(st.time * spark[o + 4] + spark[o + 3]);
            float v2 = spark[o + 5] * (0.25f + 0.75f * tw);
            if (v2 > 0.1f) AsciiScenes.markAt(G, gx2, gy2, v2);
        }
    }
}

// ============================================================ CUBES

final class CubesScene implements Scene {
    @Override
    public void draw(AsciiGrid G, SceneState st) {
        float a = st.angle;
        float rs = AsciiScenes.resScale(G);
        float r = (0.34f + 0.36f * st.thickness) * rs;
        // в узком портрете уменьшаем кубы, чтобы углы не выходили за край кадра
        float fit = Math.min(1f, G.halfW / 1.75f);
        float size = 0.32f * fit;
        float ox = Math.min(0.95f, G.halfW * 0.58f);
        float[] MA = AsciiScenes.rotMat(0.55f + a * 1.15f, 0.35f + a * 0.95f, 0.15f + a * 0.4f);
        AsciiScenes.drawWireCube(G, 4.6f, MA, -ox, 0.33f, 0.0f, size, r);
        float[] MB = AsciiScenes.rotMat(-0.35f - a * 0.95f, 0.85f - a * 1.2f, -0.2f - a * 0.5f);
        AsciiScenes.drawWireCube(G, 4.6f, MB, ox, -0.33f, 0.08f, size, r);
    }
}

// ============================================================ BIG CUBE

final class BigCubeScene implements Scene {
    @Override
    public void draw(AsciiGrid G, SceneState st) {
        float a = st.angle;
        float rs = AsciiScenes.resScale(G);
        float r = (0.38f + 0.38f * st.thickness) * rs;
        float[] M = AsciiScenes.rotMat(0.44f + 0.15f * (float) Math.sin(a * 0.75f), a + 0.62f, 0.10f);
        AsciiScenes.drawWireCube(G, 4.5f, M, 0f, 0f, 0f, 0.53f, r);
    }
}

// ============================================================ DNA

final class DnaScene implements Scene {
    @Override
    public void draw(AsciiGrid G, SceneState st) {
        float halfW = G.halfW, halfH = G.halfH;
        float diag = (float) Math.sqrt(halfW * halfW + halfH * halfH);
        float ux = halfW / diag, uy = halfH / diag;
        float vx = -uy, vy = ux;
        float L = diag * 1.22f;
        float R = 0.60f;
        float turns = 3.6f;
        float k = turns * AsciiScenes.TAU / (2f * diag);
        float spin = st.angle * 1.65f + 0.9f;
        float camDist = 5.2f, zoom = 0.94f;
        float t = st.thickness;
        float rs = AsciiScenes.resScale(G);
        float rStrand = (0.40f + 0.46f * t) * rs;
        float rRung = (0.20f + 0.28f * t) * rs;
        float cw = G.cellW, ch = G.cellH, S = G.S;
        float minCell = Math.min(cw, ch);
        float du = 0.5f * minCell / S;
        int steps = (int) Math.ceil((2f * L) / du);

        for (int pass = 0; pass < 2; pass++) {
            float off = pass * (float) Math.PI;
            for (int i = 0; i <= steps; i++) {
                float u = -L + (2f * L) * ((float) i / steps);
                float ph = k * u + spin + off;
                float v = R * (float) Math.cos(ph);
                float z = R * (float) Math.sin(ph) * 0.9f;
                float x = u * ux + v * vx;
                float y = u * uy + v * vy;
                float f = camDist / (camDist - z);
                float gx = G.cx + (x * zoom * f * S) / cw;
                float gy = G.cy - (y * zoom * f * S) / ch;
                float df = 0.82f + 0.22f * (z / (R * 0.9f) * 0.5f + 0.5f);
                AsciiScenes.markBrush(G, gx, gy, 1.06f * df, rStrand);
            }
        }

        float lambda = AsciiScenes.TAU / k;
        float spacing = lambda / 8f;
        int nR = (int) Math.floor(L / spacing);
        for (int m = -nR; m <= nR; m++) {
            float u0 = m * spacing;
            float ph0 = k * u0 + spin;
            float c0 = (float) Math.cos(ph0), s0 = (float) Math.sin(ph0);
            float ax = u0 * ux + (R * c0) * vx, ay = u0 * uy + (R * c0) * vy, az = R * s0 * 0.9f;
            float bx = u0 * ux - (R * c0) * vx, by = u0 * uy - (R * c0) * vy, bz = -R * s0 * 0.9f;
            float fa = camDist / (camDist - az), fb = camDist / (camDist - bz);
            float gxa = G.cx + (ax * zoom * fa * S) / cw;
            float gya = G.cy - (ay * zoom * fa * S) / ch;
            float gxb = G.cx + (bx * zoom * fb * S) / cw;
            float gyb = G.cy - (by * zoom * fb * S) / ch;
            float dxs = gxb - gxa, dys = gyb - gya;
            float len = (float) Math.sqrt(dxs * dxs + dys * dys);
            if (len < 0.35f) continue;
            int rsteps = Math.max(1, (int) Math.ceil(len * 1.7f));
            for (int q = 0; q <= rsteps; q++) {
                float s = (float) q / rsteps;
                int dash = (int) Math.floor((s * len + m * 1.37f) / 1.6f);
                if ((dash & 1) == 1) continue;
                float zz = az + (bz - az) * s;
                float dfz = 0.76f + 0.30f * (zz / (R * 0.9f) * 0.5f + 0.5f);
                AsciiScenes.markBrush(G, gxa + dxs * s, gya + dys * s, 0.90f * dfz, rRung);
            }
        }
    }
}

// ============================================================ BLACK HOLE

final class BlackHoleScene implements Scene {
    private static final int N = 2600;
    private static final int STAR_N = 380;

    private static float[] parts;   // r, th0, h, b, twPh, twSp, rn, spare
    private static float[] stars;   // x, y, ph, sp, b
    private static boolean built = false;

    private static void ensureBuilt() {
        if (built) return;
        float rIn = 0.60f, rOut = 1.86f;
        parts = new float[N * 8];
        AsciiScenes.Rng rnd = new AsciiScenes.Rng(9001);
        for (int i = 0; i < N; i++) {
            float u = rnd.next();
            float r = rIn + (rOut - rIn) * (float) Math.pow(u, 1.35);
            float rn = (r - rIn) / (rOut - rIn);
            float th = rnd.next() * AsciiScenes.TAU;
            float h = (rnd.next() - 0.5f) * 0.045f * (0.6f + 0.6f * rn);
            float b = 0.36f + 0.54f * (float) Math.pow(rnd.next(), 1.5);
            int o = i * 8;
            parts[o] = r;
            parts[o + 1] = th;
            parts[o + 2] = h;
            parts[o + 3] = b;
            parts[o + 4] = rnd.next() * AsciiScenes.TAU;
            parts[o + 5] = 1.4f + rnd.next() * 2.6f;
            parts[o + 6] = rn;
            parts[o + 7] = rnd.next();
        }

        stars = new float[STAR_N * 5];
        AsciiScenes.Rng rnd2 = new AsciiScenes.Rng(424242);
        for (int j = 0; j < STAR_N; j++) {
            int o = j * 5;
            stars[o] = rnd2.next() * 2f - 1f;
            stars[o + 1] = rnd2.next() * 2f - 1f;
            stars[o + 2] = rnd2.next() * AsciiScenes.TAU;
            stars[o + 3] = 0.4f + rnd2.next() * 2.4f;
            stars[o + 4] = 0.14f + rnd2.next() * 0.44f;
        }
        built = true;
    }

    @Override
    public void draw(AsciiGrid G, SceneState st) {
        ensureBuilt();
        int cols = G.cols, rows = G.rows;
        float cw = G.cellW, ch = G.cellH, S = G.S;
        float camDist = 5.6f;
        float tilt = 1.32f;
        float cosT = (float) Math.cos(tilt), sinT = (float) Math.sin(tilt);
        float rShadow = 0.58f;
        float rPh = 0.60f;
        float t = st.thickness;
        float rs = AsciiScenes.resScale(G);

        // звёздное поле
        for (int s = 0; s < STAR_N; s++) {
            int o = s * 5;
            float sgx = G.cx + stars[o] * (cols - 1) * 0.5f;
            float sgy = G.cy + stars[o + 1] * (rows - 1) * 0.5f;
            float sdx = ((sgx - G.cx) * cw) / S;
            float sdy = ((sgy - G.cy) * ch) / S;
            if (sdx * sdx + sdy * sdy < rPh * rPh * 0.88f) continue;
            float tw = 0.5f + 0.5f * (float) Math.sin(st.time * stars[o + 3] + stars[o + 2]);
            float sv = stars[o + 4] * (0.3f + 0.7f * tw);
            if (sv > 0.095f) AsciiScenes.markAt(G, sgx, sgy, sv);
        }

        // частицы аккреционного диска
        float orbitK = 2.3f, refR = 1.0f;
        for (int i = 0; i < N; i++) {
            int o = i * 8;
            float r = parts[o];
            float th0 = parts[o + 1];
            float h = parts[o + 2];
            float b = parts[o + 3];
            float twPh = parts[o + 4];
            float twSp = parts[o + 5];
            float rn = parts[o + 6];
            float omega = orbitK * (float) Math.pow(refR / r, 1.5);
            float th = th0 + st.angle * omega;
            float c = (float) Math.cos(th), sn = (float) Math.sin(th);
            float yl = r * sn;
            float wy = yl * cosT - h * sinT;
            float wz = yl * sinT + h * cosT;
            float d = camDist - wz;
            float f = camDist / d;
            float sx = r * c * f, sy = wy * f;
            if (sx * sx + sy * sy < rShadow * rShadow) continue;
            float gx = G.cx + (sx * S) / cw;
            float gy = G.cy - (sy * S) / ch;
            float radial = 1.14f - 0.5f * rn;
            float doppler = 0.90f + 0.20f * c;
            float twk = 0.84f + 0.16f * (float) Math.sin(st.time * twSp + twPh);
            float amt = b * radial * doppler * twk * 0.19f;
            AsciiScenes.addBilinear(G, gx, gy, amt);

            // короткий штрих-хвост по орбите (длина ~1.5 клетки)
            float dTh = Math.min(0.05f, (1.5f * cw) / (r * f * S));
            float th2 = th - dTh;
            float c2 = (float) Math.cos(th2), s2 = (float) Math.sin(th2);
            float wy2 = r * s2 * cosT - h * sinT;
            float wz2 = r * s2 * sinT + h * cosT;
            float f2 = camDist / (camDist - wz2);
            float sx2 = r * c2 * f2, sy2 = wy2 * f2;
            if (sx2 * sx2 + sy2 * sy2 >= rShadow * rShadow) {
                AsciiScenes.addBilinear(G, G.cx + (sx2 * S) / cw, G.cy - (sy2 * S) / ch, amt * 0.42f);
            }
        }

        // фотонное кольцо
        float rx0 = rPh * S / cw;
        float ry0 = rPh * S / ch;
        float circum = (float) Math.PI * (rx0 + ry0);
        float[] ringSc = {1.065f, 1.0f, 0.915f};
        float[] ringV = {0.92f, 1.12f, 0.96f};
        float[] ringR = {
            (0.34f + 0.30f * t) * rs,
            (0.52f + 0.42f * t) * rs,
            (0.34f + 0.30f * t) * rs
        };
        for (int rr = 0; rr < 3; rr++) {
            float sc = ringSc[rr], v = ringV[rr], rad = ringR[rr];
            float rsx = rx0 * sc, rsy = ry0 * sc;
            int steps = Math.max(24, (int) Math.ceil(circum * sc * 1.7f));
            for (int kk = 0; kk < steps; kk++) {
                float ang = (float) kk / steps * AsciiScenes.TAU;
                float dopp = 0.92f + 0.12f * (float) Math.cos(ang - 0.4f);
                AsciiScenes.markBrush(G,
                    G.cx + (float) Math.cos(ang) * rsx,
                    G.cy + (float) Math.sin(ang) * rsy,
                    v * dopp, rad);
            }
        }
    }
}
