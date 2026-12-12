package com.baianogames.battleroyale;

import android.app.Activity;
import android.os.Bundle;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.webkit.WebSettings;
import android.webkit.JavascriptInterface;
import org.json.JSONArray;
import org.json.JSONObject;
import java.net.*;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

public class MainActivity extends Activity {
 private WebView web;
 private volatile boolean running=false, host=false;
 private DatagramSocket socket;
 private Thread netThread;
 private final String playerId=UUID.randomUUID().toString().substring(0,8);
 private final Map<String,JSONObject> players=new ConcurrentHashMap<>();
 private volatile String hostIp="";
 private volatile double px=0,pz=0,rot=0;
 private volatile String playerName="Jogador";
 private static final int PORT=47777;

 @Override public void onCreate(Bundle b) { super.onCreate(b);
  getWindow().getDecorView().setSystemUiVisibility(5894|1024|512);
  web=new WebView(this); WebSettings s=web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false); s.setAllowFileAccess(true); s.setAllowContentAccess(true); s.setAllowFileAccessFromFileURLs(true); s.setAllowUniversalAccessFromFileURLs(true); s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW); web.setLayerType(android.view.View.LAYER_TYPE_HARDWARE,null);
  web.addJavascriptInterface(new NetBridge(),"LocalNet");
  web.setWebChromeClient(new WebChromeClient()); web.setBackgroundColor(0xff101820); setContentView(web); web.loadUrl("file:///android_asset/index.html");
 }
 public class NetBridge {
  @JavascriptInterface public String getId(){return playerId;}
  @JavascriptInterface public String startHost(String name){
   stopNet(); playerName=safe(name); host=true;hostIp="";running=true;
   try{socket=new DatagramSocket(PORT);socket.setBroadcast(true);}catch(Exception e){return "ERRO:"+e.getMessage();}
   startLoop();return "OK:"+getLocalIp()+":"+PORT;
  }
  @JavascriptInterface public String joinHost(String ip,String name){
   stopNet(); playerName=safe(name);host=false;hostIp=ip.trim();running=true;
   try{socket=new DatagramSocket();socket.setSoTimeout(500);}catch(Exception e){return "ERRO:"+e.getMessage();}
   startLoop();return "OK:"+hostIp+":"+PORT;
  }
  @JavascriptInterface public void setState(double x,double z,double r){px=x;pz=z;rot=r;}
  @JavascriptInterface public String getPlayers(){
   JSONArray a=new JSONArray();for(JSONObject p:players.values())a.put(p);return a.toString();
  }
  @JavascriptInterface public void leave(){stopNet();}
 }
 private String safe(String s){return s==null||s.trim().isEmpty()?"Jogador":s.replaceAll("[^A-Za-z0-9À-ÿ _-]","").substring(0,Math.min(16,s.replaceAll("[^A-Za-z0-9À-ÿ _-]","").length()));}
 private String getLocalIp(){try{for(Enumeration<NetworkInterface> en=NetworkInterface.getNetworkInterfaces();en.hasMoreElements();){NetworkInterface n=en.nextElement();for(Enumeration<InetAddress> a=n.getInetAddresses();a.hasMoreElements();){InetAddress v=a.nextElement();if(!v.isLoopbackAddress()&&v instanceof Inet4Address)return v.getHostAddress();}}}catch(Exception ignored){}return "IP indisponível";}
 private void startLoop(){netThread=new Thread(()->{
  byte[] buf=new byte[4096];
  while(running){try{
   JSONObject mine=new JSONObject();mine.put("id",playerId);mine.put("name",playerName);mine.put("x",px);mine.put("z",pz);mine.put("rot",rot);
   if(host){players.put(playerId,mine);}
   else {byte[] out=mine.toString().getBytes("UTF-8");socket.send(new DatagramPacket(out,out.length,InetAddress.getByName(hostIp),PORT));}
   if(host){
    socket.setSoTimeout(80);
    try{DatagramPacket p=new DatagramPacket(buf,buf.length);socket.receive(p);JSONObject data=new JSONObject(new String(p.getData(),p.getOffset(),p.getLength(),"UTF-8"));String id=data.optString("id");if(!id.equals(playerId))players.put(id,data);
     JSONArray all=new JSONArray();for(JSONObject v:players.values())all.put(v);JSONObject packet=new JSONObject();packet.put("players",all);byte[] reply=packet.toString().getBytes("UTF-8");socket.send(new DatagramPacket(reply,reply.length,p.getAddress(),p.getPort()));
    }catch(SocketTimeoutException ignored){}
   }else{
    socket.setSoTimeout(160);
    try{DatagramPacket p=new DatagramPacket(buf,buf.length);socket.receive(p);JSONObject data=new JSONObject(new String(p.getData(),p.getOffset(),p.getLength(),"UTF-8"));JSONArray arr=data.optJSONArray("players");if(arr!=null){players.clear();for(int i=0;i<arr.length();i++){JSONObject v=arr.getJSONObject(i);players.put(v.optString("id"),v);}}}catch(SocketTimeoutException ignored){}
   }
   if(host){JSONArray all=new JSONArray();for(JSONObject v:players.values())all.put(v);JSONObject packet=new JSONObject();packet.put("players",all);byte[] out=packet.toString().getBytes("UTF-8");
    // Reply to most recently received peer, if any, is handled on next received packet.
   }
   Thread.sleep(45);
  }catch(Exception e){try{Thread.sleep(100);}catch(Exception ignored){}}}
 });netThread.start();}
 private void stopNet(){running=false;if(socket!=null){socket.close();socket=null;}if(netThread!=null){netThread.interrupt();netThread=null;}players.clear();}
 @Override protected void onDestroy(){stopNet();if(web!=null)web.destroy();super.onDestroy();}
}