package com.baianogames.battleroyale;
import android.app.Activity;
import android.os.Bundle;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.webkit.WebSettings;
import android.view.View;
public class MainActivity extends Activity {
 @Override public void onCreate(Bundle b) { super.onCreate(b);
  getWindow().getDecorView().setSystemUiVisibility(5894|1024|512);
  WebView w=new WebView(this); WebSettings s=w.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false);
  w.setWebChromeClient(new WebChromeClient()); w.setBackgroundColor(0xff101820); setContentView(w); w.loadUrl("file:///android_asset/index.html");
 }
}
