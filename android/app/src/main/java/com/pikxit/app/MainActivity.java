package com.pikxit.app;

import android.annotation.SuppressLint;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.HashMap;
import java.util.Map;

/** Shows the PikXit pages that are packed inside the app, and adds the camera, saving and sharing. */
public class MainActivity extends ComponentActivity {

    /** A made-up address for the packed pages. Nothing is ever fetched from the internet. */
    static final String HOME = "https://app.pikxit.local/";

    WebView web;
    private ValueCallback<Uri[]> waitingForPhoto;
    private Uri cameraPhoto;
    private ActivityResultLauncher<Intent> photoPicker;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        deleteOldPhotos();

        web = new WebView(this);
        FrameLayout frame = new FrameLayout(this);
        frame.addView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(frame);

        // Keep the page clear of the status bar, the camera cut-out, the navigation bar and the keyboard.
        ViewCompat.setOnApplyWindowInsetsListener(frame, (view, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars()
                    | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return WindowInsetsCompat.CONSUMED;
        });

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(true);   // needed to read the photo that was picked
        web.addJavascriptInterface(new Bridge(), "PikXitApp");
        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> callback, FileChooserParams params) {
                return choosePhoto(callback);
            }
        });

        photoPicker = registerForActivityResult(
                new ActivityResultContracts.StartActivityForResult(), result -> {
                    Uri photo = null;
                    if (result.getResultCode() == RESULT_OK) {
                        Intent data = result.getData();
                        photo = data != null && data.getData() != null ? data.getData() : cameraPhoto;
                    }
                    if (waitingForPhoto != null) {
                        waitingForPhoto.onReceiveValue(photo == null ? null : new Uri[]{photo});
                        waitingForPhoto = null;
                    }
                });

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (web.canGoBack()) web.goBack(); else finish();
            }
        });

        web.loadUrl(HOME);
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    // ---- Choosing a photo ----

    private boolean choosePhoto(ValueCallback<Uri[]> callback) {
        if (waitingForPhoto != null) waitingForPhoto.onReceiveValue(null);
        waitingForPhoto = callback;
        cameraPhoto = null;

        Intent gallery = new Intent(Intent.ACTION_GET_CONTENT)
                .addCategory(Intent.CATEGORY_OPENABLE).setType("image/*");
        Intent chooser = Intent.createChooser(gallery, getString(R.string.choose_photo));

        Intent camera = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
        if (camera.resolveActivity(getPackageManager()) != null) {
            cameraPhoto = shareable(new File(photoFolder(), "camera-" + System.currentTimeMillis() + ".jpg"));
            camera.putExtra(MediaStore.EXTRA_OUTPUT, cameraPhoto);
            camera.setClipData(ClipData.newRawUri(null, cameraPhoto));
            camera.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[]{camera});
        }
        try {
            photoPicker.launch(chooser);
            return true;
        } catch (ActivityNotFoundException e) {
            waitingForPhoto = null;
            say(R.string.no_app);
            return false;
        }
    }

    private File photoFolder() {
        File folder = new File(getCacheDir(), "photos");
        folder.mkdirs();
        return folder;
    }

    private Uri shareable(File file) {
        return FileProvider.getUriForFile(this, getPackageName() + ".files", file);
    }

    /** Camera photos and shared copies are only needed while the app is open. */
    private void deleteOldPhotos() {
        File[] files = photoFolder().listFiles();
        if (files != null) for (File f : files) f.delete();
    }

    private void say(int message) {
        runOnUiThread(() -> Toast.makeText(this, message, Toast.LENGTH_LONG).show());
    }

    // ---- Saving and sharing, called by the page ----

    class Bridge {
        @JavascriptInterface
        public void save(String base64, String name) {
            ContentResolver store = getContentResolver();
            ContentValues info = new ContentValues();
            info.put(MediaStore.Images.Media.DISPLAY_NAME, name);
            info.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
            info.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/PikXit");
            info.put(MediaStore.Images.Media.IS_PENDING, 1);
            Uri photo = null;
            try {
                photo = store.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, info);
                if (photo == null) throw new IOException("No place to save");
                try (OutputStream out = store.openOutputStream(photo)) {
                    if (out == null) throw new IOException("Can't write");
                    out.write(Base64.decode(base64, Base64.DEFAULT));
                }
                info.clear();
                info.put(MediaStore.Images.Media.IS_PENDING, 0);
                store.update(photo, info, null, null);
                say(R.string.saved);
            } catch (IOException | RuntimeException e) {
                if (photo != null) store.delete(photo, null, null);
                say(R.string.not_saved);
            }
        }

        @JavascriptInterface
        public void share(String base64, String name) {
            try {
                File file = new File(photoFolder(), new File(name).getName());
                try (OutputStream out = new FileOutputStream(file)) {
                    out.write(Base64.decode(base64, Base64.DEFAULT));
                }
                Uri photo = shareable(file);
                Intent send = new Intent(Intent.ACTION_SEND).setType("image/jpeg")
                        .putExtra(Intent.EXTRA_STREAM, photo)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                send.setClipData(ClipData.newRawUri(null, photo));
                runOnUiThread(() -> startActivity(Intent.createChooser(send, getString(R.string.share_photo))));
            } catch (IOException | RuntimeException e) {
                say(R.string.not_saved);
            }
        }
    }

    // ---- Serving the packed pages ----

    private static final Map<String, String> TYPES = new HashMap<>();
    static {
        TYPES.put("html", "text/html");
        TYPES.put("css", "text/css");
        TYPES.put("js", "text/javascript");
        TYPES.put("svg", "image/svg+xml");
        TYPES.put("png", "image/png");
        TYPES.put("woff2", "font/woff2");
        TYPES.put("wasm", "application/wasm");
    }

    private class Pages extends WebViewClient {
        private boolean isOurs(Uri url) {
            return HOME.equals(url.getScheme() + "://" + url.getHost() + "/");
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if ("blob".equals(url.getScheme()) || "data".equals(url.getScheme())) return null;
            if (!isOurs(url)) return notFound();
            String path = url.getPath() == null ? "/" : url.getPath();
            if (path.endsWith("/")) path += "index.html";
            try {
                InputStream file = getAssets().open("site" + path);
                String type = TYPES.get(path.substring(path.lastIndexOf('.') + 1));
                boolean text = type != null && (type.startsWith("text/") || type.endsWith("xml"));
                return new WebResourceResponse(type == null ? "application/octet-stream" : type,
                        text ? "utf-8" : null, file);
            } catch (IOException e) {
                return notFound();
            }
        }

        /** Android can close the page to free memory. Start it again instead of crashing. */
        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            recreate();
            return true;
        }

        private WebResourceResponse notFound() {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", new HashMap<>(), null);
        }

        /** Our own pages open in the app. Every other link opens in the phone's browser. */
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (isOurs(url)) return false;
            if (!"https".equals(url.getScheme()) && !"http".equals(url.getScheme())) return true;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, url));
            } catch (ActivityNotFoundException e) {
                say(R.string.no_app);
            }
            return true;
        }
    }
}
