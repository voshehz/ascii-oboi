package ru.asciioboi.app;

import android.content.SharedPreferences;
import android.graphics.Canvas;
import android.os.Handler;
import android.os.Looper;
import android.service.wallpaper.WallpaperService;
import android.view.SurfaceHolder;

/**
 * Живые обои: рисуют выбранную ASCII-сцену на поверхности WallpaperService.
 * Настройки читаются из SharedPreferences и применяются на лету.
 *
 * Цикл анимации — Handler.postDelayed (не Choreographer): так он не зависит
 * от vsync-хуков конкретного устройства. Поверхность обоев система может
 * пересоздавать (перезапуск лаунчера, смена размера и т.п.), поэтому цикл
 * перезапускается в onSurfaceChanged, а onSurfaceDestroyed не сбрасывает
 * флаг видимости — иначе анимация замирала бы на последнем кадре.
 */
public class AsciiWallpaperService extends WallpaperService {

    @Override
    public Engine onCreateEngine() {
        return new AsciiEngine();
    }

    private final class AsciiEngine extends Engine
            implements SharedPreferences.OnSharedPreferenceChangeListener {

        private SharedPreferences prefs;
        private WallpaperConfig config = WallpaperConfig.defaults();
        private AsciiGrid grid;
        private Scene scene;
        private String sceneId;
        private final SceneState state = new SceneState();

        private final Handler handler = new Handler(Looper.getMainLooper());
        private final Runnable frameRunnable = new Runnable() {
            @Override
            public void run() {
                if (!visible || !loopRunning) return;
                onFrame();
                if (visible && loopRunning) scheduleNext();
            }
        };

        private int surfaceW = 0, surfaceH = 0, builtDensity = -1;
        private boolean visible = false;
        private boolean loopRunning = false;
        private long lastT = 0L, lastFrameT = 0L;
        private double acc = 0.0;

        @Override
        public void onCreate(SurfaceHolder holder) {
            super.onCreate(holder);
            prefs = AsciiWallpaperService.this.getSharedPreferences(WallpaperConfig.PREFS, MODE_PRIVATE);
            prefs.registerOnSharedPreferenceChangeListener(this);
            config = WallpaperConfig.load(AsciiWallpaperService.this);
            applyConfig();
        }

        private void applyConfig() {
            if (scene == null || !config.scene.equals(sceneId)) {
                sceneId = config.scene;
                scene = AsciiScenes.create(sceneId);
                state.angle = 0f;
            }
            if (surfaceW > 0 && surfaceH > 0 && (grid == null || builtDensity != config.density)) {
                grid = new AsciiGrid();
                grid.resize(surfaceW, surfaceH, config.density);
                builtDensity = config.density;
            }
        }

        @Override
        public void onSharedPreferenceChanged(SharedPreferences sharedPreferences, String key) {
            if (!WallpaperConfig.KEY.equals(key)) return;
            config = WallpaperConfig.load(AsciiWallpaperService.this);
            applyConfig();
        }

        @Override
        public void onSurfaceChanged(SurfaceHolder holder, int format, int width, int height) {
            super.onSurfaceChanged(holder, format, width, height);
            surfaceW = width;
            surfaceH = height;
            grid = new AsciiGrid();
            grid.resize(width, height, config.density);
            builtDensity = config.density;
            // поверхность могли пересоздать, пока обои остаются видимыми, —
            // перезапускаем цикл, чтобы анимация не замирала
            if (visible && !loopRunning) startLoop();
        }

        @Override
        public void onSurfaceDestroyed(SurfaceHolder holder) {
            stopLoop();
            grid = null;
            super.onSurfaceDestroyed(holder);
        }

        @Override
        public void onVisibilityChanged(boolean v) {
            super.onVisibilityChanged(v);
            visible = v;
            if (v) startLoop();
            else stopLoop();
        }

        @Override
        public void onDestroy() {
            stopLoop();
            if (prefs != null) prefs.unregisterOnSharedPreferenceChangeListener(this);
            super.onDestroy();
        }

        private void startLoop() {
            if (loopRunning) return;
            loopRunning = true;
            lastT = System.nanoTime();
            lastFrameT = lastT;
            acc = 0.0;
            handler.removeCallbacks(frameRunnable);
            handler.post(frameRunnable);
        }

        private void stopLoop() {
            loopRunning = false;
            handler.removeCallbacks(frameRunnable);
        }

        private void scheduleNext() {
            double step = 1.0 / Math.max(1, config.fps);
            double remain = step - acc;
            if (remain < 0) remain = 0;
            long delayMs = (long) Math.floor(remain * 1000.0);
            if (delayMs < 1) delayMs = 1;
            handler.removeCallbacks(frameRunnable);
            handler.postDelayed(frameRunnable, delayMs);
        }

        private void onFrame() {
            if (!visible || scene == null) return;
            if (grid == null) return; // ждём onSurfaceChanged

            long now = System.nanoTime();
            double dt = (now - lastT) / 1e9;
            lastT = now;
            if (dt < 0) dt = 0;
            if (dt > 0.25) dt = 0.25;
            acc += dt;

            double step = 1.0 / Math.max(1, config.fps);
            if (acc < step - 0.0005) return;

            double simDt = (now - lastFrameT) / 1e9;
            if (simDt < 0) simDt = 0;
            if (simDt > 0.1) simDt = 0.1;
            lastFrameT = now;

            acc -= step;
            if (acc < 0) acc = 0;
            else if (acc > step) acc = step;

            drawFrame((float) simDt);
        }

        private void drawFrame(float simDt) {
            state.time += simDt;
            state.angle += simDt * config.speed * (float) Math.PI / 180f;
            state.thickness = (float) config.thickness;

            SurfaceHolder holder = getSurfaceHolder();
            Canvas canvas = null;
            try {
                canvas = holder.lockCanvas();
                if (canvas == null) return;
                grid.clear();
                scene.draw(grid, state);
                grid.render(canvas);
            } catch (Exception e) {
                // разовый сбой Surface не должен ронять обои и цикл анимации
            } finally {
                if (canvas != null) {
                    try {
                        holder.unlockCanvasAndPost(canvas);
                    } catch (Exception ignored) {
                    }
                }
            }
        }
    }
}
