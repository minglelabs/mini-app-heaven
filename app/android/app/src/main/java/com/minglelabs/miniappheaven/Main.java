package com.minglelabs.miniappheaven;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Message;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.*;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Map;
import org.json.JSONException;
import org.json.JSONObject;

/** 웹 전체가 앱 안에 있다. HOME 으로 시작하는 주소는 모두 assets/www 의 파일이다. */
public class Main extends Activity {
  static final String HOME = "https://app.miniappheaven.invalid/";
  static final int PICK = 1;
  WebView web;
  FrameLayout box;
  WebMessagePort port;
  ValueCallback<Uri[]> picked;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    web = new WebView(this);
    web.setBackgroundColor(Color.TRANSPARENT);
    box = new FrameLayout(this);
    box.setBackgroundColor(getColor(R.color.launch));
    box.addView(web);
    // 안드로이드 15 부터는 앱이 상태 표시줄 밑까지 그려진다. 화면을 그만큼 안쪽에 둔다
    if (Build.VERSION.SDK_INT >= 30) box.setOnApplyWindowInsetsListener((v, in) -> {
      Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
      v.setPadding(i.left, i.top, i.right, i.bottom);
      return WindowInsets.CONSUMED;
    });
    setContentView(box);
    bar(getColor(R.color.launch), false);

    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setSupportMultipleWindows(true);
    s.setTextZoom(100);
    s.setUserAgentString(s.getUserAgentString() + " MiniAppHeaven/" + BuildConfig.VERSION_NAME);
    WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);

    web.setWebViewClient(new WebViewClient() {
      @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return r.getUrl().toString().startsWith(HOME) ? file(r.getUrl()) : null; }
      // 피드 화면 자체는 다른 곳으로 떠나지 않는다
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return r.isForMainFrame() && !r.getUrl().toString().startsWith(HOME); }
      @Override public void onPageFinished(WebView v, String url) { connect(); }
      // 앱이 뒤에 있는 동안 화면의 메모리를 뺏기면 다시 연다
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { recreate(); return true; }
    });
    web.setWebChromeClient(new WebChromeClient() {
      // 새 창으로 여는 링크는 브라우저에서 연다. 주소는 임시 창이 받아서 알려 준다
      @Override public boolean onCreateWindow(WebView v, boolean dialog, boolean gesture, Message m) {
        if (!gesture) return false;
        WebView t = new WebView(Main.this);
        t.setWebViewClient(new WebViewClient() {
          @Override public boolean shouldOverrideUrlLoading(WebView x, WebResourceRequest r) {
            String scheme = r.getUrl().getScheme();
            if ("https".equals(scheme) || "http".equals(scheme)) go(new Intent(Intent.ACTION_VIEW, r.getUrl()));
            x.post(x::destroy);
            return true;
          }
        });
        ((WebView.WebViewTransport) m.obj).setWebView(t);
        m.sendToTarget();
        return true;
      }
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (picked != null) picked.onReceiveValue(null);
        picked = cb;
        try {
          startActivityForResult(new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("text/html"), PICK);
          return true;
        } catch (Exception e) { picked = null; return false; }
      }
    });
    if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back);
    web.loadUrl(HOME);
  }

  /** 피드 화면에만 통로를 건넨다. 미니앱은 안쪽 틀에서 돌므로 받지 못한다. */
  void connect() {
    WebMessagePort[] p = web.createWebMessageChannel();
    port = p[0];
    port.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
      @Override public void onMessage(WebMessagePort x, WebMessage m) { try { hear(new JSONObject(m.getData())); } catch (JSONException | IllegalArgumentException e) { /* 모르는 말 */ } }
    });
    web.postWebMessage(new WebMessage("heaven-port", new WebMessagePort[]{p[1]}), Uri.parse(HOME));
  }

  void hear(JSONObject m) throws JSONException {
    switch (m.getString("type")) {
      case "bar": bar(Color.parseColor(m.getString("color")), m.getBoolean("light")); break;
      case "buzz": getSystemService(Vibrator.class).vibrate(VibrationEffect.createOneShot(Math.max(1, Math.min(60, m.getInt("ms"))), VibrationEffect.DEFAULT_AMPLITUDE)); break;
      case "share": go(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, m.getString("text")), null)); break;
      case "exit": finish(); break;
    }
  }

  @SuppressWarnings("deprecation")
  void bar(int color, boolean light) {
    box.setBackgroundColor(color);
    getWindow().setStatusBarColor(color);
    getWindow().setNavigationBarColor(color);
    getWindow().getDecorView().setSystemUiVisibility(light ? 0 : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
  }

  void go(Intent i) { try { startActivity(i); } catch (Exception e) { /* 열 앱이 없다 */ } }

  static String type(String f) {
    switch (f.substring(f.lastIndexOf('.') + 1)) {
      case "html": return "text/html";
      case "js": return "text/javascript";
      case "css": return "text/css";
      case "json": return "application/json";
      case "svg": return "image/svg+xml";
      case "png": return "image/png";
      case "webp": return "image/webp";
      case "woff2": return "font/woff2";
      default: return "application/octet-stream";
    }
  }

  WebResourceResponse file(Uri u) {
    String p = u.getPath() == null ? "/" : u.getPath(), f = p.endsWith("/") ? p + "index.html" : p, t = type(f);
    // 미니앱은 출처가 없는 틀에서 돌기 때문에 다른 출처에도 파일을 내준다
    Map<String, String> h = Map.of("Access-Control-Allow-Origin", "*", "Cache-Control", "no-store");
    try {
      return new WebResourceResponse(t, t.matches("image/(png|webp)|font/.*|application/octet-stream") ? null : "utf-8", 200, "OK", h, getAssets().open("www" + f));
    } catch (IOException e) {
      return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", h, new ByteArrayInputStream(new byte[0]));
    }
  }

  @Override protected void onActivityResult(int q, int code, Intent i) {
    super.onActivityResult(q, code, i);
    if (q != PICK || picked == null) return;
    picked.onReceiveValue(code == RESULT_OK && i != null && i.getData() != null ? new Uri[]{i.getData()} : null);
    picked = null;
  }

  void back() { if (port != null) port.postMessage(new WebMessage("back")); else finish(); }
  @SuppressWarnings("deprecation") @Override public void onBackPressed() { back(); }
  @Override protected void onPause() { super.onPause(); web.onPause(); }
  @Override protected void onResume() { super.onResume(); web.onResume(); }
  @Override protected void onDestroy() { box.removeView(web); web.destroy(); super.onDestroy(); }
}
