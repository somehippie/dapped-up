// Copyright 2026 Paolo Bonaccorsi (somehippie), https://github.com/somehippie/dapped-up
// SPDX-License-Identifier: Apache-2.0

package io.github.somehippie.card;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.StatusBarManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Insets;
import android.graphics.drawable.Icon;
import android.net.Uri;
import android.nfc.NfcAdapter;
import android.nfc.cardemulation.CardEmulation;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.view.inputmethod.InputMethodManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.concurrent.Callable;
import java.util.concurrent.FutureTask;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;

/**
 * The one screen. It shows the page in assets/ui, and while it's in front it makes the phone
 * answer taps with the live card. Tapping works from the stored card, so it's ready before the
 * page has finished drawing.
 */
public final class MainActivity extends Activity {
    /** Extra on shortcut intents: which card to open. */
    static final String CARD = "card";

    /** The screen has to be on for a tap to work, so it stays on this long after the last touch. */
    private static final long STAY_AWAKE_MS = 3 * 60 * 1000;
    /** A phone held in place can read a tag more than once. That's still one share. */
    private static final long SAME_TAP_MS = 3000;

    private final Handler main = new Handler(Looper.getMainLooper());
    private FrameLayout root;
    private WebView web;
    private boolean pageReady;
    private NfcAdapter nfc;
    private volatile String nfcState = "none"; // also read from the page's thread
    private boolean resumed;
    private boolean answering;
    private long lastShared;
    private boolean panelOpen;
    private Object backCallback; // OnBackInvokedCallback, which Android 12 and older don't have

    private final Runnable letScreenSleep = new Runnable() {
        @Override public void run() {
            getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        }
    };
    private final Runnable checkNfc = new Runnable() {
        @Override public void run() {
            refreshNfc();
        }
    };

    // ---- life of the screen ----

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        nfc = NfcAdapter.getDefaultAdapter(this);
        if (state == null) openCardFrom(getIntent());

