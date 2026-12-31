package ru.asciioboi.app;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Rect;
import android.graphics.Typeface;

import java.util.Arrays;

/**
 * Символьная сетка для WallpaperService: тот же алгоритм, что в js/grid.js.
 * Глифы заранее рисуются в атлас, кадр собирается блитами из атласа.
 */
final class AsciiGrid {
    static final String RAMP = " .:-=+*#%@";
    private static final int BG = 0xFF020403;
    private static final int GLYPH_COLOR = 0xFFF3F8EF;

    int cols, rows, cellW, cellH;
    float fontPx;
    int W, H, offX, offY;
    float cx, cy, S, halfW, halfH;
    float[] buf, zbuf;

    private Bitmap atlas;
    private final Rect[] srcRects = new Rect[9];
    private final Rect dst = new Rect();
    private final Paint bmpPaint = new Paint();
    private final Paint textPaint = new Paint(Paint.ANTI_ALIAS_FLAG);

    AsciiGrid() {
        bmpPaint.setFilterBitmap(false);
        bmpPaint.setAntiAlias(false);
        bmpPaint.setDither(false);
        Typeface mono = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD);
        textPaint.setTypeface(mono);
        textPaint.setTextAlign(Paint.Align.CENTER);
        textPaint.setSubpixelText(true);
        textPaint.setColor(GLYPH_COLOR);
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
        int cw = W / c;
        if (cw < 2) {
            cw = 2;
            c = Math.min(260, W / cw);
        }
        float fpx = cw / ratio;
        int ch = Math.max(4, Math.round(fpx * 1.12f));
        int r = Math.max(4, H / ch);

        cols = c;
        rows = r;
        cellW = cw;
        cellH = ch;
        fontPx = fpx;

        int gridW = cols * cellW;
        int gridH = rows * cellH;
        int minDim = Math.min(gridW, gridH);
        offX = (W - gridW) / 2;
        offY = (H - gridH) / 2;
        cx = (cols - 1) / 2f;
        cy = (rows - 1) / 2f;
        S = minDim / 2f;
        halfW = (float) gridW / minDim;
        halfH = (float) gridH / minDim;

        buf = new float[cols * rows];
        zbuf = new float[cols * rows];
        buildAtlas();
    }

    private void buildAtlas() {
        int n = RAMP.length() - 1;
        if (atlas != null) atlas.recycle();
        atlas = Bitmap.createBitmap(cellW * n, cellH, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(atlas);
        textPaint.setTextSize(fontPx);
        float baseY = cellH / 2f + fontPx * 0.36f;
        for (int i = 1; i < RAMP.length(); i++) {
            c.drawText(RAMP.substring(i, i + 1), (i - 1) * cellW + cellW / 2f, baseY, textPaint);
            if (srcRects[i - 1] == null) {
                srcRects[i - 1] = new Rect((i - 1) * cellW, 0, i * cellW, cellH);
            } else {
                srcRects[i - 1].set((i - 1) * cellW, 0, i * cellW, cellH);
            }
        }
    }

    void clear() {
        Arrays.fill(buf, 0f);
        Arrays.fill(zbuf, Float.POSITIVE_INFINITY);
    }

    void render(Canvas canvas) {
        canvas.drawColor(BG);
        int n = RAMP.length();
        int cw = cellW;
        int ch = cellH;
        float[] b = buf;
        for (int y = 0; y < rows; y++) {
            int ro = y * cols;
            int dy = offY + y * ch;
            for (int x = 0; x < cols; x++) {
                float v = b[ro + x];
                if (!(v >= 0.095f)) continue;
                int idx = (int) (v * n);
                if (idx >= n) idx = n - 1;
                if (idx < 1) continue;
                int left = offX + x * cw;
                dst.set(left, dy, left + cw, dy + ch);
                canvas.drawBitmap(atlas, srcRects[idx - 1], dst, bmpPaint);
            }
        }
    }
}
