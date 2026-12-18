'use strict';
const v=id=>$('#'+id).value,put=(id,t)=>$('#'+id).textContent=t,now=()=>new Date().toLocaleString('vi-VN'),all=s=>[...document.querySelectorAll(s)];
for(const [id,title] of Object.entries({connect:'Kết nối',dash:'Tổng quan',editor:'Cấu hình',wireless:'Wi-Fi',radio:'Smart RF',clients:'Client',diag:'Chẩn đoán',sites:'Công trình',backups:'Backup',updates:'Cập nhật',logs:'Nhật ký'})){
 let a=document.createElement('a');a.textContent=title;a.href='#'+id;a.onclick=e=>{e.preventDefault();all('nav a').forEach(x=>x.classList.remove('active'));a.classList.add('active');$('#'+id).scrollIntoView()};$('nav').append(a)
}
$('#connect').after($('#dash'));document.body.append($('#report'));
$('#theme').onclick=()=>document.body.classList.toggle('light');
let db={sites:[],history:[],logs:[]},ready=false,chain=Promise.resolve();
function persist(){
 if(!ready)throw Error('Chưa mở được kho dữ liệu.');
 const data=JSON.stringify(db);
 if(new Blob([data]).size>14000000)throw Error('Kho đã đầy. Xuất và dọn bản sao cũ.');
 chain=chain.catch(()=>{}).then(async()=>{
 if(window.Android?.store){if(!Android.store(data))throw Error('Không lưu được dữ liệu.')}
 else if(token)await rpc({op:'store',body:JSON.parse(data)});
 else localStorage.setItem('apkit',data)
 });return chain
}
function populate(){
 $('#saved').replaceChildren(...db.sites.map((x,i)=>new Option(x.site,i)));
 $('#versions').replaceChildren(...db.history.map((x,i)=>new Option(x.time+' · '+x.ip,i)));
 put('journal',db.logs.join('\n'))
}
function record(t){
 if(!ready)return;
 db.logs.unshift(now()+' · '+v('ip')+' · '+t);db.logs.length=Math.min(150,db.logs.length);
 put('journal',db.logs.join('\n'));
 try{persist().catch(()=>put('report','Lỗi lưu dữ liệu cục bộ.'))}catch(e){put('report',e.message)}
}
(async()=>{
 try{let data=window.Android?.load?JSON.parse(Android.load()):token?await rpc({op:'load'}):JSON.parse(localStorage.getItem('apkit')||'{}');
 for(let k of Object.keys(db))if(Array.isArray(data[k]))db[k]=data[k];db.releaseRepo=data.releaseRepo??"andyhiep192/HPro-Config-Tools";db.autocheck=data.autocheck===true;populate();ready=true;setupUpdates()
 }catch{put('report','Không mở được dữ liệu. Đã khóa ghi cấu hình.')}
})();
function action(id,fn){$('#'+id).onclick=async()=>{if(busy)return;try{await fn()}catch(e){put('report',e.message||'Không thể xử lý.') }}}
function wifiQR(r){
 let val=c=>r.querySelector('.'+c),esc=x=>x.replace(/([\\;,:"])/g,'\\$1'),open=val('open').checked;
 if(!val('name').value||(!open&&val('key').value.length<8))return statusText('Kiểm tra tên và khóa Wi-Fi.');
 let qr=qrcode(0,'M');qrcode.stringToBytes=qrcode.stringToBytesFuncs['UTF-8'];
 qr.addData('WIFI:T:'+(open?'nopass':val('mode').value==='wpa3-sae-aes'?'SAE':'WPA')+';S:'+esc(val('name').value)+';P:'+(open?'':esc(val('key').value))+';H:'+val('hiddenNet').checked+';;');qr.make();
 $('#qrbox').innerHTML=qr.createSvgTag({scalable:true});$('#qrview').showModal();$('#qrview').onclose=()=>$('#qrbox').replaceChildren()
}
const modes={
 'Nhà ở':['20 / 80','Ưu tiên 5 GHz, kiểm tra vùng phủ phòng xa.'],
 'Cà phê':['20 / 40','Cô lập khách, tách máy POS sang VLAN riêng.'],
 'Văn phòng':['20 / 40','Kiểm thử roaming khi gọi thoại.'],
 'Khách sạn':['20 / 40','Khảo sát từng tầng, tách khách và nhân viên.'],
 'Nhà xưởng':['20 / 40','Đo tại kệ hàng, kiểm tra khả năng roaming máy quét.'],
 'Trường học':['20 / 20','Khảo sát tải lúc đổi tiết.'],
 'Gaming':['20 / 40','Ưu tiên 5 GHz, đo jitter khi đông người.'],
 'Camera & IoT':['20 / —','Tách VLAN IoT, kiểm tra tương thích 2.4 GHz.']
};
$('#power').insertAdjacentHTML('beforebegin','<div class=row><select id=preset aria-label="Môi trường"></select><button type=button id=usePreset>Áp dụng mẫu cho SSID đầu</button></div><p id=advice></p><details><summary>Kế hoạch RF · không gửi qua REST</summary><div class=grid><label>Độ rộng 2.4 / 5 MHz<input id=widths></label><label>RSSI tối thiểu dBm<input id=rssi type=number min=-100 max=-30></label><label>Kênh<input id=channels value=Auto></label></div><div id=opts class=row></div></details>');
for(let name of Object.keys(modes))$('#preset').add(new Option(name,name));
for(let name of ['ARM','DFS','Band Steering','Client Match','Airtime Fairness']){let l=document.createElement('label');l.innerHTML='<input type=checkbox> '+name;$('#opts').append(l)}
$('#preset').onchange=()=>{let [width,tip]=modes[v('preset')];put('advice',width+' MHz · '+tip);$('#widths').value=width};$('#preset').onchange();
$('#usePreset').onclick=()=>{
 let name=v('preset'),iot=name==='Camera & IoT',guest=['Cà phê','Khách sạn'].includes(name),r=rows()[0];
 for(let [k,x] of Object.entries({g:true,a:!iot,six:false,fast:['Văn phòng','Khách sạn'].includes(name),guest,isolate:guest}))r.querySelector('.'+k).checked=x;
 r.onchange();all('#opts input').forEach((x,i)=>x.checked=i===0||(!iot&&[2,3].includes(i)));statusText('Đã đặt băng tần, roaming, guest và cô lập cho SSID đầu. Xem lại trước khi ghi.')
};
let apText='',clText='',samples=[],ipCount=t=>new Set(t.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g)||[]).size;
function resetMonitor(){
 apText=clText='';samples=[];$('#auto').checked=false;for(let id of ['nap','ncl','delay','stamp','summary','apRows','clientRows','diagnosis','raw'])put(id,'—');plot()
}
function plot(){
 let c=$('#graph'),ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);
 ctx.strokeStyle='#ff943a';ctx.fillStyle='#ff943a';ctx.lineWidth=3;ctx.beginPath();
 samples.forEach((y,i)=>{let a=12+i*875/29,b=96-y*80/Math.max(...samples,1);ctx.lineTo(a,b);ctx.fillRect(a-4,b-4,8,8)});ctx.stroke()
}
$('#filter').oninput=()=>put('clientRows',clText.split('\n').filter(l=>l.toLowerCase().includes(v('filter').toLowerCase())).join('\n')||'Không có kết quả');
$('#monitor').onclick=()=>task(()=>session(async api=>{
 try{
 let start=performance.now(),aps=await api('aps'),clients=await api('clients'),summary=await api('summary');
 apText=aps;clText=clients;put('delay',Math.round(performance.now()-start));put('summary',summary);put('apRows',aps);$('#filter').oninput();
 let n=new Set((clients.match(/(?:[0-9a-f]{2}[:-]){5}[0-9a-f]{2}/ig)||[]).map(x=>x.toLowerCase())).size;
 put('nap',ipCount(aps)||'—');put('ncl',n||(/\b0 clients/i.test(clients)?0:'—'));put('stamp',now()+' · Ước tính theo IP/MAC duy nhất, tối đa 30 mẫu');
 if(n||/\b0 clients/i.test(clients)){samples.push(n);samples=samples.slice(-30);plot()}
 statusText('Đã đọc tổng quan và danh sách client.')
 }catch(e){$('#auto').checked=false;throw e}
}));
setInterval(()=>{if($('#auto').checked&&!busy&&!document.hidden)$('#monitor').click()},60000);
$('#diagnose').onclick=()=>task(()=>session(async api=>{
 let ms=[],parts=[];
 for(let i=0;i<3;i++){let start=performance.now();try{await api('version');ms.push(Math.round(performance.now()-start))}catch{}}
 parts.push('REST thành công '+ms.length+'/3 · '+ms.join(' / ')+' ms');
 for(let k of ['port%20status','wired-port-settings','network','stats'])try{parts.push(decodeURIComponent(k)+'\n'+await api(k))}catch{parts.push(k+' · không đọc được')}
 put('diagnosis',parts.join('\n\n'));statusText('Đã kiểm tra REST và trạng thái AP.')
}));
const enc=new TextEncoder(),b64=b=>{let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)},un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function key(salt){
 if(v('vault').length<12)throw Error('Khóa sao lưu tối thiểu 12 ký tự.');
 if(!crypto.subtle)throw Error('WebView thiếu Web Crypto. Không ghi AP.');
 let m=await crypto.subtle.importKey('raw',enc.encode(v('vault')),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},m,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
async function snapshot(config){
 let salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),ip=target(),time=now();
 let data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(ip+time)},await key(salt),enc.encode(config));
 let item={ip,time,iv:b64(iv),salt:b64(salt),data:b64(new Uint8Array(data))};
 db.history.unshift(item);try{await persist()}catch(e){db.history.shift();throw e}populate()
}
function current(){let x=db.history[v('versions')];if(!x)throw Error('Chưa chọn bản sao.');return x}
async function unlock(x=current()){
 try{return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(x.iv),additionalData:enc.encode(x.ip+x.time)},await key(un64(x.salt)),un64(x.data)))}
 catch{throw Error('Sai khóa hoặc bản sao đã thay đổi.')}
}
$('#backup').onclick=$('#secure').onclick=()=>task(()=>session(async api=>{await snapshot(await api('running-config'));statusText('Đã lưu bản mã hóa vào Backup.')}));
action('downloadVault',()=>saveFile('Backup-'+current().ip+'.json',JSON.stringify(current())));
action('decode',async()=>{let data=await unlock();put('difference',data);setTimeout(()=>put('difference',''),60000)});
$('#compare').onclick=()=>task(()=>session(async api=>{
 let before=new Set((await unlock()).split('\n')),after=new Set((await api('running-config')).split('\n'));
 let diff=(a,b,m)=>[...a].filter(l=>!b.has(l)).map(l=>m+' '+l);
 put('difference',[...diff(before,after,'−'),...diff(after,before,'+')].join('\n')||'Không có dòng khác biệt.');setTimeout(()=>put('difference',''),60000);statusText('Đã so sánh tập dòng. Nội dung ẩn sau 60 giây.')
}));
$('#versions').insertAdjacentHTML('afterend','<button id=removeBackup>Xóa bản đã chọn</button>');
action('removeBackup',async()=>{let item=current();if(confirm('Xóa bản sao '+item.time+'?')){db.history.splice(+v('versions'),1);await persist();populate()}});
function inputFile(id,fn){$('#'+id).onchange=async e=>{try{let f=e.target.files[0];if(!f||f.size>5000000)throw Error('Tệp không hợp lệ hoặc quá 5 MB.');await fn(JSON.parse(await f.text()))}catch(err){put('report',err.message)}finally{e.target.value=''}}}
inputFile('importVault',async x=>{await unlock(x);db.history.unshift(x);await persist();populate();statusText('Đã kiểm tra và nhập bản mã.')});
$('#logsave').onclick=()=>saveFile('HPro-log.json',JSON.stringify(db.logs,null,2));
const fields=['site','customer','siteNote','ip','model','os','fw','serial','mid','country','preset','widths','rssi','channels'],wifiFields=['name','vlan','mode','g','a','six','open','fast','guest','hiddenNet','isolate','limit','speed','hours','maclist'];
function siteData(){
 let x={format:'APKit1',time:now(),nets:[],rf:[],opts:all('#opts input').map(o=>o.checked)};
 for(let k of fields)x[k]=v(k);
 for(let r of rows()){let n={};for(let k of wifiFields){let el=r.querySelector('.'+k);n[k]=el.type==='checkbox'?el.checked:el.value}x.nets.push(n)}
 for(let r of all('.rf')){let [o,l,h]=r.querySelectorAll('input');x.rf.push([o.checked,l.value,h.value])}
 return x
}
function loadSite(x){
 if(x?.format!=='APKit1'||!Object.hasOwn(models,x.model)||!Array.isArray(x.nets)||!x.nets.length||x.nets.length>10||!Array.isArray(x.rf)||x.rf.length!==3||!x.rf.every(a=>Array.isArray(a)&&a.length===3)||!Array.isArray(x.opts)||!x.nets.every(n=>n&&['wpa2-psk-aes','wpa3-sae-aes'].includes(n.mode)))throw Error('Định dạng công trình không hợp lệ.');
 if(!confirm('Thay biểu mẫu hiện tại và xóa các mật khẩu đang nhập?'))return;
 all('input[type=password]').forEach(o=>o.value='');$('#show').checked=false;$('#list').replaceChildren();
 for(let k of fields){$('#'+k).value=x[k]??'';if(k==='os'){$('#os').value=x.os==='6'?'6':'8';modelChange()}if(k==='preset')$('#preset').onchange()}
 for(let n of x.nets){add();let r=rows().at(-1);for(let k of wifiFields){let el=r.querySelector('.'+k);if(el.type==='checkbox')el.checked=n[k]===true;else el.value=n[k]??''}r.onchange()}
 all('.rf').forEach((r,i)=>{let [o,l,h]=r.querySelectorAll('input');o.checked=x.rf[i][0]===true;l.value=x.rf[i][1];h.value=x.rf[i][2];o.onchange()});
 all('#opts input').forEach((o,i)=>o.checked=x.opts[i]===true);modelChange();$('#ip').oninput();reflectDevice();statusText('Đã nạp công trình. Nhập lại mật khẩu khi cần.')
}
action('keep',async()=>{let x=siteData();if(!x.site.trim())throw Error('Nhập tên công trình.');let i=db.sites.findIndex(y=>y.site===x.site);if(i>=0&&!confirm('Thay bản lưu cùng tên?'))return;
 db.sites[i<0?db.sites.length:i]=x;await persist();populate();$('#saved').value=db.sites.indexOf(x);statusText('Đã lưu công trình tại máy.')});
