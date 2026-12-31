package ru.asciioboi.app;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.Shader;
import android.graphics.Typeface;

import java.util.Arrays;

/**
 * Символьная сетка для WallpaperService: тот же алгоритм, что в js/grid.js.
 * Глифы заранее рисуются в атлас, кадр собирается блитами из атласа.
 * Сетка всегда покрывает весь кадр от края до края; поддерживает цвет/градиент
 * символов и цвет/градиент фона.
 */
final class AsciiGrid {
    static final String RAMP = " .:-=+*#%@";
    private static final int GLYPH_COUNT = 9;
    private static final int GRAD_STOPS = 64;

    private static final int DEFAULT_FG = 0xFFF3F8EF;
    private static final int DEFAULT_FG2 = 0xFFBDF29B;
    private static final int DEFAULT_BG = 0xFF020403;
    private static final int DEFAULT_BG2 = 0xFF0B2419;

    int cols, rows;
    float cellW, cellH, fontPx;
    int tileW, tileH;
    int W, H;
    float cx, cy, S, halfW, halfH;
    float[] buf, zbuf;
    int[] colX, rowY;

    private Bitmap atlas;
    private Rect[] srcRects;
    private final Rect dst = new Rect();
    private final Paint bmpPaint = new Paint();
    private final Paint textPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint bgPaint = new Paint();
    private LinearGradient bgShader;

    // стиль (цвета/градиенты)
    private String styleSig = "";
    int fgColor1 = DEFAULT_FG, fgColor2 = DEFAULT_FG2;
    int bgColor1 = DEFAULT_BG, bgColor2 = DEFAULT_BG2;
    boolean fgGradient = false, bgGradient = false;
    String gradDir = "d";
    int stops = 1;

