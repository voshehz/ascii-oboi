package ru.asciioboi.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.WallpaperInfo;
import android.app.WallpaperManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.ViewGroup;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * Экран настроек: WebView с тем же интерфейсом, что и веб-версия.
 * Мост AsciiAndroid сохраняет настройки для WallpaperService и открывает
 * системный выбор живых обоев.
 */
public class MainActivity extends Activity {
    private static final String TAG = "AsciiOboi";
    private static final String START_URL = "file:///android_asset/www/index.html";

    private WebView webView;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        webView.setBackgroundColor(0xFF050806);
        webView.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setTextZoom(100);
        if (Build.VERSION.SDK_INT >= 29) {
            s.setForceDark(WebSettings.FORCE_DARK_OFF);
        }

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                // страница локальная, внешние переходы не нужны
                return true;
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage cm) {
                Log.d(TAG, cm.message() + " @" + cm.lineNumber());
                return true;
            }
        });

        webView.addJavascriptInterface(new Bridge(), "AsciiAndroid");
        webView.loadUrl(START_URL);
        setContentView(webView);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) {
            webView.onResume();
            webView.evaluateJavascript(
                    "window.onAsciiAndroidResume && window.onAsciiAndroidResume()", null);
        }
    }

    @Override
    protected void onPause() {
        if (webView != null) webView.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    private void openWallpaperChooser() {
        Intent direct = new Intent(WallpaperManager.ACTION_CHANGE_LIVE_WALLPAPER);
        direct.putExtra(WallpaperManager.EXTRA_LIVE_WALLPAPER_COMPONENT,
                new ComponentName(this, AsciiWallpaperService.class));
        try {
            startActivity(direct);
            return;
        } catch (ActivityNotFoundException | SecurityException e) {
            Log.d(TAG, "direct live wallpaper intent unavailable: " + e.getMessage());
        }
        try {
            startActivity(new Intent(WallpaperManager.ACTION_LIVE_WALLPAPER_CHOOSER));
        } catch (ActivityNotFoundException e) {
            Log.d(TAG, "live wallpaper chooser unavailable: " + e.getMessage());
        }
    }

    public final class Bridge {
        @JavascriptInterface
        public void saveSettings(String json) {
            if (json == null) return;
            getSharedPreferences(WallpaperConfig.PREFS, MODE_PRIVATE)
                    .edit()
                    .putString(WallpaperConfig.KEY, json)
                    .apply();
        }

        @JavascriptInterface
        public String getSettings() {
            return getSharedPreferences(WallpaperConfig.PREFS, MODE_PRIVATE)
                    .getString(WallpaperConfig.KEY, "");
        }

        @JavascriptInterface
        public boolean isWallpaperActive() {
            try {
                WallpaperManager wm = WallpaperManager.getInstance(MainActivity.this);
                WallpaperInfo info = wm.getWallpaperInfo();
                if (info == null) return false;
                ComponentName me = new ComponentName(MainActivity.this, AsciiWallpaperService.class);
                return me.equals(info.getComponent());
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public void applyWallpaper() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    openWallpaperChooser();
                }
            });
        }
    }
}
