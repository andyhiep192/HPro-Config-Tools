from playwright.sync_api import sync_playwright
from pathlib import Path
import os,json
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROME'),args=['--no-sandbox'])
 for width in [390,1366]:
  t=b.new_page(viewport=dict(width=width,height=860))
  t.set_default_timeout(4000)
  errors=[]
  t.on('pageerror',lambda e:errors.append(str(e)))
  t.on('dialog',lambda d:d.accept())
  t.goto(os.getenv('KIT_URL') or Path('src/main/assets/APKit.html').resolve().as_uri())
  t.wait_for_function('ready')
  t.fill('#ip','192.168.50.10')
  t.fill('.name','Cà phê')
  t.fill('.key','testsecret123')
  t.fill('.vlan','20')
  t.click('article summary')
  t.check('.isolate')
  t.fill('.limit','42')
  t.click('.qr')
  assert t.is_visible('#qrbox svg')
  t.click('#qrview button')
  t.click('#actions button:nth-child(2)')
  obj=json.loads(t.input_value('#preview textarea'))['ssid-profile']
  assert obj['deny-inter-user-bridging']=='enable' and obj['max-clients-threshold']==42
  t.click('#closeBtn')
  t.fill('#site','Cửa hàng thử')
  t.click('#keep')
  t.wait_for_function('db.sites.length===1')
  assert t.locator('#router').count()==0 and t.is_visible('#updates')
  t.fill('#vault','examplepassword')
  t.evaluate("snapshot('abc123 private')")
  assert t.evaluate("unlock()")=='abc123 private'
  t.fill('#vault','wrongpassword')
  assert t.evaluate("unlock().then(()=>false,()=>true)")
  t.select_option('#preset','Cà phê')
  t.click('#usePreset')
  assert t.is_checked('.guest')
  for key in ['excel','pdf','transfer','downloadVault']:
   with t.expect_download() as d:t.click('#'+key)
   data=d.value.path().read_bytes()
   assert b'testsecret123' not in data and b'abc123 private' not in data
   if key=='excel':assert data.startswith(b'PK')
   if key=='pdf':assert data.startswith(b'%PDF')
   if key=='transfer':assert json.loads(data)['site']=='Cửa hàng thử'
  t.reload();t.wait_for_function('ready')
  t.click('#restore')
  assert t.input_value('.name')=='Cà phê' and not t.input_value('.key')
  assert not errors,errors
  assert t.evaluate('document.documentElement.scrollWidth<=innerWidth')
  print('suite OK',width)
  t.route("https://api.github.com/repos/test/HPro/releases*",lambda r:r.fulfill(json=[dict(tag_name="v1.2",assets=[dict(name='HPro-Config-Tools-1.4.exe')])],headers={'Access-Control-Allow-Origin':'*'}))
  t.click('#updates summary')
  t.fill('#repo','test/HPro')
  t.click('#checkUpdate')
  t.wait_for_selector('#release')
  assert 'Có bản mới' in t.inner_text('#updateMsg')
  t.click('#forgetRepo')
  print('Update source OK')
  photos=set()
  for m in t.locator('#model option').evaluate_all('(a)=>a.map(x=>x.value)'):
   t.select_option('#model',m)
   t.wait_for_function("m=>{let i=document.querySelector('#deviceImage');return i.dataset.model===m&&i.complete&&i.naturalWidth>0}",arg=m)
   photos.add(t.get_attribute('#deviceImage','src'))
  assert len(photos)==14
  print('14 model photos OK')