    AsciiGrid() {
        bmpPaint.setFilterBitmap(false);
        bmpPaint.setAntiAlias(false);
        bmpPaint.setDither(false);
        bgPaint.setStyle(Paint.Style.FILL);
        Typeface mono = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD);
        textPaint.setTypeface(mono);
        textPaint.setTextAlign(Paint.Align.CENTER);
        textPaint.setSubpixelText(true);
        textPaint.setColor(DEFAULT_FG);
    }

    private static int parseHex(String s, int fallback) {
        if (s == null || !s.matches("#[0-9a-fA-F]{6}")) return fallback;
        try {
            return 0xFF000000 | Integer.parseInt(s.substring(1), 16);
        } catch (Exception e) {
            return fallback;
        }
    }

    void setStyle(String fg, String fg2, boolean fgGrad, String bg, String bg2, boolean bgGrad, String dir) {
        int f1 = parseHex(fg, DEFAULT_FG);
        int f2 = parseHex(fg2, DEFAULT_FG2);
        int b1 = parseHex(bg, DEFAULT_BG);
        int b2 = parseHex(bg2, DEFAULT_BG2);
        String d = ("v".equals(dir) || "h".equals(dir)) ? dir : "d";
        String sig = Integer.toHexString(f1) + "|" + Integer.toHexString(f2) + "|" + (fgGrad ? 1 : 0)
                + "|" + Integer.toHexString(b1) + "|" + Integer.toHexString(b2) + "|" + (bgGrad ? 1 : 0) + "|" + d;
        if (sig.equals(styleSig)) return;
        styleSig = sig;
        fgColor1 = f1;
        fgColor2 = f2;
        fgGradient = fgGrad;
        bgColor1 = b1;
        bgColor2 = b2;
        bgGradient = bgGrad;
        gradDir = d;
        bgShader = null;
        if (tileW > 0 && tileH > 0) buildAtlas();
    }

    private float measureRatio() {
        textPaint.setTextSize(100f);
        float w = textPaint.measureText("MMMMMMMMMM") / 10f / 100f;
        return (w > 0.2f && w < 1.2f) ? w : 0.6f;
    }

    void resize(int width, int height, int density) {
        W = Math.max(32, width);
        H = Math.max(32, height);

        int c = Math.max(16, Math.min(260, density));
        float ratio = measureRatio();
        float cellWf = (float) W / c;
        if (cellWf < 2f) {
            c = Math.max(4, Math.min(260, W / 2));
            cellWf = (float) W / c;
        }
        float fpx = cellWf / ratio;
        int r = Math.max(4, Math.round((float) H / (fpx * 1.12f)));
        float cellHf = (float) H / r;

        cols = c;
        rows = r;
        cellW = cellWf;
        cellH = cellHf;
        fontPx = fpx;
        tileW = Math.max(2, (int) Math.ceil(cellWf));
        tileH = Math.max(4, (int) Math.ceil(cellHf));

        // точные границы клеток: сетка покрывает кадр от края до края
        colX = new int[cols + 1];
        for (int i = 0; i <= cols; i++) colX[i] = (int) Math.round((double) i * W / cols);
        rowY = new int[rows + 1];
        for (int j = 0; j <= rows; j++) rowY[j] = (int) Math.round((double) j * H / rows);

        int minDim = Math.min(W, H);
        cx = (cols - 1) / 2f;
        cy = (rows - 1) / 2f;
        S = minDim / 2f;
        halfW = (float) W / minDim;
        halfH = (float) H / minDim;

        buf = new float[cols * rows];
        zbuf = new float[cols * rows];
        bgShader = null;
        buildAtlas();
    }

    private static int clamp255(int v) {
        return v < 0 ? 0 : (v > 255 ? 255 : v);
    }

    private static int blendColor(int c1, int c2, float t) {
        int r = clamp255(Math.round(Color.red(c1) + (Color.red(c2) - Color.red(c1)) * t));
        int g = clamp255(Math.round(Color.green(c1) + (Color.green(c2) - Color.green(c1)) * t));
        int b = clamp255(Math.round(Color.blue(c1) + (Color.blue(c2) - Color.blue(c1)) * t));
        return Color.argb(255, r, g, b);
    }

    private void buildAtlas() {
        int st = fgGradient ? GRAD_STOPS : 1;
        stops = st;
        int tiles = st * GLYPH_COUNT;
        if (atlas != null) atlas.recycle();
        atlas = Bitmap.createBitmap(tiles * tileW, tileH, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(atlas);
        textPaint.setTextSize(fontPx);
        float baseY = tileH / 2f + fontPx * 0.36f;
        srcRects = new Rect[tiles];
        for (int s = 0; s < st; s++) {
            float t = st == 1 ? 0f : (float) s / (st - 1);
            textPaint.setColor(blendColor(fgColor1, fgGradient ? fgColor2 : fgColor1, t));
            for (int i = 1; i < RAMP.length(); i++) {
                int tile = s * GLYPH_COUNT + (i - 1);
                c.drawText(RAMP.substring(i, i + 1), tile * tileW + tileW / 2f, baseY, textPaint);
                srcRects[tile] = new Rect(tile * tileW, 0, tile * tileW + tileW, tileH);
            }
        }
    }

    void clear() {
        Arrays.fill(buf, 0f);
        Arrays.fill(zbuf, Float.POSITIVE_INFINITY);
    }

    private void ensureBgShader() {
        if (bgShader != null) return;
        float x1 = 0f, y1 = 0f;
        if ("v".equals(gradDir)) y1 = H;
        else if ("h".equals(gradDir)) x1 = W;
        else { x1 = W; y1 = H; }
        bgShader = new LinearGradient(0f, 0f, x1, y1, bgColor1, bgColor2, Shader.TileMode.CLAMP);
        bgPaint.setShader(bgShader);
    }

    void render(Canvas canvas) {
        if (bgGradient) {
            ensureBgShader();
            canvas.drawRect(0f, 0f, W, H, bgPaint);
        } else {
            canvas.drawColor(bgColor1);
        }

        int n = RAMP.length();
        float[] b = buf;
        Rect[] srcs = srcRects;
        for (int y = 0; y < rows; y++) {
            int ro = y * cols;
            int y0 = rowY[y];
            int y1 = rowY[y + 1];
            float ty = (y + 0.5f) / rows;
            for (int x = 0; x < cols; x++) {
                float v = b[ro + x];
                if (!(v >= 0.095f)) continue;
                int idx = (int) (v * n);
                if (idx >= n) idx = n - 1;
                if (idx < 1) continue;
                int stop = 0;
                if (stops > 1) {
                    float tx = (x + 0.5f) / cols;
                    float t = "v".equals(gradDir) ? ty : ("h".equals(gradDir) ? tx : (tx + ty) * 0.5f);
                    stop = (int) (t * (stops - 1) + 0.5f);
                    if (stop >= stops) stop = stops - 1;
                }
                int tile = stop * GLYPH_COUNT + (idx - 1);
                dst.set(colX[x], y0, colX[x + 1], y1);
                canvas.drawBitmap(atlas, srcs[tile], dst, bmpPaint);
            }
        }
    }
}
