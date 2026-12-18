from playwright.sync_api import sync_playwright
from pathlib import Path
import json
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=__import__('os').getenv('CHROME'),args=['--no-sandbox'])
 for width in [390,1366]:
  t=b.new_page(viewport=dict(width=width,height=900))
  t.set_default_timeout(6000);t.on('pageerror',lambda e:print(e))
  t.goto(Path('src/main/assets/APKit.html').resolve().as_uri())
  assert t.evaluate('document.documentElement.scrollWidth<=innerWidth')
  t.fill('.key','testkey88')
  t.check('.fast')
  t.click('#actions button:nth-child(2)')
  assert 'testkey88' not in t.input_value('#preview textarea')
  t.check('#reveal')
  assert json.loads(t.input_value('#preview textarea'))['ssid-profile']['mdid']['value']==50
  assert 'testkey88' in t.input_value('#preview textarea')
  t.click('#closeBtn')
  with t.expect_download() as d:t.click('#save')
  assert 'testkey88' not in d.value.path().read_text()
  for i in range(9):t.click('#add')
  assert t.is_disabled('#add')
  print(width,'OK')
 t.reload()
 t.evaluate("""()=>{
 window.ops=[];window.ver='8.10.0.1';window.fail=false;
 window.Android={request(id,raw){
 let q=JSON.parse(raw);ops.push(q);
 const data={pin:{pin:'B'.repeat(64)},login:{Status:'Success',sid:'abc'},version:{'Command output':'Version '+ver,Status:'Success'},aps:{'Command output':'AP-515 192.168.50.2',Status:'Success'},'running-config':{'Command output':'wlan ssid-profile Old',Status:'Success'},discover:{aruba:q.ip==='192.168.50.1'}};
 receive(id,JSON.stringify(data[q.op]||{'Status-code':fail&&q.op==='ssid'?6:0}))
 }}
 }""")
 t.on('dialog',lambda d:d.accept())
 t.click('#quickScan')
 t.fill('#net','192.168.50.0/24')
 t.click('#discover')
 t.click('#found button')
 assert t.input_value('#ip')=='192.168.50.1'
 t.fill('#pwd','fake-password')
 t.fill('#vault','example-vault-123')
 t.click('#cert');t.check('#trust');t.click('#read')
 assert 'AP-515' in t.text_content('#raw')
 t.fill('.key','testkey88')
 t.check('.rf:first-child input[type=checkbox]')
 def apply():
  t.click('#apply');t.check('#ack');t.click('#send')
  t.wait_for_function('!busy')
 apply()
 assert t.evaluate("ops.slice(-4).map(x=>x.op)")==['ssid','radio-profile-11g','running-config','logout'],t.inner_text('#report')
 t.evaluate("ver='8.9.0.0';ops=[]")
 apply()
 assert t.evaluate("ops.map(x=>x.op)")==['login','version','logout']
 t.evaluate("ver='8.10.0.1';ops=[];fail=true")
 apply()
 assert t.evaluate("ops.slice(-2).map(x=>x.op)")==['ssid','logout']
 assert 'mã 6' in t.inner_text('#report')
 t.select_option('#model','205');assert t.is_enabled('#apply')
 t.select_option('#model','615');t.check('.six');assert t.input_value('.mode')=='wpa3-sae-aes'
 t.click('#apply');assert not t.is_visible('#review')
 print('Mock REST tests OK')
 t.select_option('#model','315')
 t.select_option('#os','6')
 assert t.is_enabled('#read') and t.is_enabled('#apply')
 t.fill('.vlan','23')
 t.click('#actions button:nth-child(2)')
 assert 'vlan 23' in t.input_value('#commands') and 'testkey88' not in t.input_value('#commands')
 t.check('#plain');assert 'testkey88' in t.input_value('#commands')
 t.click('#exitCli')
 t.select_option('#model','205')
 assert t.input_value('#fw')=='6.5.4'
 t.select_option('#model','515')
 assert t.input_value('#os')=='8' and t.is_enabled('#apply')
 print('OS6 and switching OK')
 t.select_option('#model','205')
 t.uncheck('.rf:first-child input[type=checkbox]')
 t.evaluate("""()=>{
 window.version6='6.5.4.22';window.calls=[];
 Android.request=(id,raw)=>{
 const q=JSON.parse(raw);calls.push(q);let act=q.body?.action;
 receive(id,JSON.stringify(q.op==='sshPin'?{pin:'D'.repeat(64)}:{[act]:act==='version'?version6:act==='write'?'wlan ssid-profile ARUBA':'version 6.5.4.22'}))
 }
 }""")
 t.click('#cert');t.check('#trust')
 t.fill('#vault','backup-example1')
 apply()
 assert t.evaluate("calls.at(-1).body.action")=='write',t.inner_text('#report')
 assert 'Đã đọc lại' in t.inner_text('#report')
 t.evaluate("version6='8.10.0.1';calls=[]")
 apply()
 assert t.evaluate("calls.length")==1
 print('SSH UI and firmware mismatch OK')
