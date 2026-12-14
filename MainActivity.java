package com.hnstv.app;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import java.io.IOException;
import java.io.InputStream;
import java.util.Locale;

/**
 * HNS TV — Android App
 *
 * Website ki copy (assets/web/index.html) app ke andar hai. WebView use
 * https://com.hnstv.app/ ke pate par dikhata hai — yeh pata internet par nahi,
 * shouldInterceptRequest() app ki apni files deta hai. YouTube videos, thumbnails
 * aur nayi videos ki list internet se aati hain.
 *
 * • YouTube / WhatsApp / Facebook ke links unki apni apps mein khulte hain
 * • Video full screen (landscape) ho sakti hai
 * • Back button: pehle pichla page, phir app band
 */
public class MainActivity extends Activity {
    private static final String HOST = "com.hnstv.app";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final int DARK = 0xFF040A1C;
    private static final int MATCH = ViewGroup.LayoutParams.MATCH_PARENT;
    private String liveHost = "";

    private FrameLayout root;
    private WebView web;
    private View fullscreenView;
    private WebChromeClient.CustomViewCallback fullscreenCallback;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        root = new FrameLayout(this);
        root.setBackgroundColor(DARK);
        web = new WebView(this);
        web.setBackgroundColor(DARK);
        root.addView(web, new FrameLayout.LayoutParams(MATCH, MATCH));
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);                  // Meri List aur history (localStorage)
        s.setMediaPlaybackRequiresUserGesture(false);  // video khud chale
        s.setSupportMultipleWindows(false);            // "naye tab" wale links neeche bahar bheje jate hain
        s.setJavaScriptCanOpenWindowsAutomatically(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setUserAgentString(s.getUserAgentString() + " HNSTVApp/1.0");

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (!HOST.equals(url.getHost())) {
                    return null; // baqi sab (YouTube, fonts, thumbnails) internet se
                }
                String path = url.getPath();
                if (path == null || path.isEmpty() || path.equals("/")) {
                    path = "/index.html";
                }
                try {
                    InputStream in = getAssets().open("web" + path);
                    return new WebResourceResponse(mimeType(path), "UTF-8", in);
                } catch (IOException e) {
                    return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, null);
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (!request.isForMainFrame()) {
                    return false; // YouTube player (iframe) app ke andar hi chale
                }
                Uri url = request.getUrl();
                if (HOST.equals(url.getHost()) || (!liveHost.isEmpty() && liveHost.equals(url.getHost()))) {
                    return false; // app ke apne pages
                }
                openExternal(url); // YouTube app, WhatsApp, browser…
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onShowCustomView(View view, CustomViewCallback callback) { // video full screen
                if (fullscreenView != null) {
                    callback.onCustomViewHidden();
                    return;
                }
                fullscreenView = view;
                fullscreenCallback = callback;
                root.addView(view, new FrameLayout.LayoutParams(MATCH, MATCH));
                web.setVisibility(View.GONE);
                hideSystemBars(true);
                setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
            }

            @Override
            public void onHideCustomView() {
                closeFullscreen();
            }
        });

        String liveUrl = readLiveUrl();
        if (!liveUrl.isEmpty()) {
            String host = Uri.parse(liveUrl).getHost();
            liveHost = host == null ? "" : host;
        }
        if (savedInstanceState == null || web.restoreState(savedInstanceState) == null) {
            web.loadUrl(liveUrl.isEmpty() ? HOME : liveUrl);
        }
    }

    private String readLiveUrl() {
        try {
            java.io.BufferedReader r = new java.io.BufferedReader(new java.io.InputStreamReader(getAssets().open("live-url.txt"), "UTF-8"));
            String url = r.readLine(); r.close();
            return url != null && url.startsWith("https://") ? url.trim() : "";
        } catch (IOException e) { return ""; }
    }

    private void closeFullscreen() {
        if (fullscreenView == null) {
            return;
        }
        root.removeView(fullscreenView);
        fullscreenView = null;
        fullscreenCallback = null;
        web.setVisibility(View.VISIBLE);
        hideSystemBars(false);
        setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
    }

    @SuppressWarnings("deprecation")
    private void hideSystemBars(boolean hide) {
        View decor = getWindow().getDecorView();
        if (hide) {
            decor.setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        } else {
            decor.setSystemUiVisibility(View.SYSTEM_UI_FLAG_VISIBLE);
        }
    }

    private void openExternal(Uri url) {
        try {
            if ("intent".equals(url.getScheme())) {
                Intent app = Intent.parseUri(url.toString(), Intent.URI_INTENT_SCHEME);
                app.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                if (app.resolveActivity(getPackageManager()) != null) { startActivity(app); return; }
                if (app.getPackage() != null) {
                    Intent store = new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + app.getPackage()));
                    store.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(store); return;
                }
            }
            Intent intent = new Intent(Intent.ACTION_VIEW, url);
            intent.addCategory(Intent.CATEGORY_BROWSABLE);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (Exception e) {
            Toast.makeText(this, "Yeh link nahi khul saka", Toast.LENGTH_SHORT).show();
        }
    }

    private static String mimeType(String path) {
        String p = path.toLowerCase(Locale.ROOT);
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".json") || p.endsWith(".webmanifest")) return "application/json";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".svg")) return "image/svg+xml";
        return "application/octet-stream";
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (fullscreenView != null) {
            WebChromeClient.CustomViewCallback callback = fullscreenCallback;
            closeFullscreen();
            if (callback != null) {
                callback.onCustomViewHidden();
            }
            return;
        }
        if (web.canGoBack()) {
            web.goBack();
            return;
        }
        super.onBackPressed();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    protected void onPause() {
        web.onPause(); // app band/peeche ho to video ruk jaye
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.stopLoading();
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
