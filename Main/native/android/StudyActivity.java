package app.lessonleaf.study.mobile;

import android.app.Activity;
import android.content.ComponentName;
import android.content.ServiceConnection;
import android.os.IBinder;
import android.support.customtabs.ICustomTabsCallback;
import android.support.customtabs.ICustomTabsService;
import android.os.Bundle;
import android.os.Build;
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
    private static final String LIBRARY = "https://lessonleaf-study-4r8k.workspace-739348.chatgpt.site/phone";
    private WebView syllabus;
    // Only the browser handles the library and sign-in. Use the AndroidX Browser
    // 1.8.0 session protocol. The browser checks Digital Asset Links before hiding UI.
    private static final String SERVICE = "android.support.customtabs.action.CustomTabsService";
    private static final String EXTRA = "android.support.customtabs.extra.";
    private final android.os.Handler ui = new android.os.Handler(android.os.Looper.getMainLooper());
    private boolean bound, pending, launched, fromSyllabus;
    private String destination;
    private FrameLayout root;
    private final Runnable fallback = () -> launch(null, null);
    private final ICustomTabsCallback.Stub callback = new ICustomTabsCallback.Stub(){
        public void onNavigationEvent(int e, Bundle b){}
        public void extraCallback(String s, Bundle b){}
        public Bundle extraCallbackWithResult(String s, Bundle b){return null;}
        public void onMessageChannelReady(Bundle b){}
        public void onPostMessage(String s, Bundle b){}
        public void onRelationshipValidationResult(int r, Uri u, boolean b, Bundle e){}
        public void onActivityResized(int h, int w, Bundle b){}
        public void onWarmupCompleted(Bundle b){}
        public void onActivityLayout(int l,int t,int r,int bottom,int s,Bundle b){}
        public void onMinimized(Bundle b){}
        public void onUnminimized(Bundle b){}
    };
    private final ServiceConnection connection = new ServiceConnection(){
        public void onServiceConnected(ComponentName name, IBinder binder){
            if(!pending)return;
            ICustomTabsService client=ICustomTabsService.Stub.asInterface(binder);
            final String requested=destination;
            new Thread(() -> {
                try{
                    client.warmup(0);
                    if(client.newSession(callback)){
                        ui.post(() -> {if(destination==requested)launch(name.getPackageName(),callback.asBinder());});
                        return;
                    }
                }catch(android.os.RemoteException|RuntimeException ignored){}
                ui.post(() -> {if(destination==requested)fallback.run();});
            },"Leaf browser").start();
        }
        public void onServiceDisconnected(ComponentName name){fallback.run();}
        public void onNullBinding(ComponentName name){fallback.run();}
        public void onBindingDied(ComponentName name){fallback.run();}
    };
    private void release(){
        pending=false;
        ui.removeCallbacks(fallback);
        if(bound){unbindService(connection);bound=false;}
    }
    private void launch(String browser, IBinder session){
        if(!pending || isFinishing() || isDestroyed())return;
        Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(destination));
        intent.addCategory(Intent.CATEGORY_BROWSABLE);
        Bundle options=new Bundle();
        options.putBinder(EXTRA+"SESSION",session);
        options.putInt(EXTRA+"TOOLBAR_COLOR",0xff103a33);
        options.putBoolean(EXTRA+"ENABLE_URLBAR_HIDING",true);
        if(session!=null){
            intent.setPackage(browser);
            options.putBoolean(EXTRA+"LAUNCH_AS_TRUSTED_WEB_ACTIVITY",true);
            Bundle display=new Bundle();
            String mode="androidx.browser.trusted.displaymode.";
            display.putInt(mode+"KEY_ID",1);
            display.putBoolean(mode+"KEY_STICKY",true);
            display.putInt(mode+"KEY_CUTOUT_MODE",1);
            options.putBundle("androidx.browser.trusted.extra.DISPLAY_MODE",display);
        }
        intent.putExtras(options);
        ui.removeCallbacks(fallback);
        try{
            startActivity(intent);
            pending=false;
            launched=true;
        }catch(ActivityNotFoundException|SecurityException unavailable){
            if(session!=null){fallback.run();return;}
            release();
            if(!fromSyllabus)showSyllabus();
            Toast.makeText(this,"Install a browser to open your library.",Toast.LENGTH_LONG).show();
        }
    }
    private void openLibrary(String target){
        if(pending || !(target.equals(LIBRARY) || target.equals(LIBRARY+"?action=add") ||
                target.equals(LIBRARY+"?action=focus") || target.equals(LIBRARY+"?action=resume") ||
                target.startsWith(LIBRARY+"?topic=") && target.substring(LIBRARY.length()+7).matches("[0-3]-[0-9]{1,2}-[0-9]{1,2}")))return;
        release();
        destination=target;
        pending=true;
        // Respect the user's default provider. Do not redirect an unverified
        // browser or a chooser to a different profile with a different login.
        ComponentName provider=new Intent(Intent.ACTION_VIEW,Uri.parse("https://www.example.com/")).resolveActivity(getPackageManager());
        if(provider!=null && !"android".equals(provider.getPackageName())){
            Intent service=new Intent(SERVICE).setPackage(provider.getPackageName());
            try{bound=bindService(service,connection,BIND_AUTO_CREATE|BIND_WAIVE_PRIORITY);}
            catch(SecurityException ignored){bound=false;}
        }
        if(bound)ui.postDelayed(fallback,1500);
        else fallback.run();
    }
    @Override protected void onStop(){
        if(pending){release();if(!fromSyllabus)finish();}
        super.onStop();
    }
    @Override protected void onRestart(){
        super.onRestart();
        if(launched){
            launched=false;
            release();
            if(!fromSyllabus)finish();
        }
    }
    @Override protected void onSaveInstanceState(Bundle state){
        state.putBoolean("returning",launched&&!fromSyllabus);
        super.onSaveInstanceState(state);
    }
    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        if(saved!=null&&saved.getBoolean("returning")){finish();return;}
        root = new FrameLayout(this);
        if (Build.VERSION.SDK_INT >= 35) {
            root.setOnApplyWindowInsetsListener((v,i) -> {
                Insets bar = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(bar.left,bar.top,bar.right,bar.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(root);
        String action=getIntent().getAction();
        String prefix=getPackageName()+".";
        if((prefix+"SYLLABUS").equals(action)){showSyllabus();return;}
        android.widget.ImageView leaf=new android.widget.ImageView(this);
        leaf.setImageDrawable(getApplicationInfo().loadIcon(getPackageManager()));
        leaf.setContentDescription("Opening LessonLeaf");
        int size=Math.round(76*getResources().getDisplayMetrics().density);
        root.addView(leaf,new FrameLayout.LayoutParams(size,size,android.view.Gravity.CENTER));
        String suffix=(prefix+"ADD").equals(action)?"?action=add":
            (prefix+"RESUME").equals(action)?"?action=resume":
            (prefix+"FOCUS").equals(action)?"?action=focus":"";
        openLibrary(LIBRARY+suffix);
    }
    private void showSyllabus(){
        fromSyllabus=true;
        root.removeAllViews();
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
    }
    @Override public void onDestroy(){
        release();
        if(syllabus!=null)syllabus.destroy();
        super.onDestroy();
    }
}
