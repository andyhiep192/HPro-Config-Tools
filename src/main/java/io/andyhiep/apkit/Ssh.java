package io.andyhiep.apkit;
import com.jcraft.jsch.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;
import java.security.MessageDigest;
import org.json.*;
class Ssh implements HostKeyRepository{
 String expected,seen="";
 public int check(String host,byte[] key){
  try{StringBuilder sb=new StringBuilder();for(byte x:MessageDigest.getInstance("SHA-256").digest(key))sb.append(String.format("%02X",x&255));seen=sb.toString();}catch(Exception e){return CHANGED;}
  return seen.equals(expected)?OK:CHANGED;
 }
 public void add(HostKey k,UserInfo u){}
 public void remove(String h,String t){}
 public void remove(String h,String t,byte[] k){}
 public String getKnownHostsRepositoryID(){return "HPro";}
 public HostKey[] getHostKey(){return new HostKey[0];}
 public HostKey[] getHostKey(String h,String t){return getHostKey();}
 InputStream in;OutputStream out;
 static final Pattern prompt=Pattern.compile("(?m)^[^\\r\\n]{1,180}# *\\z");
 static final Pattern fail=Pattern.compile("(?im)^(?: *%| *\\^| *(?:error|invalid|unknown command|incomplete|ambiguous|failed|permission denied|parse error|syntax error|command not found)\\b)");
 String run(String cmd)throws Exception{
  if(!cmd.isEmpty()){out.write((cmd+"\n").getBytes(StandardCharsets.UTF_8));out.flush();}
  long end=System.nanoTime()+14000000000L;
  byte[] buf=new byte[8192];StringBuilder t=new StringBuilder();
  while(t.length()<2000000&&System.nanoTime()<end){
   if(in.available()==0){Thread.sleep(25);continue;}
   int n=in.read(buf);if(n<0)break;t.append(new String(buf,0,n,StandardCharsets.UTF_8));
   String text=t.toString().trim();
   if(text.endsWith("--More--")){out.write(32);out.flush();continue;}
   if(prompt.matcher(text).find()){
    if(!cmd.isEmpty()&&fail.matcher(t).find())throw new IOException();
    return t.toString();
   }
  }throw new IOException();
 }
 static String call(JSONObject q)throws Exception{return new Ssh().exec(q);}
 String exec(JSONObject q)throws Exception{
  boolean probe=q.getString("op").equals("sshPin");
  JSONObject b=probe?new JSONObject():q.getJSONObject("body");
  String ip=q.getString("ip"),op=b.optString("action");
  expected=probe?"":q.getString("pin");
  JSch j=new JSch();j.setHostKeyRepository(this);
  Session s=j.getSession(probe?"check":b.getString("user"),ip,22);
  s.setConfig("StrictHostKeyChecking","yes");s.setConfig("PreferredAuthentications","password");
  s.setConfig("MaxAuthTries","1");
  if(!probe)s.setPassword(b.getString("passwd"));
  try{
   try{s.connect(8000);}catch(JSchException e){if(!probe||seen.isEmpty())throw e;}
   if(probe)return new JSONObject().put("pin",seen).toString();
   ChannelShell ch=(ChannelShell)s.openChannel("shell");ch.setPtyType("vt100",160,1000,0,0);
   in=ch.getInputStream();out=ch.getOutputStream();ch.connect(6000);run("");
   JSONObject result=new JSONObject();
   if(op.equals("write")){
    if(!run("show version").contains("6.5.4."))throw new IOException();
    String cfg=run("show running-config").replace("\"","").toLowerCase(java.util.Locale.ROOT);
    JSONArray lines=b.getJSONArray("lines");
    if(lines.length()==0||lines.length()>100)throw new IOException();
    for(int i=0;i<lines.length();i++){
     String l=lines.getString(i);
     if(!l.matches("(?:wlan ssid-profile [A-Za-z0-9][A-Za-z0-9._-]{0,31}|type (?:guest|employee)|essid [A-Za-z0-9][A-Za-z0-9._-]{0,31}|vlan [0-9]{1,4}|wpa-passphrase [a-zA-Z0-9@._!+-]{8,63}|opmode (?:opensystem|wpa2-psk-aes)|rf-band (?:2[.]4|5[.]0|all)|enable|exit)")||l.startsWith("wlan ssid-profile ")&&cfg.contains(l.toLowerCase(java.util.Locale.ROOT)))throw new IOException();
    }
    run("configure terminal");for(int i=0;i<lines.length();i++)run(lines.getString(i));
    run("end");run("commit apply");result.put(op,run("show running-config"));
   }else if(op.matches("version|aps|running-config|summary|clients|network|port status|wired-port-settings|stats"))result.put(op,run("show "+(op.equals("stats")?"stats ap "+ip:op)));
   return result.toString();
  }finally{s.disconnect();}
 }
}
