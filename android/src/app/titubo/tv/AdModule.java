package app.titubo.tv;

import android.content.Context;
import android.net.Uri;
import android.webkit.CookieManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Pubblicità su Android TV / Google TV: stessa logica del modulo TizenBrew delle Samsung.
 *
 * Lo script è lo stesso file usato da TizenBrew (cartella tizenbrew/ del repository, servito da
 * jsDelivr): un solo codice per tutte le TV. Una copia resta salvata nell'app, per quando la rete
 * è lenta all'avvio.
 *
 * Come arriva nel lettore: quando il lettore di YouTube chiede la sua pagina (youtube.com/embed/...),
 * la scarichiamo noi, aggiungiamo lo script in testa e la passiamo al WebView. Lo script fa il resto
 * (toglie la pubblicità, oppure la silenzia, la porta alla fine e avvisa Tubotì, che la copre).
 */
final class AdModule {
    private static final String CACHE_FILE = "ad-module.js";
    private static final Pattern HEAD = Pattern.compile("<head[^>]*>", Pattern.CASE_INSENSITIVE);
    private static final Pattern CHARSET = Pattern.compile("charset=([\\w-]+)", Pattern.CASE_INSENSITIVE);

    private final Context ctx;
    private final String moduleUrl;
    private final String referer;
    private volatile String script;

    AdModule(Context ctx, String moduleUrl, String referer) {
        this.ctx = ctx.getApplicationContext();
        this.moduleUrl = moduleUrl;
        this.referer = referer;
    }

    /** Versione dello script caricato (per il riquadro di prova), o null. */
    String version() {
        String s = script;
        if (s == null) return null;
        Matcher m = Pattern.compile("VERSION = \"([^\"]+)\"").matcher(s);
        return m.find() ? m.group(1) : "?";
    }

    /** All'avvio: subito la copia salvata, poi quella aggiornata da Internet. */
    void load() {
        script = readCache();
        if (moduleUrl == null || !moduleUrl.startsWith("https://")) return;
        new Thread(new Runnable() {
            public void run() {
                try {
                    HttpURLConnection c = (HttpURLConnection) new URL(moduleUrl).openConnection();
                    c.setConnectTimeout(8000);
                    c.setReadTimeout(8000);
                    if (c.getResponseCode() != 200) return;
                    String s = new String(readAll(c.getInputStream()), "UTF-8");
                    if (s.indexOf("tubotiTB") < 0) return; // non è il nostro script
                    script = s;
                    FileOutputStream out = new FileOutputStream(new File(ctx.getFilesDir(), CACHE_FILE));
                    out.write(s.getBytes("UTF-8"));
                    out.close();
                } catch (Exception ignored) {
                    // Niente rete: resta la copia salvata (o niente, e la pubblicità resta com'è).
                }
            }
        }).start();
    }

    private String readCache() {
        try {
            File f = new File(ctx.getFilesDir(), CACHE_FILE);
            if (!f.exists()) return null;
            return new String(readAll(new FileInputStream(f)), "UTF-8");
        } catch (Exception e) {
            return null;
        }
    }

    static boolean isPlayerPage(WebResourceRequest req) {
        if (!"GET".equalsIgnoreCase(req.getMethod())) return false;
        Uri u = req.getUrl();
        String host = u.getHost() == null ? "" : u.getHost().toLowerCase(Locale.ROOT);
        String path = u.getPath() == null ? "" : u.getPath();
        boolean yt = host.equals("www.youtube.com") || host.equals("youtube.com") ||
            host.equals("www.youtube-nocookie.com") || host.equals("youtube-nocookie.com");
        return yt && path.startsWith("/embed/");
    }

    /** Pagina del lettore con lo script dentro, oppure null (il WebView la carica da sé, com'è). */
    WebResourceResponse intercept(WebResourceRequest req) {
        String s = script;
        if (s == null || !isPlayerPage(req)) return null;
        String url = req.getUrl().toString();
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(10000);
            c.setReadTimeout(15000);
            boolean hasReferer = false;
            for (Map.Entry<String, String> h : req.getRequestHeaders().entrySet()) {
                String k = h.getKey();
                if (k == null || k.equalsIgnoreCase("Accept-Encoding")) continue; // risposta non compressa
                if (k.equalsIgnoreCase("Referer")) hasReferer = true;
                c.setRequestProperty(k, h.getValue());
            }
            // Senza "Referer" YouTube rifiuta il lettore (errore 153).
            if (!hasReferer) c.setRequestProperty("Referer", referer);
            String cookie = CookieManager.getInstance().getCookie(url);
            if (cookie != null) c.setRequestProperty("Cookie", cookie);

            int code = c.getResponseCode();
            InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
            byte[] body = in == null ? new byte[0] : readAll(in);

            String type = c.getContentType() == null ? "text/html; charset=utf-8" : c.getContentType();
            String charset = "UTF-8";
            Matcher cm = CHARSET.matcher(type);
            if (cm.find()) charset = cm.group(1);

            Map<String, String> headers = new HashMap<String, String>();
            for (Map.Entry<String, List<String>> h : c.getHeaderFields().entrySet()) {
                String k = h.getKey();
                if (k == null) continue;
                String lk = k.toLowerCase(Locale.ROOT);
                if (lk.equals("set-cookie")) {
                    for (String v : h.getValue()) CookieManager.getInstance().setCookie(url, v);
                    continue;
                }
                // Le regole di sicurezza della pagina bloccherebbero il nostro script; lunghezza e
                // compressione cambiano perché abbiamo modificato la pagina.
                if (lk.startsWith("content-security-policy") || lk.equals("content-length") ||
                    lk.equals("content-encoding") || lk.equals("transfer-encoding") || lk.equals("content-type")) continue;
                StringBuilder v = new StringBuilder();
                for (String part : h.getValue()) { if (v.length() > 0) v.append(", "); v.append(part); }
                headers.put(k, v.toString());
            }

            byte[] out = body;
            if (code == 200 && type.toLowerCase(Locale.ROOT).contains("text/html")) {
                String html = new String(body, charset);
                String tag = "<script>" + s.replace("</script", "<\\/script") + "</script>";
                Matcher hm = HEAD.matcher(html);
                html = hm.find() ? html.substring(0, hm.end()) + tag + html.substring(hm.end()) : tag + html;
                out = html.getBytes(charset);
            }
            String reason = c.getResponseMessage();
            if (reason == null || reason.trim().isEmpty()) reason = code == 200 ? "OK" : "Status";
            String mime = type.split(";")[0].trim();
            return new WebResourceResponse(mime, charset, code, reason, headers, new ByteArrayInputStream(out));
        } catch (Exception e) {
            return null; // in caso di problemi il lettore si carica normalmente
        }
    }

    static byte[] readAll(InputStream in) throws java.io.IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        in.close();
        return out.toByteArray();
    }
}
