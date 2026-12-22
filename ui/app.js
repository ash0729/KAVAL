// KAVAL officer interface. Complaint text is always escaped and never becomes a link.
const $=id=>document.getElementById(id), e=x=>String(x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const KIND={url:'Web address',domain:'site name',phone:'Phone',whatsapp:'WhatsApp',telegram:'Telegram',upi:'UPI ID',email:'Email',handle:'Handle'}
const STATUS={observed:'Stated',inferred:'Inferred',unknown:'Unclear',excluded:'Excluded'}
const ROLE={reported:'Reported contact',support:'Support contact',victim:"Complainant's own contact",unknown:'Contact, role not stated'}
const LANG={Tamil:'ta',Tanglish:'ta-Latn',English:'en'}
const PAGE=25
let state,previous=null,visible=[],cameFrom='',showAll=false

const decisionOf=r=>state.decisions.get(r.id)
const caseOf=id=>state.data.find(r=>r.id===id)
const plural=(n,one,many=one+'s')=>n+' '+(n===1?one:many)
const utc=at=>new Date(at).toLocaleString('en-GB',{timeZone:'UTC',dateStyle:'medium',timeStyle:'short'})+' UTC'
const tidy=v=>v.replace(/^\+91(\d{5})(\d{5})$/,'+91 $1 $2')
// Older rule builds return only peers and excluded. Show those instead of failing.
const linksOf=r=>r.links||[...r.peers.map(otherId=>({otherId,status:'candidate',basis:r.priority==='High'?['payee','contact']:['payee'],reason:'Same payment recipient. Verify independently.'})),...r.excluded.map(otherId=>({otherId,status:'excluded',basis:['contact'],reason:'At least one role is victim, support or unknown.'}))]
const reportedMatch=c=>c.matches.some(m=>m.type==='exact'&&m.list==='reported')
function siteFlag(r){
 const c=r.watchlist?.checks[0]
 return !c?null:c.status==='lookalike'?{text:'Look-alike site',tone:'amber'}:c.status==='match'&&reportedMatch(c)?{text:'Previously reported site',tone:'red'}:null
}
const reasonFor=r=>r.priority==='High'?'Same payee and reported contact.':r.peers.length?'Same payee only. Verify independently.':'No repeated payee. This does not establish safety.'

// ---- Batches ----
function load(text,source,message=''){
 const data=Kaval.analyze(Kaval.parseCSV(text),{watchlist:Kaval.demoWatchlist}) // throws before anything on screen changes
 const lost=state?.decisions.size||0
 previous=lost?state:null
 state={data,source,decisions:new Map,selected:data[0].id}
 $('search').value='';$('filter').selectedIndex=0;$('msg').textContent='';cameFrom='';showAll=false
 note([message,lost?plural(lost,'decision')+' cleared.':''].filter(Boolean).join(' '),lost>0)
 refilter()
}
function note(text,undo=false){$('noteText').textContent=text;$('undo').hidden=!undo}
function save(name,text){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/octet-stream'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}

// ---- Queue ----
const searchable=r=>{const t=[r.id,r.district,r.payee,r.contact,...(r.findings||[]).map(f=>f.value)].join(' ').toLowerCase();return t+' '+t.replace(/(\d)[ -](?=\d)/g,'$1')}
function matches(r){
 const f=$('filter').selectedIndex?$('filter').value:'',q=$('search').value.trim().toLowerCase()
 if(f==='open'?decisionOf(r):f==='site'?!siteFlag(r):f&&r.priority!==f)return false
 r.searchText??=searchable(r)
 // A phone can be saved with or without +91, so compare the ten digits.
 return r.searchText.includes(q)||/^[\d +-]+$/.test(q)&&r.searchText.includes(q.replace(/[ -]/g,'').replace(/^(?:\+?91|0)(?=\d{10}$)/,''))
}
function refilter(){
 const list=state.data.filter(matches)
 if(!list.some(r=>r.id===state.selected)){state.selected=list[0]?.id;showAll=false;cameFrom=''}
 render()
}
function choose(id,from=''){
 if(!visible.some(r=>r.id===id)){
  $('search').value='';$('filter').selectedIndex=0
  note('Search and filter cleared to show '+id+'.')
 }
 state.selected=id;cameFrom=from;showAll=false
 render()
 $('detail').scrollTop=0
}
function rowHTML(r){
 const strong=linksOf(r).filter(l=>l.status==='candidate'&&l.basis.length>1),same=strong.length?strong.map(l=>l.otherId):r.peers
 const why=same.length?(strong.length?'Same payee and contact as ':'Same payee as ')+same[0]+(same.length>1?' and '+(same.length-1)+' more':''):'No shared payee'
 const on=r.id===state.selected,site=siteFlag(r),done=decisionOf(r)
 return `<div class="row" role="option" data-id="${e(r.id)}" aria-selected="${on}" tabindex="${on?0:-1}"><b>${e(r.id)}</b><span>${e(r.district)}</span><em class="${r.priority}">${r.priority}</em><span class="why">${e(why)}</span><span class="done">${done?'✓ '+done.state:''}</span>${site?`<span class="site ${site.tone}">${site.text}</span>`:''}</div>`
}

// ---- Evidence ----
// Findings that cover the same words share one highlight and one number.
function groupFindings(list){
 const out=[]
 for(const f of [...list].sort((a,b)=>a.start-b.start||b.end-a.end)){
  const g=out[out.length-1]
  if(g&&f.start<g.end){g.end=Math.max(g.end,f.end);g.items.push(f)}else out.push({start:f.start,end:f.end,items:[f]})
 }
 for(const g of out){
  g.status=Object.keys(STATUS).find(s=>g.items.some(f=>f.status===s))
  g.lines=[]
  for(const f of g.items){
   const same=g.lines.find(l=>l.status===f.status&&l.reason===f.reason)
   if(same)same.kinds.push(KIND[f.kind]||f.kind);else g.lines.push({status:f.status,reason:f.reason,kinds:[KIND[f.kind]||f.kind]})
  }
 }
 return out
}
function storyHTML(story,groups){
 let out='',at=0
 groups.forEach((g,i)=>{out+=e(story.slice(at,g.start))+`<mark class="${g.status}">${e(story.slice(g.start,g.end))}<sup>${i+1}</sup></mark>`;at=g.end})
 return out+e(story.slice(at))
}
const upper=s=>s[0].toUpperCase()+s.slice(1)
function foundHTML(r,all,groups){
 if(!r.findings)return '<p>Unknown. This build does not read identifiers from the text.</p>'
 if(!all.length)return '<p>No site, phone number, payment ID or messaging contact found. The text may still contain one the rules cannot read.</p>'
 return `<ol class="found">${groups.map((g,i)=>`<li><b>${i+1}</b><div><span class="id">${e(tidy(g.items[0].value))}</span>${g.lines.map(l=>`<p><b class="${l.status==='unknown'?'amber':''}">${e(upper(l.kinds.join(', ')))} · ${STATUS[l.status]}</b> <span class="soft">${e(l.reason)}</span></p>`).join('')}</div></li>`).join('')}</ol>${all.length>groups.length?`<button id="more">Show all ${all.length}</button>`:''}`
}
// Lines the listed name up against the reported one and marks each changed character.
function compareHTML(m){
 if(!m.differences.length)return ''
 const found=[...m.label],diffs=[...m.differences],top=[],low=[],cell=(c,changed)=>changed?`<i>${e(c)}</i>`:e(c)
 for(let j=0;j<found.length||diffs[0]?.at===j;){
  const d=diffs[0]
  if(d?.at===j){
   const a=[...d.expected],b=[...d.found]
   diffs.shift()
   for(let k=0;k<Math.max(a.length,b.length);k++){top.push(cell(a[k]||' ',true));low.push(cell(b[k]||' ',true))}
   j+=b.length
  }else{top.push(cell(found[j]));low.push(cell(found[j]));j++}
 }
 return `<div class="compare" aria-hidden="true"><small>Listed</small><span>${top.join('')}</span><small>In complaint</small><span>${low.join('')}</span></div>`
}
function siteHTML(r){
 const w=r.watchlist
 if(!w||!w.checks.length)return `<p>Unknown. ${e(w?.reason||'This build has no watchlist.')}</p>`
 return w.checks.slice(0,showAll?Infinity:PAGE).map(c=>{
  const [label,tone]=c.status==='lookalike'?['Look-alike','amber']:c.status==='unknown'?['Not compared','']:c.status==='no-match'?['Not on the list','']:reportedMatch(c)?['Previously reported','red']:['Listed genuine site','teal']
  const shown=c.matches.filter(m=>c.status!=='match'||m.type==='exact'||reportedMatch(c))
  return `<div class="check"><p><span class="id">${e(c.host)}</span> <b class="${tone}">${label}</b></p>${shown.map(m=>`${compareHTML(m)}<p>${e(m.reason)}${m.type==='exact'?'':` <span class="soft">Listed as ${e(m.name)}.</span>`}</p>`).join('')}<p class="soft">${e(c.reason)}</p></div>`
 }).join('')
}
function linkList(links,label){
 if(!links.length)return ''
 const shown=links.slice(0,showAll?Infinity:PAGE)
 return `<details class="links" open><summary>${label}</summary><ul>${shown.map(l=>`<li><button data-peer="${e(l.otherId)}">${e(l.otherId)}</button> ${e(caseOf(l.otherId)?.district||'')}<br>${e(l.reason)}</li>`).join('')}</ul>${links.length>shown.length?`<button class="more">Show all ${links.length}</button>`:''}</details>`
}
function detailHTML(r){
 const all=groupFindings(r.findings||[]),groups=showAll?all:all.slice(0,PAGE),d=decisionOf(r)
 const links=linksOf(r),linked=links.filter(l=>l.status==='candidate'),excluded=links.filter(l=>l.status==='excluded')
 const open=visible.some(x=>x.id!==r.id&&!decisionOf(x))
 return `<div class="case">
 <p class="print-only"><b>KAVAL case summary</b> · Internal working copy · Synthetic data<br>Printed ${utc(Date.now())} from ${e(state.source)}</p>
 <div class="top"><h2>${e(r.id)} · ${e(r.district)}</h2><em class="${r.priority}">${r.priority}</em><span>${e(reasonFor(r))}</span>${cameFrom?`<button id="back" class="no-print">Back to ${e(cameFrom)}</button>`:''}</div>
 <div class="cols"><div class="main">
 <section><h3>Complaint text <span class="soft">${e(r.language)}</span></h3><p class="story" lang="${LANG[r.language]||''}">${storyHTML(r.story,groups)}</p></section>
 <section><h3>Site check <span class="soft">against ${plural(Kaval.demoWatchlist?.length||0,'invented site')}</span></h3>${siteHTML(r)}</section>
 <section><h3>Found in the text</h3>${foundHTML(r,all,groups)}</section>
 </div><div class="side">
 <section><h3>From the complaint record</h3><dl class="facts"><div><dt>Payment recipient</dt><dd class="id">${e(r.payee||'Unknown')}</dd></div><div><dt>${ROLE[r.role]}</dt><dd class="id">${e(r.contact||'Unknown')}</dd></div></dl></section>
 <section><h3>Linked complaints</h3>${linkList(linked,'Why linked?')||'<p>None. No other complaint names this payee.</p>'}</section>
 ${excluded.length?`<section><h3>Contact match excluded</h3>${linkList(excluded,'Why excluded?')}</section>`:''}
 </div></div></div>
 <div class="decision"><p>${d?`<b>${d.state==='Flagged'?'Flagged for review':'Lead dismissed'}</b> <span class="soft">${utc(d.at)}</span>`:'<b>Not reviewed</b> <span class="soft no-print">Decide to enable export.</span>'}</p>
 <button id="review" class="${d?'':'primary'}" aria-pressed="${d?.state==='Flagged'}">Flag for review</button><button id="dismiss" aria-pressed="${d?.state==='Dismissed'}">Dismiss lead</button>${d?'<button id="undecide" aria-label="Clear decision">Clear</button>':''}<button id="export" ${d?'':'disabled'}>Export ↓</button><button id="print" title="Print or save as PDF">Print</button><button id="next" ${open?'':'disabled'} aria-label="Next unreviewed complaint">Next →</button></div>
 <p class="print-only">Rule-based lead for an officer to verify. It is not a finding of guilt and not a notice.</p>`
}

// ---- Render ----
function render(){
 const {data,decisions}=state,active=document.activeElement,fromQueue=active?.classList?.contains('row'),keep=active?.id
 const shared=new Set(data.filter(r=>r.peers.length).map(r=>r.payee.toLowerCase())).size
 $('stats').innerHTML=[[data.length,data.length===1?'complaint':'complaints'],[shared,shared===1?'shared payee':'shared payees'],[data.filter(r=>r.priority==='High').length,'high priority'],[decisions.size+' / '+data.length,'reviewed']].map(([n,k])=>`<span><b>${n}</b> ${k}</span>`).join('')+`<span class="soft">${e(state.source)}</span>`
 visible=data.filter(matches)
 $('count').textContent=visible.length===data.length?'':visible.length+' of '+data.length
 $('queue').innerHTML=visible.map(rowHTML).join('')
 $('empty').hidden=visible.length>0
 const r=caseOf(state.selected)
 $('detail').innerHTML=r?detailHTML(r):'<div class="case"><p>Select a complaint to inspect the evidence.</p></div>'
 if(r){
  const decide=value=>()=>{decisions.set(r.id,{state:value,at:new Date().toISOString()});note('');render()}
  $('review').onclick=decide('Flagged')
  $('dismiss').onclick=decide('Dismissed')
  $('export').onclick=()=>{const {searchText,...record}=r;save('kaval-'+r.id.replace(/[^\w-]+/g,'_')+'.json',JSON.stringify({demo:true,ruleVersion:1,record,reason:reasonFor(r),decision:decisionOf(r)},null,2))}
  $('print').onclick=()=>window.print()
  $('next').onclick=()=>{const i=visible.findIndex(x=>x.id===r.id),n=[...visible.slice(i+1),...visible.slice(0,i+1)].find(x=>x.id!==r.id&&!decisionOf(x));if(n)choose(n.id)}
 }
 // Rebuilding the page must not lose a keyboard user's place.
 if(fromQueue)focusRow();else if(keep&&$(keep)!==active)($(keep)&&!$(keep).disabled?$(keep):$('detail')).focus?.()
}
function focusRow(){const row=$('queue').querySelector?.('[aria-selected=true]');row?.focus();row?.scrollIntoView({block:'nearest'})}

// ---- Events ----
$('filter').onchange=$('search').oninput=()=>{note('');refilter()}
$('clear').onclick=()=>{$('search').value='';$('filter').selectedIndex=0;refilter();$('search').focus()}
$('queue').onclick=ev=>{
 const row=ev.target.closest('.row')
 if(!row)return
 choose(row.dataset.id)
 if(innerWidth<900)$('detail').scrollIntoView()
}
$('queue').onkeydown=ev=>{
 const i=visible.findIndex(r=>r.id===state.selected),to={ArrowDown:i+1,ArrowUp:i-1,Home:0,End:visible.length-1}[ev.key]
 if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();$('detail').focus()}
 if(to===undefined)return
 ev.preventDefault()
 if(visible[to])choose(visible[to].id)
}
$('detail').onclick=ev=>{
 const b=ev.target.closest('button')
 if(!b)return
 if(b.dataset.peer){choose(b.dataset.peer,state.selected);$('detail').focus()}
 else if(b.id==='back'){choose(cameFrom);$('detail').focus()}
 else if(b.id==='more'||b.className==='more'){showAll=true;render()}
 else if(b.id==='undecide'){state.decisions.delete(state.selected);render()}
}
$('undo').onclick=()=>{state=previous;previous=null;cameFrom='';note('Restored '+state.source+' with '+plural(state.decisions.size,'decision')+'.');refilter()}
$('reset').onclick=()=>load(sample,'Sample data')
$('examples').onclick=()=>load(siteExamples,'Site examples')
$('template').onclick=()=>save('cases.csv',sample)
$('importer').onclick=()=>$('file').click()
$('file').onchange=async ev=>{let f=ev.target.files[0];if(!f)return;try{if(f.size>1048576)throw Error('Maximum size 1 MiB.');load(await f.text(),f.name||'Imported file','Import complete.')}catch(err){note('');$('msg').textContent='Import failed. Nothing was changed. '+err.message}finally{ev.target.value=''}}
window.onbeforeunload=ev=>{if(state.decisions.size)ev.preventDefault()}
load(sample,'Sample data')
