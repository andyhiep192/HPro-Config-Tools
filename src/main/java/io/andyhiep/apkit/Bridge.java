package io.andyhiep.apkit;
import java.io.*;
import java.net.*;
import java.security.*;
import java.security.cert.*;
import javax.net.ssl.*;
import org.json.JSONObject;
class Bridge {
 static String fingerprint(X509Certificate cert)throws Exception{
  byte[] digest=MessageDigest.getInstance("SHA-256").digest(cert.getEncoded());
  StringBuilder s=new StringBuilder();
  for(byte x:digest)s.append(String.format("%02X",x&255));
  return s.toString();
 }
 static String call(String query){
  HttpsURLConnection c=null;
  try{
   JSONObject q=new JSONObject(query);
   if(q.optString("op").equals("interfaces")){
    org.json.JSONArray ips=new org.json.JSONArray();
    for(NetworkInterface ni:java.util.Collections.list(NetworkInterface.getNetworkInterfaces()))
     for(InetAddress a:java.util.Collections.list(ni.getInetAddresses()))
      if(a instanceof Inet4Address&&a.isSiteLocalAddress())ips.put(a.getHostAddress());
    return new JSONObject().put("ips",ips).toString();
   }
   String ip=q.getString("ip"),op=q.getString("op"),pin=q.optString("pin");
   if(!ip.matches("[0-9]{1,3}(\\.[0-9]{1,3}){3}"))throw new IOException();
   InetAddress addr=InetAddress.getByName(ip);
   if(!addr.isSiteLocalAddress()||!ip.equals(addr.getHostAddress()))throw new IOException();
   if(op.equals("sshPin")||op.equals("ssh"))return Ssh.call(q);
   SSLContext ctx=SSLContext.getInstance("TLS");
   ctx.init(null,new TrustManager[]{new X509TrustManager(){
    public X509Certificate[] getAcceptedIssuers(){return new X509Certificate[0];}
    public void checkClientTrusted(X509Certificate[] chain,String type)throws CertificateException{throw new CertificateException();}
    public void checkServerTrusted(X509Certificate[] chain,String type)throws CertificateException{
     if(op.equals("pin")||op.equals("discover"))return;
     try{if(pin.equals(fingerprint(chain[0])))return;}catch(Exception e){}
     throw new CertificateException();
    }
   }},null);
   if(op.equals("discover")){
    boolean local=false;
    for(NetworkInterface ni:java.util.Collections.list(NetworkInterface.getNetworkInterfaces())){
     for(InterfaceAddress ia:ni.getInterfaceAddresses()){
      byte[] a=ia.getAddress().getAddress(),b=addr.getAddress();
      if(a.length!=4||ia.getNetworkPrefixLength()<0)continue;
      int bits=Math.max(24,ia.getNetworkPrefixLength());
      if(((java.nio.ByteBuffer.wrap(a).getInt()^java.nio.ByteBuffer.wrap(b).getInt())>>>(32-bits))==0)local=true;
     }
    }
    if(!local)throw new IOException();
    try(SSLSocket s=(SSLSocket)ctx.getSocketFactory().createSocket()){
     s.connect(new InetSocketAddress(addr,4343),850);s.setSoTimeout(1100);s.startHandshake();
     X509Certificate cert=(X509Certificate)s.getSession().getPeerCertificates()[0];
     String identity=cert.getSubjectX500Principal()+" "+cert.getIssuerX500Principal()+" "+cert.getSubjectAlternativeNames();
     if(!identity.toLowerCase(java.util.Locale.ROOT).contains("aruba"))throw new IOException();
     return "{\"aruba\":true}";
    }
   }
   if(op.equals("pin")){
    try(SSLSocket s=(SSLSocket)ctx.getSocketFactory().createSocket()){
     s.connect(new InetSocketAddress(addr,4343),5000);s.setSoTimeout(6000);s.startHandshake();
     return new JSONObject().put("pin",fingerprint((X509Certificate)s.getSession().getPeerCertificates()[0])).toString();
    }
   }
   String sid=URLEncoder.encode(q.optString("sid"),"UTF-8"),path=op;
   boolean get=false;
   switch(op){
    case "login":case "logout":break;
    case "ssid":case "mgmt-user":case "radio-profile-11a":case "radio-profile-11g":path+="?sid="+sid;break;
    case "clients":case "network":case "summary":case "port%20status":case "wired-port-settings":case "stats":case "aps":case "version":case "running-config":path="show-cmd?iap_ip_addr="+ip+"&cmd=show%20"+(op.equals("stats")?"stats%20ap%20"+ip:op)+"&sid="+sid;get=true;break;
    default:throw new IOException();
   }
   c=(HttpsURLConnection)new URL("https://"+ip+":4343/rest/"+path).openConnection(Proxy.NO_PROXY);
   c.setSSLSocketFactory(ctx.getSocketFactory());
   c.setHostnameVerifier((h,s)->{try{return pin.equals(fingerprint((X509Certificate)s.getPeerCertificates()[0]));}catch(Exception e){return false;}});
   c.setInstanceFollowRedirects(false);c.setConnectTimeout(6000);c.setReadTimeout(18000);
   c.setUseCaches(false);c.setRequestProperty("Connection","close");
   if(!get){
    c.setDoOutput(true);c.setRequestMethod("POST");c.setRequestProperty("Content-Type","application/json");
    byte[] payload=q.getJSONObject("body").toString().getBytes("UTF-8");
    c.setFixedLengthStreamingMode(payload.length);
    try(OutputStream out=c.getOutputStream()){out.write(payload);}
   }
   try(InputStream in=c.getInputStream()){
    ByteArrayOutputStream out=new ByteArrayOutputStream();byte[] buf=new byte[8192];int len;
    while((len=in.read(buf))!=-1){if(out.size()+len>2097152)throw new IOException();out.write(buf,0,len);}
    return new JSONObject(out.toString("UTF-8")).toString();
   }
  }catch(Exception e){return "{\"failed\":true}";}finally{if(c!=null)c.disconnect();}
 }
}
