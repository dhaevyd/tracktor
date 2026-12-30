package app.glovebox.mobile;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.util.Base64;
import android.view.WindowManager;
import androidx.core.content.FileProvider;
import androidx.activity.result.ActivityResult;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.FragmentActivity;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import io.requery.android.database.sqlite.SQLiteDatabase;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Database, files, saving, phone lock and the server screen, for the app's own pages. */
@CapacitorPlugin(name = "Glovebox")
public class GloveboxPlugin extends Plugin {
    private static SQLiteDatabase database;
    // One thread for every statement, whichever screen instance asks: a transaction belongs to
    // the thread that began it.
    private static final ExecutorService sql = Executors.newSingleThreadExecutor();

    private static synchronized SQLiteDatabase database(Context context) {
        if (database == null || !database.isOpen()) {
            File file = context.getDatabasePath("glovebox.db");
            file.getParentFile().mkdirs();
            // The default handler deletes a database it finds corrupt. Keep the file instead.
            database = SQLiteDatabase.openDatabase(file.getPath(), null,
                    SQLiteDatabase.OPEN_READWRITE | SQLiteDatabase.CREATE_IF_NECESSARY,
                    db -> { });
        }
        return database;
    }

    private static Object[] params(PluginCall call) throws JSONException {
        JSONArray array = call.getArray("params", new JSArray());
        Object[] values = new Object[array.length()];
        for (int i = 0; i < values.length; i++) {
            Object value = array.get(i);
            if (value == JSONObject.NULL) value = null;
            else if (value instanceof Boolean) value = (Boolean) value ? 1 : 0;
            values[i] = value;
        }
        return values;
    }

    /** Undoes a transaction left behind by a page that was closed or reloaded. */
    @PluginMethod
    public void dbReset(PluginCall call) {
        sql.execute(() -> {
            try {
                SQLiteDatabase db = database(getContext());
                while (db.inTransaction()) db.endTransaction();
                call.resolve();
            } catch (Exception error) {
                call.reject(error.getMessage(), error);
            }
        });
    }

    @PluginMethod
    public void dbRun(PluginCall call) {
        sql.execute(() -> {
            try {
                Object[] values = params(call);
                database(getContext()).execSQL(call.getString("sql"), values);
                call.resolve();
            } catch (Exception error) {
                call.reject(error.getMessage(), error);
            }
        });
    }

    @PluginMethod
    public void dbQuery(PluginCall call) {
        sql.execute(() -> query(call));
    }

    private void query(PluginCall call) {
        try (Cursor cursor = database(getContext()).rawQuery(call.getString("sql"), params(call))) {
            JSONArray rows = new JSONArray();
            while (cursor.moveToNext()) {
                JSONArray row = new JSONArray();
                for (int i = 0; i < cursor.getColumnCount(); i++) {
                    switch (cursor.getType(i)) {
                        case Cursor.FIELD_TYPE_NULL:
                            row.put(JSONObject.NULL);
                            break;
                        case Cursor.FIELD_TYPE_INTEGER:
                            row.put(cursor.getLong(i));
                            break;
                        case Cursor.FIELD_TYPE_FLOAT:
                            row.put(cursor.getDouble(i));
                            break;
                        case Cursor.FIELD_TYPE_BLOB:
                            row.put(Base64.encodeToString(cursor.getBlob(i), Base64.NO_WRAP));
                            break;
                        default:
                            row.put(cursor.getString(i));
                    }
                }
                rows.put(row);
            }
            JSObject result = new JSObject();
            result.put("rows", rows);
            call.resolve(result);
        } catch (Exception error) {
            call.reject(error.getMessage(), error);
        }
    }

    @PluginMethod
    public void fileWrite(PluginCall call) {
        try {
            File target = Uploads.file(getContext(), call.getString("name"));
            // Written beside the target first, so a full disk never leaves half a file.
            File part = new File(getContext().getCacheDir(), "upload.part");
            try (FileOutputStream out = new FileOutputStream(part)) {
                out.write(Base64.decode(call.getString("data"), Base64.DEFAULT));
                out.getFD().sync();
            }
            Files.move(part.toPath(), target.toPath(), StandardCopyOption.REPLACE_EXISTING);
            call.resolve();
        } catch (Exception error) {
            call.reject(error.getMessage(), error);
        }
    }

    @PluginMethod
    public void fileRead(PluginCall call) {
        try (FileInputStream in = new FileInputStream(Uploads.file(getContext(), call.getString("name")))) {
            JSObject result = new JSObject();
            result.put("data", Base64.encodeToString(readAll(in), Base64.NO_WRAP));
            call.resolve(result);
        } catch (Exception error) {
            call.reject(error.getMessage(), error);
        }
    }

    private static byte[] readAll(FileInputStream in) throws IOException {
        java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
        byte[] buffer = new byte[64 * 1024];
        for (int read; (read = in.read(buffer)) != -1; ) out.write(buffer, 0, read);
        return out.toByteArray();
    }

    @PluginMethod
    public void fileRemove(PluginCall call) {
        try {
            Uploads.file(getContext(), call.getString("name")).delete();
            call.resolve();
        } catch (Exception error) {
            call.reject(error.getMessage(), error);
        }
    }

    @PluginMethod
    public void fileList(PluginCall call) {
        JSArray names = new JSArray();
        File[] files = Uploads.folder(getContext()).listFiles(File::isFile);
        if (files != null) for (File file : files) names.put(file.getName());
        JSObject result = new JSObject();
        result.put("names", names);
        call.resolve(result);
    }

