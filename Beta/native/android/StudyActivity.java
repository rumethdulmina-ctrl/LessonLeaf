package app.lessonleaf.beta;

import android.app.Activity;
import android.os.Bundle;
import android.os.Build;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.graphics.Insets;
import android.view.WindowInsets;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;
import java.io.InputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

/** The system browser handles every sign-in and network request. */
public final class StudyActivity extends Activity {
    private static final String LIBRARY = "https://lessonleaf-google-beta.netlify.app/phone";
    private WebView syllabus;
    private boolean online() {
        ConnectivityManager cm = getSystemService(ConnectivityManager.class);
        NetworkCapabilities net = cm == null ? null : cm.getNetworkCapabilities(cm.getActiveNetwork());
        return net != null && net.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
    }
    private void openLibrary(String target) {
        if (!target.equals(LIBRARY) && !target.equals(LIBRARY+"?action=resume") && !target.equals(LIBRARY+"?action=focus") && !target.equals(LIBRARY+"?action=add") && !(target.startsWith(LIBRARY+"?topic=") &&
                target.substring(LIBRARY.length()+7).matches("[0-3]-[0-9]{1,2}-[0-9]{1,2}"))) return;
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(target));
        intent.addCategory(Intent.CATEGORY_BROWSABLE);
        // Standard Custom Tabs intent. Browsers without support open an ordinary tab.
        Bundle options = new Bundle();
        options.putBinder("android.support.customtabs.extra.SESSION", null);
        options.putInt("android.support.customtabs.extra.TOOLBAR_COLOR", 0xff113f35);
        options.putBoolean("android.support.customtabs.extra.ENABLE_URLBAR_HIDING",true);
        options.putInt("android.support.customtabs.extra.TITLE_VISIBILITY",1);
        intent.putExtras(options);
        try {startActivity(intent);}
        catch (ActivityNotFoundException missing) {
            Toast.makeText(this, "Install a browser to open your library.", Toast.LENGTH_LONG).show();
        }
    }
    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        FrameLayout root = new FrameLayout(this);
        if (Build.VERSION.SDK_INT >= 35) {
            root.setOnApplyWindowInsetsListener((v,i) -> {
                Insets bar = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(bar.left,bar.top,bar.right,bar.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(root);
        try (InputStream in = getAssets().open("Syllabus.html")) {
            java.io.ByteArrayOutputStream bytes = new java.io.ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n=in.read(buf))!=-1) bytes.write(buf,0,n);
            String html = new String(bytes.toByteArray(), StandardCharsets.UTF_8);
            syllabus = new WebView(this);
            WebSettings settings = syllabus.getSettings();
            settings.setAllowFileAccess(false);
            settings.setAllowContentAccess(false);
            settings.setBlockNetworkLoads(true);
            settings.setJavaScriptEnabled(true);
            syllabus.setWebViewClient(new WebViewClient() {
                @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest req) {
                    if (req.isForMainFrame() && req.hasGesture()) openLibrary(req.getUrl().toString());
                    return true;
                }
            });
            root.addView(syllabus);
            syllabus.loadDataWithBaseURL("https://syllabus.invalid/",html,"text/html","UTF-8",null);
        } catch (IOException | RuntimeException missing) {
            root.removeAllViews();
            TextView help = new TextView(this);
            help.setGravity(android.view.Gravity.CENTER);
            help.setText("Offline syllabus unavailable. Tap to open your library.");
            help.setOnClickListener(v -> openLibrary(LIBRARY));
            root.addView(help);
        }
        if(saved == null && online()) {
            String action=getIntent().getAction();
            if(Intent.ACTION_MAIN.equals(action))openLibrary(LIBRARY);
            else if("app.lessonleaf.beta.RESUME".equals(action))openLibrary(LIBRARY+"?action=resume");
            else if("app.lessonleaf.beta.ADD".equals(action))openLibrary(LIBRARY+"?action=add");
            else if("app.lessonleaf.beta.FOCUS".equals(action))openLibrary(LIBRARY+"?action=focus");
        }
    }
    @Override public void onDestroy(){
        if(syllabus != null)syllabus.destroy();
        super.onDestroy();
    }
}
