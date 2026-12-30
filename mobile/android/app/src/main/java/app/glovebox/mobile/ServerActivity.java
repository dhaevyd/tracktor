package app.glovebox.mobile;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.CookieManager;
import android.webkit.SslErrorHandler;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AlertDialog;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import java.io.ByteArrayInputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONTokener;

/**
 * A user's own Glovebox server, in a plain WebView. It has no bridge to the phone: nothing the
 * server sends can reach the app's records or files.
 */
public class ServerActivity extends AppCompatActivity {
    static final String EXTRA_URL = "url";
    static final String EXTRA_ACTION = "action";

    private WebView web;
    private Uri home;
    private ValueCallback<Uri[]> chosenFiles;
    /** Set once a signed-in page has been shown. */
    private boolean wasSignedIn;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        home = Uri.parse(getIntent().getStringExtra(EXTRA_URL));
        Downloads downloads = new Downloads(this);
        ActivityResultLauncher<Intent> picker = registerForActivityResult(
                new ActivityResultContracts.StartActivityForResult(), result -> {
                    if (chosenFiles == null) return;
                    chosenFiles.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(
                            result.getResultCode(), result.getData()));
                    chosenFiles = null;
                });

        web = new WebView(this);
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(getColor(R.color.background));
        frame.addView(web);
        setContentView(frame);
        // The strip behind the status bar is always light, so its icons are always dark.
        androidx.core.view.WindowInsetsControllerCompat chrome =
                androidx.core.view.WindowCompat.getInsetsController(getWindow(), frame);
        chrome.setAppearanceLightStatusBars(true);
        chrome.setAppearanceLightNavigationBars(true);
        // Keep the page clear of the camera cutout, system bars and keyboard.
        ViewCompat.setOnApplyWindowInsetsListener(frame, (view, insets) -> {
            androidx.core.graphics.Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars()
                    | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return WindowInsetsCompat.CONSUMED;
        });

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        CookieManager.getInstance().setAcceptCookie(true);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (sameServer(request.getUrl())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, request.getUrl()));
                } catch (ActivityNotFoundException ignored) {
                    // Nothing on this phone opens that kind of link.
                }
                return true;
            }

            @Override
            public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
                // Signing out drops the session cookie and shows the sign-in page: that, and not
                // the Back button, is the way back to the first screen. An expired session keeps
                // its cookie, so it only asks to sign in again.
                if (signedIn()) wasSignedIn = true;
                else if (wasSignedIn && onSignIn(url) && !hasSession()) close("change");
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) close("unreachable");
            }

            @Override
            public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
                handler.cancel();
                close("unreachable");
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                // The web app frees a download's address at once; give the phone time to read it.
                view.evaluateJavascript("if(!window.__gbKeep){window.__gbKeep=1;"
                        + "const r=URL.revokeObjectURL.bind(URL);"
                        + "URL.revokeObjectURL=u=>setTimeout(()=>r(u),60000)}", null);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                    FileChooserParams params) {
                if (chosenFiles != null) chosenFiles.onReceiveValue(null);
                chosenFiles = callback;
                try {
                    picker.launch(params.createIntent());
                } catch (ActivityNotFoundException none) {
                    chosenFiles = null;
                    return false;
                }
                return true;
            }
        });
        web.setDownloadListener((url, agent, disposition, mime, length) -> {
            if (url.startsWith("blob:")) {
                saveBlob(downloads, url, mime);
            } else if (sameServer(Uri.parse(url))) {
                String cookies = CookieManager.getInstance().getCookie(url);
                downloads.save(url, disposition, mime, () -> {
                    HttpURLConnection connection = (HttpURLConnection) new URL(url).openConnection();
                    if (cookies != null) connection.setRequestProperty("Cookie", cookies);
                    // The sign-in cookie must not follow a redirect to somewhere else.
                    connection.setInstanceFollowRedirects(false);
                    if (connection.getResponseCode() != 200) {
                        throw new java.io.IOException("HTTP " + connection.getResponseCode());
                    }
                    return connection.getInputStream();
                });
            }
        });
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (!signedIn()) {
                    // Not in yet (or a server without sign-in): the address may need changing.
                    if (web.canGoBack() && !hasSession()) web.goBack();
                    else askToLeave();
                    return;
                }
                android.webkit.WebBackForwardList history = web.copyBackForwardList();
                int previous = history.getCurrentIndex() - 1;
                if (previous >= 0 && !onSignIn(history.getItemAtIndex(previous).getUrl())) web.goBack();
                else moveTaskToBack(true);
            }
        });

        if (savedInstanceState == null || web.restoreState(savedInstanceState) == null) {
            web.loadUrl(home.toString());
        }
    }

    private boolean hasSession() {
        String cookies = CookieManager.getInstance().getCookie(home.toString());
        return cookies != null && cookies.matches("(?s)(?:.*;\\s*)?session=[^;]+.*");
    }

    private static boolean onSignIn(String url) {
        String path = url == null ? null : Uri.parse(url).getPath();
        return path != null && path.endsWith("/login");
    }

    private boolean signedIn() {
        return hasSession() && !onSignIn(web.getUrl());
    }

    private boolean sameServer(Uri url) {
        return home.getScheme().equals(url.getScheme()) && home.getAuthority() != null
                && home.getAuthority().equals(url.getAuthority());
    }

    /** Files built inside the page (data exports) are read back out of it. */
    private void saveBlob(Downloads downloads, String url, String mime) {
        web.evaluateJavascript("window.__gbFile='';fetch(" + org.json.JSONObject.quote(url)
                + ").then(r=>r.blob()).then(b=>{const f=new FileReader();"
                + "f.onload=()=>window.__gbFile=f.result;f.readAsDataURL(b)})", null);
        waitForBlob(downloads, mime, 0);
    }

    private void waitForBlob(Downloads downloads, String mime, int attempt) {
        web.postDelayed(() -> web.evaluateJavascript("window.__gbFile||''", value -> {
            try {
                String data = String.valueOf(new JSONTokener(value).nextValue());
                int comma = data.indexOf(',');
                if (comma < 0) {
                    if (attempt < 50) waitForBlob(downloads, mime, attempt + 1);
                    return;
                }
                byte[] bytes = Base64.decode(data.substring(comma + 1), Base64.DEFAULT);
                String type = mime == null || mime.isEmpty() ? "application/json" : mime;
                String name = "attachment; filename=\"glovebox-export-"
                        + java.time.LocalDate.now()
                        + (type.contains("json") ? ".json" : type.contains("csv") ? ".csv" : ".bin") + "\"";
                downloads.save(url(), name, type, () -> new ByteArrayInputStream(bytes));
            } catch (Exception error) {
                android.util.Log.e("Glovebox", "Could not read the file", error);
            }
        }), 100);
    }

    private String url() {
        return home.toString();
    }

    private void askToLeave() {
        new AlertDialog.Builder(this)
                .setTitle(R.string.leave_title)
                .setPositiveButton(R.string.change_server, (dialog, which) -> close("change"))
                .setNegativeButton(R.string.close_app, (dialog, which) -> close("exit"))
                .setNeutralButton(R.string.stay, null)
                .show();
    }

    private void close(String action) {
        setResult(RESULT_OK, new Intent().putExtra(EXTRA_ACTION, action));
        finish();
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        web.saveState(state);
    }

    @Override
    protected void onPause() {
        CookieManager.getInstance().flush();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        ((FrameLayout) web.getParent()).removeView(web);
        web.destroy();
        super.onDestroy();
    }
}
