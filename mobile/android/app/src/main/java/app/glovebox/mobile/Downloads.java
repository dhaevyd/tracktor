package app.glovebox.mobile;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.webkit.URLUtil;
import android.widget.Toast;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.concurrent.Callable;

/** Asks where to save a file, then copies it there off the main thread. */
final class Downloads {
    private final AppCompatActivity activity;
    private final ActivityResultLauncher<Intent> picker;
    private Callable<InputStream> source;

    /** Must be created before the activity starts. */
    Downloads(AppCompatActivity activity) {
        this.activity = activity;
        picker = activity.registerForActivityResult(
                new ActivityResultContracts.StartActivityForResult(), result -> {
                    Intent data = result.getData();
                    if (result.getResultCode() == Activity.RESULT_OK && data != null) {
                        copy(data.getData(), source);
                    }
                });
    }

    void save(String url, String disposition, String mime, Callable<InputStream> from) {
        source = from;
        String name = URLUtil.guessFileName(url, disposition, mime);
        picker.launch(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType(mime == null || mime.isEmpty() ? "application/octet-stream" : mime)
                .putExtra(Intent.EXTRA_TITLE, name));
    }

    private void copy(Uri target, Callable<InputStream> from) {
        if (target == null || from == null) return;
        new Thread(() -> {
            boolean saved = false;
            try (InputStream in = from.call();
                    OutputStream out = activity.getContentResolver().openOutputStream(target, "wt")) {
                byte[] buffer = new byte[64 * 1024];
                for (int read; (read = in.read(buffer)) != -1; ) out.write(buffer, 0, read);
                saved = true;
            } catch (Exception error) {
                android.util.Log.e("Glovebox", "Download failed", error);
            }
            int message = saved ? R.string.saved : R.string.save_failed;
            activity.runOnUiThread(() -> Toast.makeText(activity, message, Toast.LENGTH_SHORT).show());
        }).start();
    }
}
