package com.abyssalslime.overdrive;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.Display;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.TextView;

/** The game over the whole screen. Everything it needs lies inside the app, so it plays without a network. */
public final class MainActivity extends Activity {
  private WebView view;
  private GameFiles files;
  /** How many times in a row the page has died, and when it last did. */
  private int falls;
  private long fell;

  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    fastestScreen();
    files = new GameFiles(getAssets());
    open();
  }

  private void open() {
    try {
      view = new WebView(this);
    } catch (RuntimeException gone) {
      // The part of Android that shows pages is being updated, or has been turned off.
      sorry();
      return;
    }
    view.setBackgroundColor(getColor(R.color.dark));
    view.setOverScrollMode(View.OVER_SCROLL_NEVER);
    view.setHapticFeedbackEnabled(false);
    view.setOnLongClickListener(v -> true);
    view.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, true);
    WebSettings s = view.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setSupportZoom(false);
    // The layout belongs to the game, also for those with large text on their phone.
    s.setTextZoom(100);
    view.setWebViewClient(new WebViewClient() {
      @Override
      public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
        return files.answer(r.getUrl(), r.getRequestHeaders());
      }

      @Override
      public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
        Uri to = r.getUrl();
        if (GameFiles.HOST.equals(to.getHost())) return false;
        if ("https".equals(to.getScheme())) {
          try {
            startActivity(new Intent(Intent.ACTION_VIEW, to));
          } catch (android.content.ActivityNotFoundException nobody) {
            // No browser on this phone.
          }
        }
        return true;
      }

      @Override
      public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail why) {
        // The phone ran out of memory. The save is already written, so the game can simply start again.
        v.destroy();
        view = null;
        long now = SystemClock.elapsedRealtime();
        falls = now - fell < 60_000 ? falls + 1 : 1;
        fell = now;
        // Three times in a row is not bad luck.
        if (falls < 3) open();
        else sorry();
        return true;
      }
    });
    setContentView(view);
    wholeScreen();
    view.loadUrl("https://" + GameFiles.HOST + "/index.html");
    view.requestFocus();
  }

  private void sorry() {
    TextView text = new TextView(this);
    text.setText(R.string.old_view);
    text.setTextColor(Color.WHITE);
    text.setTextSize(20);
    text.setPadding(64, 200, 64, 64);
    setContentView(text);
  }

  /** Phones with 90 or 120 pictures a second only give them to those who ask. */
  private void fastestScreen() {
    Display display = Build.VERSION.SDK_INT >= 30 ? getDisplay() : getWindowManager().getDefaultDisplay();
    if (display == null) return;
    Display.Mode now = display.getMode();
    Display.Mode best = now;
    for (Display.Mode m : display.getSupportedModes()) {
      boolean same = m.getPhysicalWidth() == now.getPhysicalWidth() && m.getPhysicalHeight() == now.getPhysicalHeight();
      if (same && m.getRefreshRate() > best.getRefreshRate()) best = m;
    }
    WindowManager.LayoutParams p = getWindow().getAttributes();
    p.preferredDisplayModeId = best.getModeId();
    getWindow().setAttributes(p);
  }

  private void wholeScreen() {
    if (Build.VERSION.SDK_INT >= 28) {
      WindowManager.LayoutParams p = getWindow().getAttributes();
      p.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30
          ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
          : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
      getWindow().setAttributes(p);
    }
    if (Build.VERSION.SDK_INT >= 30) {
      getWindow().setDecorFitsSystemWindows(false);
      WindowInsetsController bars = getWindow().getInsetsController();
      if (bars == null) return;
      bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
      bars.hide(WindowInsets.Type.systemBars());
    } else {
      getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
          | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
          | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
    }
  }

  @Override
  public void onWindowFocusChanged(boolean has) {
    super.onWindowFocusChanged(has);
    if (has) wholeScreen();
  }

  /** The back gesture is the back button of the game. On the start screen it leaves. */
  @Override
  public void onBackPressed() {
    if (view == null) finish();
    else view.evaluateJavascript("window.__back ? window.__back() : true", out -> {
      if ("true".equals(out)) moveTaskToBack(true);
    });
  }

  @Override
  protected void onPause() {
    if (view != null) {
      view.onPause();
      view.pauseTimers();
    }
    super.onPause();
  }

  @Override
  protected void onResume() {
    super.onResume();
    if (view != null) {
      view.resumeTimers();
      view.onResume();
    }
  }

  @Override
  protected void onDestroy() {
    if (view != null) view.destroy();
    super.onDestroy();
  }
}