action('restore',()=>loadSite(db.sites[v('saved')]));
$('#transfer').onclick=()=>saveFile('HPro-site.json',JSON.stringify(siteData(),null,2));inputFile('importSite',loadSite);
function binary(name,bytes){
 if(window.Android){Android.save(name,b64(bytes));return}
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([bytes]));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
function reportData(){
 let x=siteData();
 return [[x.site||'HPro',x.customer,x.time],['IP',x.ip,'AP-'+x.model,x.os==='6'?'6.5.4.x':'8.'+x.fw,'S/N '+x.serial],['Ghi chú',x.siteNote],['SSID','VLAN','Bảo mật','GHz','Roaming','Cô lập','Max client'],...x.nets.map(n=>[n.name,n.vlan||'Default',n.open?'Open':n.mode,[n.g?'2.4':'',n.a?'5':'',n.six?'6':''].filter(Boolean).join('/'),n.fast?'Có':'—',n.isolate?'Có':'—',n.limit||'—']),['AP có IP',$('#nap').textContent,'Client có MAC',$('#ncl').textContent],['Mẫu RF',x.preset,x.widths,'MHz'],...x.rf.map(([on,l,h],i)=>[['2.4','5','6'][i]+' GHz',on?l+'–'+h+' dBm':'Không đổi'])]
}
action('excel',()=>{
 let wb=XLSX.utils.book_new();for(let [name,data] of [['Ke hoach',reportData()],['AP',apText],['Client',clText],['Chan doan',$('#diagnosis').textContent]]){
 let sh=XLSX.utils.aoa_to_sheet(typeof data==='string'?data.split('\n').map(l=>l.split(/\s{2,}/)):data);sh['!cols']=Array(12).fill({wch:24});XLSX.utils.book_append_sheet(wb,sh,name)}
 binary('HPro.xlsx',new Uint8Array(XLSX.write(wb,{type:'array',bookType:'xlsx'})))
});
action('pdf',()=>{
 let doc=new jspdf.jsPDF(),c=document.createElement('canvas');c.width=1240;c.height=1754;let g=c.getContext('2d'),y=0,page=0;
 function start(){g.fillStyle='#fff';g.fillRect(0,0,1240,1754);g.fillStyle='#191d25';g.fillRect(0,0,1240,180);g.fillStyle='#ff9838';g.font='bold 36px sans-serif';g.fillText('HPro   /   BÁO CÁO CÔNG TRÌNH',68,83);g.fillStyle='#eee';g.font='25px sans-serif';g.fillText('Kế hoạch và số liệu đã đọc   •   '+now()+'   /   '+(++page),68,136);y=245}
 function flush(){doc.addImage(c.toDataURL('image/jpeg',.94),'JPEG',0,0,210,297)}
 start();for(let line of [...reportData().map(a=>a.join('    |    ')),'Danh sách AP',...apText.split('\n'),'Kết quả kiểm tra',...$('#diagnosis').textContent.split('\n')]){
  for(let part of line.match(/.{1,74}/gu)||[]){if(y>1650){flush();doc.addPage();start()}g.fillStyle='#252d38';g.font='25px sans-serif';g.fillText(part,68,y,1100);y+=43}
 }flush();binary('HPro.pdf',new Uint8Array(doc.output('arraybuffer')))
});
action('detect',async()=>{
 let {ips}=await rpc({op:'interfaces'});
 $('#adapters').replaceChildren(...ips.map(ip=>new Option(ip,ip)));
 if(!ips.length)throw Error('Không có IPv4 riêng. Nhập /24 thủ công.');
 $('#adapters').onchange()
});
$('#adapters').onchange=()=>$('#net').value=v('adapters').split('.').slice(0,3).join('.')+'.0/24';
$('#auto').onchange=()=>{if($('#auto').checked)$('#monitor').click()};
$('#versions').onchange=()=>put('difference','');
$('#vault').oninput=()=>put('difference','');
document.addEventListener('visibilitychange',()=>{if(document.hidden)put('difference','')});
function setupUpdates(){
 $('#openUpdate').onclick=()=>$('#updates').scrollIntoView();
 $('#repo').value=db.releaseRepo;$('#autocheck').checked=db.autocheck;
 let link='',gen=0;
 $('#release').onclick=()=>{if(link){if(window.Android?.release)Android.release(link);else window.open(link,'_blank','noopener,noreferrer')}};
 $('#forgetRepo').onclick=async()=>{gen++;db.releaseRepo='';db.autocheck=false;$('#repo').value='';$('#autocheck').checked=false;$('#release').hidden=true;await persist();put('updateMsg','Đã xóa nguồn cập nhật.')};
 async function check(){
 let repo=v('repo').trim(),id=++gen;$('#release').hidden=true;
 if(!/^[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(repo))return put('updateMsg','Nhập đúng tên tài khoản/tên kho.');
 db.releaseRepo=repo;db.autocheck=$('#autocheck').checked;
 try{
 await persist();put('updateMsg','Đang kiểm tra '+repo+'…');
 let res=await fetch('https://api.github.com/repos/'+repo+'/releases?per_page=30',{credentials:'omit',redirect:"error",referrerPolicy:'no-referrer'});
 if(!res.ok)throw Error();
 let data=await res.json();if(gen!==id)return;
 let ext=window.Android?'apk':'exe',best=null;
 for(let release of data){
 if(release.draft||!/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(release.tag_name))continue;
 for(let file of release.assets||[]){
 let m=file.name.match(/^HPro-Config-Tools-(\d+)\.(\d+)(?:\.(\d+))?(?:-rc(\d+))?\.(exe|apk)$/i);
 if(!m||m[5].toLowerCase()!==ext)continue;
 let parts=[+m[1],+m[2],+(m[3]||0),m[4]?+m[4]:Infinity];
 if(!best||newer(parts,best.parts))best={parts,name:file.name,tag:release.tag_name}
 }}
 if(!best)return put('updateMsg','Không tìm thấy gói HPro cho thiết bị này.');
 if(!newer(best.parts,[1,3,0,2]))return put('updateMsg','Không có bản mới hơn trên '+repo+'.');
 link='https://github.com/'+repo+'/releases/tag/'+encodeURIComponent(best.tag);
 $('#release').hidden=false;put('updateMsg','Có bản mới · '+best.name+' · '+repo);put('openUpdate','Có bản mới')
 }catch{if(gen===id)put('updateMsg','Không đọc được GitHub Releases. Kiểm tra tên kho, kết nối và quyền truy cập công khai.')}
 }
 function newer(a,b){for(let i=0;i<4;i++)if(a[i]!==b[i])return a[i]>b[i];return false}
 $('#checkUpdate').onclick=check;
 if(db.releaseRepo){put('updateMsg','Nguồn · '+db.releaseRepo);if(db.autocheck)check()}
}
