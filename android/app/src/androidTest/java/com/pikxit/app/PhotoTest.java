package com.pikxit.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.provider.MediaStore;
import android.util.Base64;

import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import org.junit.Test;
import org.junit.runner.RunWith;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/** Runs the whole job on a phone: add a photo, find the face, crop it and save it to the gallery. */
@RunWith(AndroidJUnit4.class)
public class PhotoTest {
    private ActivityScenario<MainActivity> app;

    private String js(String code) throws Exception {
        CountDownLatch done = new CountDownLatch(1);
        String[] answer = new String[1];
        app.onActivity(a -> a.web.evaluateJavascript(code, r -> { answer[0] = r; done.countDown(); }));
        assertTrue("No answer from the page to: " + code, done.await(30, TimeUnit.SECONDS));
        return answer[0];
    }

    private void waitFor(String condition, int seconds) throws Exception {
        long end = System.currentTimeMillis() + seconds * 1000L;
        while (System.currentTimeMillis() < end) {
            if ("true".equals(js("try{!!(" + condition + ")}catch(e){false}"))) return;
            Thread.sleep(300);
        }
        throw new AssertionError("Waited too long for: " + condition + ". Status: "
                + js("document.getElementById('statusText')&&document.getElementById('statusText').textContent"));
    }

    private void picture(String name) throws Exception {
        Thread.sleep(1200);
        Bitmap b = InstrumentationRegistry.getInstrumentation().getUiAutomation().takeScreenshot();
        Context c = InstrumentationRegistry.getInstrumentation().getTargetContext();
        try (FileOutputStream out = new FileOutputStream(new File(c.getExternalFilesDir(null), name + ".jpg"))) {
            b.compress(Bitmap.CompressFormat.JPEG, 92, out);
        }
    }

    private void addTestPhoto() throws Exception {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        try (InputStream in = InstrumentationRegistry.getInstrumentation().getContext().getAssets().open("portrait.jpg")) {
            byte[] part = new byte[8192];
            for (int n; (n = in.read(part)) > 0; ) bytes.write(part, 0, n);
        }
        js("fetch('data:image/jpeg;base64," + Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP)
                + "').then(r=>r.blob()).then(b=>handleFile(new File([b],'portrait.jpg',{type:'image/jpeg'})));1");
    }

    private int saved(String name, int[] size) {
        Context c = InstrumentationRegistry.getInstrumentation().getTargetContext();
        try (Cursor q = c.getContentResolver().query(MediaStore.Images.Media.EXTERNAL_CONTENT_URI,
                new String[]{MediaStore.Images.Media.WIDTH, MediaStore.Images.Media.HEIGHT},
                MediaStore.Images.Media.DISPLAY_NAME + " LIKE ?", new String[]{name + "%"}, null)) {
            if (q == null || !q.moveToFirst()) return 0;
            size[0] = q.getInt(0);
            size[1] = q.getInt(1);
            return q.getCount();
        }
    }

    @Test
    public void makesAndSavesAPassportPhoto() throws Exception {
        app = ActivityScenario.launch(MainActivity.class);
        waitFor("document.readyState==='complete' && APP && state.spec", 60);
        js("document.getElementById('country').value='IN';document.getElementById('country').dispatchEvent(new Event('change'));1");
        picture("1-home");

        addTestPhoto();
        waitFor("!document.getElementById('result').hidden && !document.getElementById('downloadBtn').disabled", 180);
        picture("2-photo");
        assertEquals("The face should be found. Page says: " + js("document.getElementById('statusText').textContent"),
                "true", js("!!state.face"));
        js("document.documentElement.style.scrollBehavior='auto';document.getElementById('output').scrollIntoView();1");
        picture("2-photo");
        js("document.getElementById('result').scrollIntoView();1");
        picture("3-checks");
        js("document.getElementById('sheetPreview').scrollIntoView();1");
        picture("4-print-sheet");

        js("document.getElementById('downloadBtn').click();1");
        int[] size = new int[2];
        for (int i = 0; i < 40 && saved("pikxit_in_passport_630x810", size) == 0; i++) Thread.sleep(500);
        assertTrue("The photo should be in the gallery", saved("pikxit_in_passport_630x810", size) > 0);
        assertEquals(630, size[0]);
        assertEquals(810, size[1]);

        // Pictures for the Google Play page. None of them shows a real person.
        String[][] pages = {{"store-2-sizes", "/passport-photo-size/"}, {"store-3-rejected", "/passport-photo-rejected/"},
                {"store-4-us-visa", "/us-visa-photo/"}, {"store-5-oci", "/oci-photo/"}, {"store-1-home", "/"}};
        for (String[] page : pages) {
            js("location.href='" + page[1] + "';1");
            waitFor("location.pathname==='" + page[1] + "' && document.readyState==='complete' && !!document.querySelector('h1')", 30);
            picture(page[0]);
        }
        app.close();
    }

    @Test
    public void cannotUseTheInternet() {
        Context c = InstrumentationRegistry.getInstrumentation().getTargetContext();
        assertFalse(c.checkSelfPermission(Manifest.permission.INTERNET) == PackageManager.PERMISSION_GRANTED);
    }
}
