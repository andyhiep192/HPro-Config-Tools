'use strict';
syncOS();
$('#parse').onclick=()=>{
 const text=v('legacyRaw'),version=text.match(/\b[68]\.\d+\.\d+\.\d+(?:-\d+(?:\.\d+)*)?/),model=text.match(/\b(?:I?AP|Aruba)\s*[- ]?\s*(205|215|225|305|315|325|335)\b/i);
 put('parsed',[(version?'Firmware '+version[0]:'Không xác định firmware'),(model?'Model '+model[1]:'Không xác định model'),'Số IP khác nhau '+ipCount(text),version?.[0].startsWith('6.5.4.')?'Đúng nhánh tham chiếu':'Chưa xác nhận nhánh 6.5.4.x',model&&model[1]!==v('model')?'Model khác lựa chọn, kiểm tra lại.':''].join('\n'))
};
function buildCLI(p,raw){
 const lines=[];
 for(let [i,n] of p.networks.entries()){
 if(!/^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/.test(n.name))throw Error('CLI 6.x chỉ xuất tên SSID gồm chữ Latin không dấu, số, dấu chấm, gạch ngang hoặc gạch dưới. Bắt đầu bằng chữ hoặc số.');
 if(n.six||!['opensystem','wpa2-psk-aes'].includes(n.security))throw Error('CLI 6.x chỉ xuất WPA2 hoặc Open ở 2.4/5 GHz.');
 lines.push('wlan ssid-profile '+n.name,' type '+(n.guest?'guest':'employee'),' essid '+n.name);
 if(n.vlan)lines.push(' vlan '+Number(n.vlan));
 if(n.security!=='opensystem'){
 let key=rows()[i].querySelector('.key').value;
 if(raw&&!/^[A-Za-z0-9@._!+-]{8,63}$/.test(key))throw Error('Khóa có ký tự cần nhập trực tiếp trên AP. Hãy xuất bản đã che.');
 lines.push(' wpa-passphrase '+(raw?key:'<NHAP_KHOA_WIFI>'))
 }
 lines.push(' opmode '+n.security,' rf-band '+n.band,' enable','exit','')
 }
 return lines.join('\r\n')
}
function openCLI(p){
 const dlg=$('#cliView');$('#plain').checked=false;
 put('omitted','Chỉ gồm tên, loại mạng, VLAN, bảo mật và băng tần. Roaming, ẩn SSID, cô lập, giới hạn client và RF nâng cao không xuất.'+(p.networks.some(n=>n.security==='opensystem')?' Có mạng mở không mã hóa.':''));
 $('#commands').value=buildCLI(p,false);
 $('#plain').onchange=()=>{try{$('#commands').value=buildCLI(p,$('#plain').checked)}catch(e){$('#plain').checked=false;$('#commands').value=buildCLI(p,false);alert(e.message)}};
 $('#exportCli').onclick=()=>saveFile('HPro-Instant-6.5.4'+($('#plain').checked?'-private':'-masked')+'.txt',$('#commands').value);
 $('#exitCli').onclick=()=>dlg.close();dlg.onclose=()=>{$('#commands').value='';$('#plain').checked=false};dlg.showModal()
}
