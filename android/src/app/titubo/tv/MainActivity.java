package app.titubo.tv;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Tuboti per Android TV / Google TV.
 *
 * Apre l'app pubblicata su GitHub Pages in un WebView e aggiunge ciò che una pagina web non può fare:
 *  - tasto Indietro e tasti multimediali, passati all'app web;
 *  - chiusura dell'app quando l'app web lo chiede;
 *  - un puntatore da telecomando (PointerView): le frecce lo muovono e OK manda un tocco vero
 *    al WebView, che arriva anche dentro il lettore di YouTube (es. sul pulsante "Salta").
 *    A premere è sempre la persona col telecomando: l'app non tocca nulla da sola;
 *  - il controllo degli aggiornamenti dell'app nelle Releases di GitHub;
 *  - la gestione della pubblicità nel lettore di YouTube, con lo stesso script del modulo
 *    TizenBrew delle Samsung (vedi AdModule).
 */
public class MainActivity extends Activity {
    private static final long POINTER_IDLE_MS = 30000;   // il puntatore si chiude da solo dopo 30 s fermo
    private static final long RETRY_OFFLINE_MS = 15000;

    private WebView web;
    private PointerView pointer;
    private TextView offline;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable hidePointer = new Runnable() { public void run() { setPointer(false); } };
    private long downloadId = -1;
    private AdModule ads;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        ads = new AdModule(this, getString(R.string.module_url), appUrl());
        ads.load();
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(255, 246, 233));

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setUserAgentString(s.getUserAgentString() + " TituboAndroidTV/" + versionName());
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web, true);
        web.addJavascriptInterface(new Bridge(), "TituboAndroid");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                // Restiamo dentro Tuboti: niente navigazione verso altri siti nella finestra principale.
                return !req.getUrl().toString().startsWith(appUrl());
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
                if (req.isForMainFrame()) showOffline();
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                return ads.intercept(req); // solo la pagina del lettore di YouTube, il resto passa com'è
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                // Per il riquadro di prova dell'app TV: il modulo pubblicità è presente.
                String v = ads.version();
                if (v != null && url.startsWith(appUrl())) {
                    view.evaluateJavascript("window.TUBOTI_TIZENBREW='Android " + v.replaceAll("[^\\w.]", "") + "'", null);
                }
            }
        });
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));

        offline = new TextView(this);
        offline.setText(R.string.offline);
        offline.setTextColor(Color.rgb(42, 36, 64));
        offline.setTextSize(28);
        offline.setGravity(Gravity.CENTER);
        offline.setBackgroundColor(Color.rgb(255, 246, 233));
        offline.setVisibility(View.GONE);
        root.addView(offline, new FrameLayout.LayoutParams(-1, -1));

        pointer = new PointerView(this, getString(R.string.pointer_hint));
        pointer.setVisibility(View.GONE);
        root.addView(pointer, new FrameLayout.LayoutParams(-1, -1));

        setContentView(root);
        loadApp();
        checkForUpdate();
    }

    private String appUrl() { return getString(R.string.app_url); }

    private void loadApp() {
        offline.setVisibility(View.GONE);
        // "t=" sempre diverso: la pagina si riscarica a ogni avvio, così gli aggiornamenti arrivano subito.
        // tbdebug=1: riquadro di prova della pubblicità in alto a sinistra (per i primi test con le famiglie).
        web.loadUrl(appUrl() + "tv/?shell=android&tbdebug=1&t=" + System.currentTimeMillis());
        web.requestFocus();
    }

    private void showOffline() {
        offline.setVisibility(View.VISIBLE);
        handler.postDelayed(new Runnable() { public void run() { loadApp(); } }, RETRY_OFFLINE_MS);
    }

    /** Manda un tasto "con nome" all'app web (vedi onShellMessage in web/tv/app.js). */
    private void sendKey(String name) {
        web.evaluateJavascript("window.tuboShellKey && window.tuboShellKey('" + name + "')", null);
    }

    // --- Telecomando --- //
    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        int code = e.getKeyCode();
        boolean down = e.getAction() == KeyEvent.ACTION_DOWN;

        if (pointer.getVisibility() == View.VISIBLE) {
            if (!down) return true;
            handler.removeCallbacks(hidePointer);
            handler.postDelayed(hidePointer, POINTER_IDLE_MS);
            float step = pointer.step(e.getRepeatCount());
            switch (code) {
                case KeyEvent.KEYCODE_DPAD_LEFT: pointer.move(-step, 0); return true;
                case KeyEvent.KEYCODE_DPAD_RIGHT: pointer.move(step, 0); return true;
                case KeyEvent.KEYCODE_DPAD_UP: pointer.move(0, -step); return true;
                case KeyEvent.KEYCODE_DPAD_DOWN: pointer.move(0, step); return true;
                case KeyEvent.KEYCODE_DPAD_CENTER:
                case KeyEvent.KEYCODE_ENTER:
                case KeyEvent.KEYCODE_NUMPAD_ENTER:
                    if (e.getRepeatCount() == 0) tap(pointer.getPointerX(), pointer.getPointerY());
                    return true;
                case KeyEvent.KEYCODE_BACK:
                case KeyEvent.KEYCODE_ESCAPE:
                    setPointer(false);
                    return true;
                default:
                    return true;
            }
        }

        switch (code) {
            case KeyEvent.KEYCODE_BACK:
            case KeyEvent.KEYCODE_ESCAPE:
                if (down && e.getRepeatCount() == 0) sendKey("back");
                return true;
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE:
            case KeyEvent.KEYCODE_MEDIA_PLAY:
            case KeyEvent.KEYCODE_MEDIA_PAUSE:
                if (down && e.getRepeatCount() == 0) sendKey("playpause");
                return true;
            case KeyEvent.KEYCODE_MEDIA_FAST_FORWARD:
                if (down) sendKey("ff");
                return true;
            case KeyEvent.KEYCODE_MEDIA_REWIND:
                if (down) sendKey("rw");
                return true;
            case KeyEvent.KEYCODE_MEDIA_STOP:
                if (down) sendKey("stop");
                return true;
            default:
                return super.dispatchKeyEvent(e);
        }
    }

    /** Un tocco vero (giù + su) nel punto indicato: per la pagina è come un dito sullo schermo. */
    private void tap(float x, float y) {
        pointer.flash();
        final long t = SystemClock.uptimeMillis();
        final float fx = x, fy = y;
        MotionEvent dn = MotionEvent.obtain(t, t, MotionEvent.ACTION_DOWN, fx, fy, 0);
        dn.setSource(InputDevice.SOURCE_TOUCHSCREEN);
        web.dispatchTouchEvent(dn);
        dn.recycle();
        handler.postDelayed(new Runnable() {
            public void run() {
                long t2 = SystemClock.uptimeMillis();
                MotionEvent up = MotionEvent.obtain(t, t2, MotionEvent.ACTION_UP, fx, fy, 0);
                up.setSource(InputDevice.SOURCE_TOUCHSCREEN);
                web.dispatchTouchEvent(up);
                up.recycle();
            }
        }, 60);
    }

    private void setPointer(boolean on) {
        handler.removeCallbacks(hidePointer);
        if (on) {
            pointer.reset();
            pointer.setVisibility(View.VISIBLE);
            pointer.bringToFront();
            handler.postDelayed(hidePointer, POINTER_IDLE_MS);
        } else {
            pointer.setVisibility(View.GONE);
            web.requestFocus();
        }
    }

    /** Funzioni chiamabili dall'app web: window.TituboAndroid.xxx() */
    private class Bridge {
        @JavascriptInterface public void exit() {
            runOnUiThread(new Runnable() { public void run() { finish(); } });
        }

        @JavascriptInterface public void pointer() {
            runOnUiThread(new Runnable() { public void run() { setPointer(true); } });
        }

        @JavascriptInterface public String version() { return versionName(); }
    }

    // --- Aggiornamenti dell'app (Releases di GitHub) --- //
    private String versionName() {
        try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionName; }
        catch (Exception e) { return "0"; }
    }

    /** "1.2.10" > "1.2.9" */
    static int compareVersions(String a, String b) {
        String[] x = a.replaceAll("[^0-9.]", "").split("\\.");
        String[] y = b.replaceAll("[^0-9.]", "").split("\\.");
        for (int i = 0; i < Math.max(x.length, y.length); i++) {
            int p = i < x.length && !x[i].isEmpty() ? Integer.parseInt(x[i]) : 0;
            int q = i < y.length && !y[i].isEmpty() ? Integer.parseInt(y[i]) : 0;
            if (p != q) return p < q ? -1 : 1;
        }
        return 0;
    }

    private void checkForUpdate() {
        final String repo = getString(R.string.github_repo);
        if (repo.isEmpty() || repo.startsWith("__")) return;
        new Thread(new Runnable() {
            public void run() {
                try {
                    HttpURLConnection c = (HttpURLConnection) new URL("https://api.github.com/repos/" + repo + "/releases/latest").openConnection();
                    c.setRequestProperty("Accept", "application/vnd.github+json");
                    c.setRequestProperty("User-Agent", "Tuboti-AndroidTV");
                    c.setConnectTimeout(10000);
                    c.setReadTimeout(10000);
                    if (c.getResponseCode() != 200) return;
                    InputStream in = c.getInputStream();
                    ByteArrayOutputStream out = new ByteArrayOutputStream();
                    byte[] buf = new byte[8192];
                    int n;
                    while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                    in.close();
                    JSONObject rel = new JSONObject(out.toString("UTF-8"));
                    final String latest = rel.getString("tag_name").replaceFirst("^[^0-9]*", "");
                    if (compareVersions(versionName(), latest) >= 0) return;
                    JSONArray assets = rel.getJSONArray("assets");
                    String apk = null;
                    for (int i = 0; i < assets.length(); i++) {
                        JSONObject a = assets.getJSONObject(i);
                        if (a.getString("name").endsWith(".apk")) apk = a.getString("browser_download_url");
                    }
                    if (apk == null) return;
                    final String apkUrl = apk;
                    runOnUiThread(new Runnable() { public void run() { askUpdate(latest, apkUrl); } });
                } catch (Exception ignored) {
                    // Niente rete o niente release: riproveremo al prossimo avvio.
                }
            }
        }).start();
    }

    private void askUpdate(String version, final String apkUrl) {
        if (isFinishing()) return;
        new AlertDialog.Builder(this)
            .setTitle(R.string.update_title)
            .setMessage(getString(R.string.update_msg, version))
            .setPositiveButton(R.string.update_yes, new android.content.DialogInterface.OnClickListener() {
                public void onClick(android.content.DialogInterface d, int w) { download(apkUrl); }
            })
            .setNegativeButton(R.string.update_no, null)
            .show();
    }

    private void download(String apkUrl) {
        final DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
        DownloadManager.Request r = new DownloadManager.Request(Uri.parse(apkUrl))
            .setTitle("Tubot\u00ec")
            .setMimeType("application/vnd.android.package-archive")
            .setDestinationInExternalFilesDir(this, null, "titubo-update.apk");
        downloadId = dm.enqueue(r);
        Toast.makeText(this, R.string.update_downloading, Toast.LENGTH_LONG).show();
        BroadcastReceiver done = new BroadcastReceiver() {
            @Override
            public void onReceive(Context ctx, Intent i) {
                if (i.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -2) != downloadId) return;
                try { unregisterReceiver(this); } catch (Exception ignored) { }
                Uri apk = dm.getUriForDownloadedFile(downloadId);
                if (apk == null) return;
                Intent install = new Intent(Intent.ACTION_VIEW);
                install.setDataAndType(apk, "application/vnd.android.package-archive");
                install.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(install); // Android chiede conferma prima di installare
            }
        };
        IntentFilter f = new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(done, f, Context.RECEIVER_EXPORTED);
        else registerReceiver(done, f);
    }

    @Override
    protected void onPause() {
        super.onPause();
        web.evaluateJavascript("window.tuboShellKey && window.tuboShellKey('hidden')", null);
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        web.destroy();
        super.onDestroy();
    }
}
