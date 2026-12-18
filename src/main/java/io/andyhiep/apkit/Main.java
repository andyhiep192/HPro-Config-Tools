package io.andyhiep.apkit;
import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.webkit.*;
import android.widget.Toast;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
public class Main extends Activity {
 private byte[] pending;
 private ValueCallback<android.net.Uri[]> choose;
 void note(String msg){runOnUiThread(()->Toast.makeText(this,msg,Toast.LENGTH_LONG).show());}
 public void onCreate(Bundle b){
  super.onCreate(b);
  WebView web=new WebView(this);
  setContentView(web);
  web.setWebChromeClient(new WebChromeClient(){
   public boolean onShowFileChooser(WebView w,ValueCallback<android.net.Uri[]> cb,FileChooserParams opts){
    if(choose!=null)choose.onReceiveValue(null);choose=cb;
    startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json"),8);return true;
   }
  });
  getWindow().addFlags(8192);
  web.getSettings().setJavaScriptEnabled(true);
  web.getSettings().setAllowFileAccess(false);
  web.getSettings().setAllowContentAccess(false);
  web.setWebViewClient(new WebViewClient(){
   public WebResourceResponse shouldInterceptRequest(WebView w, WebResourceRequest r){
    String url=r.getUrl().toString();
    if(url.startsWith("file:///android_asset/") || url.startsWith("https://api.github.com/repos/")) return null;
    return new WebResourceResponse("text/plain","UTF-8",new java.io.ByteArrayInputStream(new byte[0]));
   }
   public boolean shouldOverrideUrlLoading(WebView w,WebResourceRequest r){return true;}
  });
  web.addJavascriptInterface(new Object(){
   @JavascriptInterface public void release(String url){if(url.matches("https://github[.]com/[A-Za-z0-9_-]+/[A-Za-z0-9_.-]+/releases/tag/[a-zA-Z0-9_.%-]+"))runOnUiThread(()->{try{startActivity(new Intent(Intent.ACTION_VIEW,android.net.Uri.parse(url)));}catch(Exception e){note("Không mở được trình duyệt.");}});}
   @JavascriptInterface public String load(){return getSharedPreferences("kit",0).getString("db","{}");}
   @JavascriptInterface public boolean store(String s){return getSharedPreferences("kit",0).edit().putString("db",s).commit();}
   @JavascriptInterface public void request(int id,String query){new Thread(()->{String result=Bridge.call(query);runOnUiThread(()->web.evaluateJavascript("receive("+id+","+org.json.JSONObject.quote(result)+")",null));}).start();}
   @JavascriptInterface public void save(String name,String data){
    runOnUiThread(()->{
     boolean binary=name.endsWith(".xlsx")||name.endsWith(".pdf");
     pending=binary?android.util.Base64.decode(data,0):data.getBytes(StandardCharsets.UTF_8);
     String type=name.endsWith(".xlsx")?"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":name.endsWith(".pdf")?"application/pdf":name.endsWith(".txt")?"text/plain":"application/json";
     startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE,name),7);
    });
   }
  },"Android");
  web.loadUrl("file:///android_asset/APKit.html");
 }
 protected void onActivityResult(int request,int result,Intent intent){
  super.onActivityResult(request,result,intent);
  if(request==8&&choose!=null){choose.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(result,intent));choose=null;return;}
  if(request!=7)return;
  byte[] data=pending; pending=null;
  if(result!=RESULT_OK)return;
  try(OutputStream out=getContentResolver().openOutputStream(intent.getData(),"wt")){
   out.write(data);
  }catch(Exception e){Toast.makeText(this,"Không lưu được. Hãy xuất lại.",Toast.LENGTH_LONG).show();}
 }
}
