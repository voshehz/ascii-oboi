package ru.asciioboi.app;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONObject;

/**
 * Настройки обоев, общие для WebView-интерфейса и WallpaperService.
 * Хранятся одной JSON-строкой в SharedPreferences.
 */
final class WallpaperConfig {
    static final String PREFS = "ascii_oboi";
    static final String KEY = "settings_json";

    static final String[] SCENE_IDS = { "fusilli", "cubes", "bigcube", "dna", "blackhole" };

    String scene = "dna";
    int density = 96;
    int speed = 9;
    int fps = 120;
    double thickness = 1.0;

    String fgColor = "#f3f8ef";
    String fgColor2 = "#bdf29b";
    boolean fgGradient = false;
    String bgColor = "#020403";
    String bgColor2 = "#0b2419";
    boolean bgGradient = false;
    String gradDir = "d";

    static WallpaperConfig defaults() {
        return new WallpaperConfig();
    }

    private static boolean isHex(String s) {
        return s != null && s.matches("#[0-9a-fA-F]{6}");
    }

    static WallpaperConfig load(Context ctx) {
        WallpaperConfig c = defaults();
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String raw = sp.getString(KEY, null);
        if (raw == null) return c;
        try {
            JSONObject o = new JSONObject(raw);
            String sc = o.optString("scene", c.scene);
            for (String id : SCENE_IDS) {
                if (id.equals(sc)) {
                    c.scene = id;
                    break;
                }
            }
            double den = o.optDouble("density", c.density);
            if (!Double.isNaN(den)) c.density = (int) Math.round(clamp(den, 40, 200));
            double spd = o.optDouble("speed", c.speed);
            if (!Double.isNaN(spd)) c.speed = (int) Math.round(clamp(spd, 1, 40));
            int fps = o.optInt("fps", c.fps);
            if (fps == 30 || fps == 45 || fps == 60 || fps == 90 || fps == 120) c.fps = fps;
            double th = o.optDouble("thickness", c.thickness);
            if (!Double.isNaN(th)) c.thickness = Math.round(clamp(th, 0.5, 2.0) * 10.0) / 10.0;

            String v;
            v = o.optString("fgColor", c.fgColor);
            if (isHex(v)) c.fgColor = v.toLowerCase();
            v = o.optString("fgColor2", c.fgColor2);
            if (isHex(v)) c.fgColor2 = v.toLowerCase();
            v = o.optString("bgColor", c.bgColor);
            if (isHex(v)) c.bgColor = v.toLowerCase();
            v = o.optString("bgColor2", c.bgColor2);
            if (isHex(v)) c.bgColor2 = v.toLowerCase();
            c.fgGradient = o.optBoolean("fgGradient", c.fgGradient);
            c.bgGradient = o.optBoolean("bgGradient", c.bgGradient);
            String dir = o.optString("gradDir", c.gradDir);
            if ("v".equals(dir) || "h".equals(dir) || "d".equals(dir)) c.gradDir = dir;
        } catch (Exception e) {
            // битый JSON — работаем на значениях по умолчанию
        }
        return c;
    }

    private static double clamp(double v, double a, double b) {
        return v < a ? a : (v > b ? b : v);
    }
}