        root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.paper));
        root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets in) {
                return keepClearOfBarsAndKeyboard(v, in);
            }
        });
        setContentView(root);
        try {
            showPage();
        } catch (RuntimeException e) {
            // Android's web view can be missing for a minute while it updates. Taps don't need it.
            web = null;
            TextView note = new TextView(this);
            note.setText(R.string.no_page);
            note.setTextSize(18);
            note.setTextColor(getColor(R.color.ink));
            int pad = (int) (24 * getResources().getDisplayMetrics().density);
            note.setPadding(pad, pad, pad, pad);
            root.addView(note);
        }
    }

    @SuppressLint("SetJavaScriptEnabled") // our own page, from inside the app, with no internet permission
    private void showPage() {
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.paper));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS); // their number, not yours
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setAllowFileAccess(false); // the phone's files; the app's own assets still load
        s.setAllowContentAccess(false);
        web.addJavascriptInterface(new Bridge(), "Phone");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
                return true; // this view only ever shows our page
            }
            @Override public void onPageFinished(WebView v, String url) {
                pageReady = true;
                tellPage("nfc", nfcState);
            }
        });
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        web.loadUrl("file:///android_asset/ui/index.html");
        web.requestFocus();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        String id = openCardFrom(intent);
        if (id != null) tellPage("show", id);
    }

    /** A shortcut names its card. Storing it now means a tap shares the right one straight away. */
    private String openCardFrom(Intent intent) {
        String id = intent == null ? null : intent.getStringExtra(CARD);
        if (id == null || Store.card(this, id) == null) return null;
        Store.setActive(this, id);
        return id;
    }

    @Override
    protected void onResume() {
        super.onResume();
        resumed = true;
        if (web != null) web.onResume();
        CardService.onScreen = new Type4Tag.Listener() {
            @Override public void onRead() {
                main.post(new Runnable() {
                    @Override public void run() {
                        onShared();
                    }
                });
            }
        };
        refreshNfc();
        stayAwake();
    }

    @Override
    protected void onPause() {
        resumed = false;
        CardService.onScreen = null;
        main.removeCallbacks(checkNfc);
        stopAnsweringTaps();
        main.removeCallbacks(letScreenSleep);
        letScreenSleep.run();
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        main.removeCallbacksAndMessages(null);
        if (web != null) {
            root.removeView(web);
            web.destroy();
        }
        super.onDestroy();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        // Back from the quick settings shade, where NFC may just have been switched. It takes a moment.
        if (!hasFocus) return;
        main.removeCallbacks(checkNfc);
        for (long after : new long[] {0, 700, 2000}) main.postDelayed(checkNfc, after);
    }

    @Override
    public void onUserInteraction() {
        super.onUserInteraction();
        if (resumed) stayAwake();
    }

    private void stayAwake() {
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        main.removeCallbacks(letScreenSleep);
        main.postDelayed(letScreenSleep, STAY_AWAKE_MS);
    }

    @SuppressWarnings("deprecation") // the older calls are for Android 8 to 10
    private WindowInsets keepClearOfBarsAndKeyboard(View v, WindowInsets in) {
        if (Build.VERSION.SDK_INT >= 30) {
            Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(i.left, i.top, i.right, i.bottom);
            return WindowInsets.CONSUMED;
        }
        v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom());
        return in.consumeSystemWindowInsets();
    }

    // ---- taps ----

    private void refreshNfc() {
        boolean canAnswer = nfc != null && getPackageManager().hasSystemFeature(PackageManager.FEATURE_NFC_HOST_CARD_EMULATION);
        String now = !canAnswer ? "none" : nfc.isEnabled() ? "on" : "off";
        // Once is enough: asking again restarts the radio and would cut off a tap already under way.
        if (!now.equals("on")) answering = false;
        else if (resumed && !answering) startAnsweringTaps();
        if (!now.equals(nfcState)) {
            nfcState = now;
            tellPage("nfc", now);
        }
    }

    /**
     * While we're in front: Android sends card readers to us rather than to another app that uses
     * the same standard, and (Android 15 and later) this phone stops looking for cards itself, so
     * two phones held together aren't both trying to be the reader.
     */
    private void startAnsweringTaps() {
        answering = true;
        try {
            CardEmulation.getInstance(nfc).setPreferredService(this, new ComponentName(this, CardService.class));
            if (Build.VERSION.SDK_INT >= 35) {
                nfc.setDiscoveryTechnology(this, NfcAdapter.FLAG_READER_DISABLE, NfcAdapter.FLAG_LISTEN_KEEP);
            }
        } catch (RuntimeException e) {
            // Not every maker supports both. Taps still work through Android's normal routing.
        }
    }

    private void stopAnsweringTaps() {
        answering = false;
        if (nfc == null) return;
        try {
            if (Build.VERSION.SDK_INT >= 35) nfc.resetDiscoveryTechnology(this);
            CardEmulation.getInstance(nfc).unsetPreferredService(this);
        } catch (RuntimeException e) {
            // Nothing was set.
        }
    }

    private void onShared() {
        long now = SystemClock.elapsedRealtime();
        boolean sameTap = now - lastShared < SAME_TAP_MS;
        lastShared = now;
        if (sameTap || !resumed) return;
        stayAwake();
        buzzTwice();
        tellPage("shared", null);
    }

    private void buzzTwice() {
        Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
        if (v == null || !v.hasVibrator()) return;
        v.vibrate(Build.VERSION.SDK_INT >= 29
                ? VibrationEffect.createPredefined(VibrationEffect.EFFECT_DOUBLE_CLICK)
                : VibrationEffect.createWaveform(new long[] {0, 40, 80, 40}, -1));
    }

    // ---- back closes an open panel first ----

    private void setPanelOpen(boolean open) {
        if (panelOpen == open) return;
        panelOpen = open;
        if (Build.VERSION.SDK_INT < 33) return;
        if (open) {
            OnBackInvokedCallback callback = new OnBackInvokedCallback() {
                @Override public void onBackInvoked() {
                    tellPage("back", null);
                }
            };
            backCallback = callback;
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, callback);
        } else if (backCallback != null) {
            getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback((OnBackInvokedCallback) backCallback);
            backCallback = null;
        }
    }

    // How Android 12 and older report the back gesture. setPanelOpen covers the newer way.
    @Override
    @SuppressLint("GestureBackNavigation")
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (panelOpen) tellPage("back", null);
        else super.onBackPressed();
    }

    // ---- talking to the page ----

    /** Calls App.name(arg) in app.js. The page asks for the current state itself when it starts. */
    private void tellPage(String name, String arg) {
        if (web == null || !pageReady) return;
        web.evaluateJavascript("App." + name + "(" + (arg == null ? "" : JSONObject.quote(arg)) + ")", null);
    }

    /** What app.js can ask of the phone. These calls arrive on a background thread. */
    private final class Bridge {
        private final Context app = getApplicationContext();

        @JavascriptInterface
        public String load() throws JSONException {
            boolean dark = (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
            JSONObject o = new JSONObject();
            o.put("edits", new JSONObject(Store.edits(app)));
            o.put("active", Store.active(app));
            o.put("nfc", nfcState);
            o.put("theme", dark ? "dark" : "light");
            o.put("tile", Build.VERSION.SDK_INT >= 33);
            o.put("model", Build.MODEL);
            try {
                o.put("version", getPackageManager().getPackageInfo(getPackageName(), 0).versionName);
            } catch (PackageManager.NameNotFoundException e) {
                // We are installed.
            }
            return o.toString();
        }

        @JavascriptInterface
        public void sync(String cards) {
            Store.setCards(app, cards);
            Shortcuts.publish(app);
        }

        @JavascriptInterface
        public void save(String edits) {
            Store.setEdits(app, edits);
        }

        @JavascriptInterface
        public void activate(String id) {
            Store.setActive(app, id);
        }

        /** Opens your messages app with the number and words filled in. You press send. */
        @JavascriptInterface
        public boolean text(String number, String body) {
            String digits = number.replaceAll("[^+0-9]", "");
            return launch(new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:" + digits)).putExtra("sms_body", body));
        }

        @JavascriptInterface
        public boolean email(String to, String subject, String body) {
            Uri uri = Uri.parse("mailto:" + Uri.encode(to, "@") + "?subject=" + Uri.encode(subject) + "&body=" + Uri.encode(body));
            return launch(new Intent(Intent.ACTION_SENDTO, uri));
        }

        /** Opens a card's page in the browser, to walk someone through it on this phone. */
        @JavascriptInterface
        public void open(String url) {
            if (url.startsWith("https://")) launch(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
        }

        @JavascriptInterface
        public void share(String title, String text) {
            Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain")
                    .putExtra(Intent.EXTRA_TITLE, title)
                    .putExtra(Intent.EXTRA_TEXT, text);
            launch(Intent.createChooser(send, null));
        }

        @JavascriptInterface
        public void nfcSettings() {
            if (!launch(new Intent(Settings.ACTION_NFC_SETTINGS))) launch(new Intent(Settings.ACTION_WIRELESS_SETTINGS));
        }

        @JavascriptInterface
        public void overlay(final boolean open) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    setPanelOpen(open);
                }
            });
        }

        /** Full brightness while a client is scanning, back to normal after. */
        @JavascriptInterface
        public void bright(final boolean on) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    WindowManager.LayoutParams p = getWindow().getAttributes();
                    p.screenBrightness = on ? WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_FULL : WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE;
                    getWindow().setAttributes(p);
                }
            });
        }

        @JavascriptInterface
        public void keyboard() {
            main.postDelayed(new Runnable() {
                @Override public void run() {
                    if (web == null) return;
                    web.requestFocus();
                    InputMethodManager keys = (InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
                    if (keys != null) keys.showSoftInput(web, 0);
                }
            }, 80);
        }

        @JavascriptInterface
        public void buzz(final String kind) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (kind.equals("shared")) { // showing you what a tap feels like
                        buzzTwice();
                        return;
                    }
                    int effect = !kind.equals("reject") ? HapticFeedbackConstants.CLOCK_TICK
                            : Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.REJECT : HapticFeedbackConstants.LONG_PRESS;
                    if (web != null) web.performHapticFeedback(effect);
                }
            });
        }

        @JavascriptInterface
        public void addTile() {
            if (Build.VERSION.SDK_INT < 33) return;
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    StatusBarManager bar = getSystemService(StatusBarManager.class);
                    if (bar == null) return;
                    bar.requestAddTileService(new ComponentName(MainActivity.this, CardTile.class), getString(R.string.app_name),
                            Icon.createWithResource(MainActivity.this, R.drawable.ic_tile), getMainExecutor(), new Consumer<Integer>() {
                                @Override public void accept(Integer result) {
                                    if (result == StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ALREADY_ADDED) {
                                        Toast.makeText(MainActivity.this, R.string.tile_there, Toast.LENGTH_SHORT).show();
                                    }
                                }
                            });
                }
            });
        }

        /** Starts another app and reports whether there was one to start. */
        private boolean launch(final Intent intent) {
            FutureTask<Boolean> task = new FutureTask<>(new Callable<Boolean>() {
                @Override public Boolean call() {
                    try {
                        startActivity(intent);
                        return true;
                    } catch (ActivityNotFoundException | SecurityException e) {
                        return false;
                    }
                }
            });
            runOnUiThread(task);
            try {
                return task.get(3, TimeUnit.SECONDS);
            } catch (Exception e) {
                return false;
            }
        }
    }
}