    // A file to be saved is handed over in pieces first. Passing it with saveDocument would put it
    // in the activity's saved state, which Android limits to about 1 MB.
    private File outgoing() {
        return new File(getContext().getCacheDir(), "outgoing.tmp");
    }

    @PluginMethod
    public void stashWrite(PluginCall call) {
        try (FileOutputStream out = new FileOutputStream(outgoing(), !call.getBoolean("first", false))) {
            out.write(Base64.decode(call.getString("data"), Base64.DEFAULT));
            call.resolve();
        } catch (Exception error) {
            call.reject(error.getMessage(), error);
        }
    }

    @PluginMethod
    public void saveDocument(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType(call.getString("mime", "application/octet-stream"))
                .putExtra(Intent.EXTRA_TITLE, call.getString("name", "glovebox"));
        startActivityForResult(call, intent, "documentChosen");
    }

    @ActivityCallback
    private void documentChosen(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            outgoing().delete();
            JSObject reply = new JSObject();
            reply.put("saved", false);
            call.resolve(reply);
            return;
        }
        Uri uri = data.getData();
        new Thread(() -> {
            try {
                // Closed before reporting: a cloud drive may only fail at that point.
                try (FileInputStream in = new FileInputStream(outgoing());
                        OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
                    byte[] buffer = new byte[64 * 1024];
                    for (int read; (read = in.read(buffer)) != -1; ) out.write(buffer, 0, read);
                }
                outgoing().delete();
                JSObject reply = new JSObject();
                reply.put("saved", true);
                call.resolve(reply);
            } catch (Exception error) {
                call.reject(error.getMessage(), error);
            }
        }).start();
    }

    /** Hands a stored file to whatever app on the phone can show it. */
    @PluginMethod
    public void openFile(PluginCall call) {
        JSObject reply = new JSObject();
        try {
            File file = Uploads.file(getContext(), call.getString("name"));
            if (!file.isFile()) throw new IOException("File not found");
            Uri uri = FileProvider.getUriForFile(
                    getContext(), getContext().getPackageName() + ".fileprovider", file);
            getActivity().startActivity(new Intent(Intent.ACTION_VIEW)
                    .setDataAndType(uri, Uploads.mimeType(file.getName()))
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
            reply.put("opened", true);
            call.resolve(reply);
        } catch (android.content.ActivityNotFoundException none) {
            reply.put("opened", false);
            call.resolve(reply);
        } catch (Exception error) {
            call.reject(error.getMessage(), error);
        }
    }

    /** Paints the strips behind the status and navigation bars to match the app's theme. */
    @PluginMethod
    public void setBarColor(PluginCall call) {
        barColor = android.graphics.Color.parseColor(call.getString("color", "#fafafa"));
        getActivity().runOnUiThread(() -> {
            paintBars(getActivity());
            call.resolve();
        });
    }

    private static Integer barColor;

    static void paintBars(Activity activity) {
        if (barColor == null) return;
        android.view.View decor = activity.getWindow().getDecorView();
        // A new drawable: changing the colour of the old one is not redrawn until the next change.
        decor.setBackground(new android.graphics.drawable.ColorDrawable(barColor));
        decor.invalidate();
    }

    /** Keeps records out of screenshots and the recent-apps preview while the lock is on. */
    @PluginMethod
    public void setSecure(PluginCall call) {
        boolean on = call.getBoolean("on", false);
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            call.resolve();
        });
    }

    private static final int AUTHENTICATORS =
            BiometricManager.Authenticators.BIOMETRIC_WEAK
                    | BiometricManager.Authenticators.DEVICE_CREDENTIAL;

    private boolean canLock() {
        KeyguardManager keyguard = getContext().getSystemService(KeyguardManager.class);
        return keyguard != null && keyguard.isDeviceSecure();
    }

    @PluginMethod
    public void lockAvailable(PluginCall call) {
        JSObject result = new JSObject();
        result.put("available", canLock());
        call.resolve(result);
    }

    @PluginMethod
    public void unlock(PluginCall call) {
        JSObject result = new JSObject();
        // A phone whose screen lock was removed must not shut its owner out of their records.
        if (!canLock()) {
            result.put("ok", true);
            call.resolve(result);
            return;
        }
        FragmentActivity activity = (FragmentActivity) getActivity();
        activity.runOnUiThread(() -> {
            BiometricPrompt prompt = new BiometricPrompt(activity,
                    ContextCompat.getMainExecutor(activity),
                    new BiometricPrompt.AuthenticationCallback() {
                        @Override
                        public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) {
                            result.put("ok", true);
                            call.resolve(result);
                        }

                        @Override
                        public void onAuthenticationError(int code, CharSequence message) {
                            result.put("ok", false);
                            call.resolve(result);
                        }
                    });
            prompt.authenticate(new BiometricPrompt.PromptInfo.Builder()
                    .setTitle(call.getString("title", "Glovebox"))
                    .setAllowedAuthenticators(AUTHENTICATORS)
                    .build());
        });
    }

    @PluginMethod
    public void openServer(PluginCall call) {
        Intent intent = new Intent(getContext(), ServerActivity.class)
                .putExtra(ServerActivity.EXTRA_URL, call.getString("url"));
        startActivityForResult(call, intent, "serverClosed");
    }

    @ActivityCallback
    private void serverClosed(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Intent data = result.getData();
        String action = data == null ? null : data.getStringExtra(ServerActivity.EXTRA_ACTION);
        JSObject reply = new JSObject();
        // No action means the screen was cleared from above (the app icon, a notification),
        // not that the user asked to leave.
        reply.put("action", action == null ? "reopen" : action);
        call.resolve(reply);
    }
}
