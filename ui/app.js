const $=id=>document.getElementById(id), e=x=>String(x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
let data,selected,decisions
function load(s){data=Kaval.analyze(Kaval.parseCSV(s));decisions=new Map;selected=data[0].id;$('search').value='';$('filter').selectedIndex=0;$('msg').textContent='';render()}
function save(name,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/octet-stream'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
function render(){
 $('stats').innerHTML=[['Complaints',data.length],['Shared payees',new Set(data.filter(r=>r.peers.length).map(r=>r.payee.toLowerCase())).size],['High priority',data.filter(r=>r.priority==='High').length],['Reviewed',decisions.size+' / '+data.length]].map(([k,v])=>'<article><small>'+k+'</small><strong>'+v+'</strong></article>').join('')
 const list=data.filter(r=>(!$('filter').selectedIndex||r.priority===$('filter').value)&&[r.id,r.district,r.payee,r.contact].join(' ').toLowerCase().includes($('search').value.trim().toLowerCase()))
 if(!list.some(r=>r.id===selected))selected=list[0]?.id
 $('queue').innerHTML=list.map(r=>`<button class="row ${selected===r.id?'active':''}"><b>${e(r.id)}<small>${decisions.has(r.id)?'✓ Reviewed':e(r.language)}</small></b><span>${e(r.district)}<small>${e(r.payee||'No payee')}</small></span><em class="${r.priority}">${r.priority}</em></button>`).join('')||'No matches. Clear search or change priority.'
 Array.from($('queue').children).forEach((b,i)=>b.onclick=()=>{selected=list[i].id;render()})
 const r=list.find(r=>r.id===selected),d=$('detail')
 if(!r){d.textContent='Select a complaint to inspect the evidence.';return}
 const reason=r.priority==='High'?'Same payee and reported contact.':r.peers.length?'Same payee only. Verify independently.':'No repeated payee. This does not establish safety.'
 d.innerHTML=`<div class="line"><h2>${e(r.id)} · ${e(r.district)}</h2><em class="push ${r.priority}">${r.priority}</em></div>
 <div class="box"><small>Complaint narrative · ${e(r.language)}</small>${e(r.story)}</div>
 <small>Payment recipient</small>${e(r.payee||'Unknown')}
 <small>Contact · ${e(r.role)}</small>${e(r.contact||'Unknown')}
 <div class="box green"><b>${e(reason)}</b><p>${r.peers.length?'Related records · '+e(r.peers.join(', ')):''}</p></div>
 ${r.excluded.length?'<b>Contact match excluded</b><p>'+e(r.excluded.join(', '))+' · At least one role is victim, support or unknown. No contact link created.</p>':''}
 <hr><p>Decision · <b>${e(decisions.get(r.id)?.state||'Pending')}</b></p>
 <div class="line" style="margin:12px 0"><button id="review" class="primary">Flag for review</button><button id="dismiss">Dismiss lead</button></div>
 <div class="line"><button id="export" ${decisions.has(r.id)?'':'disabled'}>Export record ↓</button><button id="print">Print / PDF</button></div>`
 for(const [id,state] of [['review','Flagged'],['dismiss','Dismissed']])$(id).onclick=()=>{decisions.set(r.id,{state,at:new Date().toISOString()});render()}
 $('export').onclick=()=>save('kaval-record.json',JSON.stringify({demo:true,ruleVersion:1,record:r,reason,decision:decisions.get(r.id)},null,2))
 $('print').onclick=()=>window.print()
}
$('filter').onchange=$('search').oninput=render
$('reset').onclick=()=>load(sample)
$('template').onclick=()=>save('cases.csv',sample)
$('importer').onclick=()=>$('file').click()
$('file').onchange=async ev=>{let f=ev.target.files[0];if(!f)return;try{if(f.size>1048576)throw Error('Maximum size 1 MiB');load(await f.text())}catch(err){$('msg').textContent=err.message}finally{ev.target.value=''}}
load(sample)
