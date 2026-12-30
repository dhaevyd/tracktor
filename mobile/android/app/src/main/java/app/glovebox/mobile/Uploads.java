package app.glovebox.mobile;

import android.content.Context;
import java.io.File;
import java.util.Locale;

/** Receipts and photos, in the app's private storage. */
final class Uploads {
    private Uploads() {}

    static File folder(Context context) {
        File folder = new File(context.getFilesDir(), "uploads");
        folder.mkdirs();
        return folder;
    }

    /** A plain file name only: nothing that could point outside the folder. */
    static File file(Context context, String name) {
        if (name == null || name.isEmpty() || name.equals(".") || name.equals("..")
                || name.contains("/") || name.contains("\\")) {
            throw new IllegalArgumentException("Invalid filename");
        }
        return new File(folder(context), name);
    }

    static String mimeType(String name) {
        String lower = name.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".gif")) return "image/gif";
        if (lower.endsWith(".pdf")) return "application/pdf";
        if (lower.endsWith(".txt")) return "text/plain";
        return "application/octet-stream";
    }
}
