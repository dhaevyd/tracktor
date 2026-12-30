package app.glovebox.mobile;

import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.util.List;

/** The app's own pages. Uploaded files are served straight from private storage. */
public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(GloveboxPlugin.class);
        Downloads downloads = new Downloads(this);
        super.onCreate(savedInstanceState);

        Bridge bridge = getBridge();
        bridge.setWebViewClient(new BridgeWebViewClient(bridge) {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                File file = upload(request.getUrl());
                if (file == null) return super.shouldInterceptRequest(view, request);
                try {
                    return new WebResourceResponse(Uploads.mimeType(file.getName()), null,
                            new FileInputStream(file));
                } catch (Exception missing) {
                    return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null,
                            new ByteArrayInputStream(new byte[0]));
                }
            }
        });
        bridge.getWebView().setDownloadListener((url, agent, disposition, mime, length) -> {
            File file = upload(Uri.parse(url));
            if (file != null) {
                downloads.save(url, disposition, Uploads.mimeType(file.getName()),
                        () -> new FileInputStream(file));
            }
        });
    }

    @Override
    public void onConfigurationChanged(android.content.res.Configuration config) {
        super.onConfigurationChanged(config);
        // Capacitor repaints the bars from the phone's theme here; the app's theme wins.
        getWindow().getDecorView().post(() -> GloveboxPlugin.paintBars(this));
    }

    /** The stored file behind an app `/api/files/<name>` address, or null for anything else. */
    private File upload(Uri url) {
        List<String> path = url.getPathSegments();
        if (!"localhost".equals(url.getHost()) || path.size() != 3
                || !"api".equals(path.get(0)) || !"files".equals(path.get(1))) {
            return null;
        }
        try {
            return Uploads.file(this, path.get(2));
        } catch (IllegalArgumentException outside) {
            return null;
        }
    }
}
