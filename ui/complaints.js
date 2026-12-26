// Complaints: the queue on the left and one complaint with its evidence on the right.
const KIND={url:'Web address',domain:'site name',phone:'Phone',whatsapp:'WhatsApp',telegram:'Telegram',upi:'UPI ID',email:'Email',handle:'Handle',instagram:'Instagram',facebook:'Facebook',account:'Bank account',crypto:'Coin wallet',profile:'Profile',paylink:'Payment link',utr:'Transaction number',ifsc:'Bank branch code',ip:'Internet address',app:'App file',remote:'Remote help number'}
const STATUS={observed:'Stated',inferred:'Inferred',unknown:'Unclear',excluded:'Excluded'}
const ROLE={reported:'Reported contact',support:'Support contact',victim:"Complainant's own contact",unknown:'Contact, role not stated'}
const LANG={Tamil:'ta',Tanglish:'ta-Latn',English:'en'}
const PAGE=25
const ROWS=300 // a day can bring thousands of complaints, so the list grows while you scroll
let visible=[],cameFrom='',showAll=false,rowsShown=ROWS

// Older rule builds return only peers and excluded. Show those instead of failing.
const linksOf=r=>r.links||[...r.peers.map(otherId=>({otherId,status:'candidate',basis:r.priority==='High'?['payee','contact']:['payee'],reason:'Same payment recipient. Verify independently.'})),...r.excluded.map(otherId=>({otherId,status:'excluded',basis:['contact'],reason:'At least one role is victim, support or unknown.'}))]
const reportedMatch=c=>c.matches.some(m=>m.type==='exact'&&m.list==='reported')
function siteFlag(r){
 const c=r.watchlist?.checks[0]
 return !c?null:c.status==='lookalike'?{text:'Look-alike site',tone:'amber'}:c.status==='match'&&reportedMatch(c)?{text:'Previously reported site',tone:'red'}:null
}
const reasonFor=r=>r.priority==='High'?'Same payee and reported contact.':r.peers.length?'Same payee only. Verify independently.':'No repeated payee. This does not establish safety.'

// ---- Queue ----
const searchable=r=>{const t=[r.id,r.district,r.payee,r.contact,...(r.findings||[]).map(f=>f.value)].join(' ').toLowerCase();return t+' '+t.replace(/(\d)[ -](?=\d)/g,'$1')}
const unsure=r=>(r.findings||[]).some(f=>f.spoken&&!f.mark)
function matches(r){
 const f=$('filter').selectedIndex?$('filter').value:'',q=$('search').value.trim().toLowerCase()
 if(f==='open'?decisionOf(r):f==='site'?!siteFlag(r):f==='spoken'?!unsure(r):f==='before'?!state.knownNow?.of[r.id]:f==='again'?!state.earlier?.[r.id]:f&&r.priority!==f)return false
 r.searchText??=searchable(r)
 // A phone can be saved with or without +91, so compare the ten digits.
 return r.searchText.includes(q)||/^[\d +-]+$/.test(q)&&r.searchText.includes(q.replace(/[ -]/g,'').replace(/^(?:\+?91|0)(?=\d{10}$)/,''))
}
function refilter(){
 rowsShown=ROWS;$('queue').scrollTop=0
 const list=state.data.filter(matches)
 if(!list.some(r=>r.id===state.selected)){state.selected=list[0]?.id;showAll=false;cameFrom=''}
 render()
}
function choose(id,from=''){
 if(!visible.some(r=>r.id===id)){
  $('search').value='';$('filter').selectedIndex=0
  note('Search and filter cleared to show '+id+'.')
 }
 state.selected=id;cameFrom=from;showAll=false;marking=null
 render()
 $('detail').scrollTop=0
}
function rowHTML(r){
 const strong=linksOf(r).filter(l=>l.status==='candidate'&&l.basis.length>1),same=strong.length?strong.map(l=>l.otherId):r.peers,many=strong.length?r.linkCount?.strong??same.length:r.linkCount?.peers??same.length
 const why=same.length?(strong.length?'Same payee and contact as ':'Same payee as ')+same[0]+(many>1?' and '+(many-1)+' more':''):'No shared payee'
 const on=r.id===state.selected,site=siteFlag(r),done=decisionOf(r)
 return `<div class="row" role="option" data-id="${e(r.id)}" aria-selected="${on}" tabindex="${on?0:-1}"><b>${e(r.id)}</b><span>${e(r.district)}</span><em class="${r.priority}">${r.priority}</em><span class="why">${e(why)}</span><span class="done">${done?'✓ '+done.state:''}</span>${site?`<span class="site ${site.tone}">${site.text}</span>`:''}${unsure(r)?'<span class="site amber">A clue to confirm</span>':''}${rowKnownHTML(r)}</div>`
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
 return `<ol class="found">${groups.map((g,i)=>`<li><b>${i+1}</b><div><span class="id">${e(tidy(mainOf(g).value))}</span>${g.lines.map(l=>`<p><b class="${l.status==='unknown'?'amber':''}">${e(upper(l.kinds.join(', ')))}, ${STATUS[l.status].toLowerCase()}</b> <span class="soft">${e(l.reason)}</span></p>`).join('')}${clueKnownHTML(mainOf(g))}${markHTML(g)}</div></li>`).join('')}</ol>${all.length>groups.length?`<button id="more">Show all ${all.length}</button>`:''}`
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
// What the Websites page already knows about this site.
function knownHTML(host){const s=siteList?.sites.find(s=>s.host===host),k=clueNow('site|'+host);return !s?.opened&&k?`<p class="known">${plateHTML(k.status,true)} <span>${e(k.status.why)}</span></p>`:s?.opened?`<p class="known">${plateHTML(s.status,true)} <span>${s.percent==null?'':s.percent+'% of the checks raised a warning. '}</span><button class="plain no-print" data-site-open="${e(host)}">See the full check</button></p>`:''}
// A page on Instagram or Google Sites: the service is real, the page can be anybody's.
function pageHTML(name){
 const p=Kaval.sharedPage(name);return `<div class="check"><p><span class="id">${e(name)}</span> <b class="amber">Anyone can make this</b></p>${knownHTML(name)}<p class="soft">${e(p.what==='short'?'A short link. It hides the address people end up at.':`${p.service} is real, but anyone can make a ${p.word} there. So the name ${p.service} proves nothing.`)}</p><button class="no-print" data-visit="${e(name)}">Open this page twice and compare</button></div>`
}
function siteHTML(r){
 const w=r.watchlist,pages=sitesOf(r).filter(h=>h.includes('/')),wide=Kaval.sharedHosts(),checks=(w?.checks||[]).filter(c=>!wide.includes(Kaval.bareHost(c.host)))
 if(!checks.length&&!pages.length)return `<p>Unknown. ${e(w?.reason||'This build has no watchlist.')}</p>`
 return pages.slice(0,showAll?Infinity:PAGE).map(pageHTML).join('')+checks.slice(0,showAll?Infinity:PAGE).map(c=>{
  const [label,tone]=c.status==='lookalike'?['Look-alike','amber']:c.status==='unknown'?['Not compared','']:c.status==='no-match'?['Not on the list','']:reportedMatch(c)?['Previously reported','red']:['Listed genuine site','teal']
  const shown=c.matches.filter(m=>c.status!=='match'||m.type==='exact'||reportedMatch(c))
  return `<div class="check"><p><span class="id">${e(c.host)}</span> <b class="${tone}">${label}</b></p>${knownHTML(c.host)}${shown.map(m=>`${compareHTML(m)}<p>${e(m.reason)}${m.type==='exact'?'':` <span class="soft">Listed as ${e(m.name)}.</span>`}</p>`).join('')}<p class="soft">${e(c.reason)}</p>${c.matches.some(m=>m.type==='exact'&&m.list==='genuine')?'':`<button class="no-print" data-visit="${e(c.host)}">Open this site twice and compare</button>`}</div>`
 }).join('')
}
// ---- What the officer says about a clue ----
let marking=null,pointed=null
const mainOf=g=>g.items.find(f=>f.mark)||g.items.find(f=>f.spoken)||g.items.find(f=>['upi','domain','phone','whatsapp','telegram'].includes(f.kind))||g.items[0]
const KINDS_ADD={phone:'Phone number',upi:'Payment ID',domain:'Site',telegram:'Telegram name'}
function markHTML(g){
 if(!can('decide'))return ''
 const f=mainOf(g),key=f.mark?.state==='added'?`new:${f.kind}:${f.start}:${f.end}`:Kaval.findingKey(f);if(!KINDS_ADD[f.kind==='whatsapp'?'phone':f.kind])return ''
 if(marking?.key===key)return marking.what==='edited'?`<form class="mark" data-key="${e(key)}"><label>It should say<input name="value" value="${e(f.value)}" autocomplete="off" spellcheck="false"></label><button class="primary">Save it</button><button type="button" data-mark-stop>Cancel</button></form>`:`<form class="mark" data-key="${e(key)}"><label>Why is it wrong?<input name="reason" autocomplete="off" maxlength="300" placeholder="It is the bank's own help line"></label><button class="primary">Reject it</button><button type="button" data-mark-stop>Cancel</button></form>`
 if(marking?.what==='remember'&&marking.key===Kaval.clueKey(f))return ''
 return `<div class="markers no-print" data-key="${e(key)}">${f.mark?`<button data-mark="cleared">Undo</button>`:`<button data-mark="confirmed" ${f.spoken?'class="primary"':''}>Confirm</button><button data-mark="edited">Correct</button><button data-mark="rejected">Reject</button>`}${rememberHTML(f)}</div>`
}
function addHTML(r){
 if(!can('decide'))return ''
 if(marking?.what==='added')return `<form class="mark addone" id="addClue"><p><b>${marking.quote?`You chose “${e(marking.quote)}”`:'Select the words in the complaint above, or type them here.'}</b></p><label>What is it?<select name="kind">${Object.entries(KINDS_ADD).map(([k,t])=>`<option value="${k}" ${marking.kind===k?'selected':''}>${t}</option>`).join('')}</select></label><label>It says<input name="value" value="${e(marking.value||marking.quote||'')}" autocomplete="off" spellcheck="false"></label><button class="primary">Add it</button><button type="button" data-mark-stop>Cancel</button></form>`
 const p=pointed?.id===r.id?pointed:null
 return `<div class="markers no-print more-clues"><button data-add>Add a clue KAVAL missed</button>${Api.app?`<button data-point ${p?.busy?'disabled':''}>${p?.busy?'The AI is reading':'Ask the local AI to point'}</button>`:''}</div>${p?.list?`<ul class="pointed">${p.list.length?p.list.map((g,i)=>`<li>${g.state==='new'||g.state==='unclear'?`“${e(g.words)}” ${g.state==='new'?`reads as <b class="id">${e(tidy(g.value))}</b>. <button data-take="${i}">Add it</button>`:`<span class="soft">looks like a clue, but the rules cannot read it.</span> <button data-take="${i}">Type it in</button>`}`:`<span class="soft">“${e(g.words)}”: ${g.state==='known'?'KAVAL already has this one.':'these words are not in the complaint, so it was thrown away.'}</span>`}</li>`).join(''):'<li class="soft">The AI did not find anything to point at.</li>'}</ul>`:''}`
}
const keyForAdd=(kind,start,end)=>`new:${kind}:${start}:${end}`
// A clue rejected in the text can still be named in the record beside it. Say so, or the links that stay look like a fault.
function rejectedNote(r,key){
 const f=r.findings.find(f=>Kaval.findingKey(f)===key),also=f&&[['payment',r.payee],['phone',r.contact]].some(([k,v])=>v&&Kaval.readClue(k,v)?.value===f.value)
 return also?'Rejected in the text. The complaint record also names it, so those links stay.':'Rejected. The groups were worked out again.'
}
async function saveMark(d,said){
 const s=state,r=caseOf(s.selected);$('msg').textContent=''
 try{const next=await Api.mark(s,r,d);if(state!==s)return;takeBatch(next,said);$('found')?.scrollIntoView({block:'nearest'})}catch(err){fail(err)}
}
function takeWords(){
 // The words chosen with the mouse in the story, as positions in the original text.
 const box=document.querySelector('.story'),sel=getSelection();if(!box||!sel.rangeCount||sel.isCollapsed||!box.contains(sel.anchorNode)||!box.contains(sel.focusNode))return null
 const g=sel.getRangeAt(0),plainTo=(node,off)=>{const q=document.createRange();q.selectNodeContents(box);q.setEnd(node,off);const f=q.cloneContents();f.querySelectorAll('sup').forEach(x=>x.remove());return f.textContent.length},start=plainTo(g.startContainer,g.startOffset),end=plainTo(g.endContainer,g.endOffset),story=caseOf(state.selected).story,quote=story.slice(start,end),lead=quote.length-quote.trimStart().length
 return quote.trim()?{start:start+lead,end:start+quote.trimEnd().length,quote:quote.trim()}:null
}
$('detail').addEventListener('submit',ev=>{
 if(ev.target.id==='rememberClue'){ev.preventDefault();rememberClue(marking.key,ev.target.elements.state.value,ev.target.elements.reason.value.trim());return}
 ev.preventDefault();const f=ev.target
 if(f.id==='addClue'){
  const kind=f.kind.value,value=f.value.value.trim(),story=caseOf(state.selected).story;let {start,end}=marking
  if(!(end>start)){start=story.toLowerCase().indexOf(value.toLowerCase());end=start+value.length;if(start<0||!value)return fail(Error('Select the words in the complaint first, so everyone can see where the clue came from.'))}
  const got=Kaval.readClue(kind,value);if(!got)return fail(Error('KAVAL cannot read that as a phone number, payment ID or site. Check the spelling.'))
  saveMark({state:'added',kind,value,start,end,key:keyForAdd(got.kind,start,end)},'Added. The groups were worked out again.')
 }else if(f.dataset.key)saveMark(marking.what==='edited'?{state:'edited',key:f.dataset.key,value:f.value.value}:{state:'rejected',key:f.dataset.key,reason:f.reason.value},marking.what==='edited'?'Corrected. The groups were worked out again.':rejectedNote(caseOf(state.selected),f.dataset.key))
})
async function askToPoint(){
 const s=state,r=caseOf(s.selected);pointed={id:r.id,busy:true};render()
 try{const a=await Api.point(s,r);if(state.selected===r.id)pointed={id:r.id,list:a.pointed}}catch(err){pointed=null;fail(err)}
 if(state.selected===r.id)render()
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
 <div class="top"><h2>${e(r.id)} · ${e(r.district)}</h2><em class="${r.priority}">${r.priority}</em><span>${e(reasonFor(r))}</span><span class="paper no-print">${cameFrom?`<button id="back">Back to ${e(cameFrom)}</button>`:''}${d?.state==='Flagged'&&sitesOf(r).length&&can('notice')?'<button id="notice">Prepare notice</button>':''}${d&&Api.app&&can('download')?`<a class="button" id="pack" data-file href="${e(Api.packUrl(state,r.id))}">Evidence pack</a>`:''}<button id="print" title="Print or save as PDF">Print</button></span></div>
 <div class="cols"><div class="main">
 <section><h3>Complaint text <span class="soft">${e(r.language)}</span></h3><p class="story" lang="${LANG[r.language]||''}">${storyHTML(r.story,groups)}</p></section>
 <section><h3>Site check <span class="soft">against ${Kaval.watchlist.length} known names</span></h3>${siteHTML(r)}</section>
 ${signsHTML(r)}
 <section id="found"><h3>Found in the text</h3>${foundHTML(r,all,groups)}${addHTML(r)}</section>
 </div><div class="side">
 <section><h3>From the complaint record</h3><dl class="facts"><div><dt>Payment recipient</dt><dd class="id">${e(r.payee||'Unknown')}</dd></div><div><dt>${ROLE[r.role]}</dt><dd class="id">${e(r.contact||'Unknown')}</dd></div></dl></section>
 ${againHTML(r)}<div id="caseFinds">${foundBeforeHTML(r)}</div>${groupHTML(r)}<section><h3>Linked complaints</h3>${linkList(linked,'Why linked?')||'<p>None. No other complaint names this payee.</p>'}${r.linkCount&&r.linkCount.peers>linked.length?`<p class="soft">In all, ${r.linkCount.peers} other complaints name this payee. The strongest ${linked.length} are listed.</p>`:''}</section>
 ${excluded.length?`<section><h3>Contact match excluded</h3>${linkList(excluded,'Why excluded?')}${r.linkCount&&r.linkCount.excluded>excluded.length?`<p class="soft">In all, ${r.linkCount.excluded} complaints.</p>`:''}</section>`:''}
 <section id="caseMoney" class="moneyline" hidden></section>
 <div id="caseProofs"></div>
 <section id="log" class="no-print" hidden></section>
 </div></div></div>
 <div class="decision"><p>${d?`<b>${d.state==='Flagged'?'Flagged for review':'Lead dismissed'}</b> <span class="soft">${d.by?'by '+e(d.by)+', ':''}${utc(d.at)}${d.reason?' · '+e(d.reason):''}</span>`:'<b>Not reviewed</b>'}</p>
 ${d||!can('decide')?'':'<input id="reason" class="no-print" maxlength="300" placeholder="Reason, if you want" aria-label="Reason for the decision">'}
 ${can('decide')?`<button id="review" class="${d?'':'primary'}" aria-pressed="${d?.state==='Flagged'}">Flag for review</button><button id="dismiss" aria-pressed="${d?.state==='Dismissed'}">Dismiss lead</button>${d?'<button id="undecide" aria-label="Clear decision">Clear</button>':''}`:'<span class="soft no-print">Your role can read but not decide.</span>'}<button id="export" ${d?'':'disabled title="Decide first"'}>Export ↓</button><button id="next" ${open?'':'disabled'} aria-label="Next unreviewed complaint">Next →</button></div>
 <p class="print-only">Rule-based lead for an officer to verify. It is not a finding of guilt and not a notice.</p>`
}

// ---- Warning signs and group ----
function signsHTML(r){
 if(!r.signs?.length)return ''
 return `<section><h3>Warning signs <span class="soft">${e(r.type.label)}</span></h3><ul class="signs">${r.signs.map(s=>`<li><b class="${s.strength==='strong'?'red':'amber'}">${e(s.label)}</b><span class="soft">${e(s.reason)}</span></li>`).join('')}</ul></section>`
}
function groupHTML(r){
 const c=state.campaigns.find(c=>c.id===r.campaign)
 return c?`<section><h3>Linked group</h3><p>One of ${c.complaints.length} complaints in ${plural(c.districts.length,'district')}. The clearest shared clue is <span class="id">${e(tidy(c.lead))}</span>.</p><button class="no-print" data-group="${e(c.id)}">See the group</button></section>`:''
}
// ---- Render ----
function render(){
 drawn.complaints=true
 const {data}=state,active=document.activeElement,fromQueue=active?.classList?.contains('row'),keep=active?.id
 shell()
 visible=data.filter(matches)
 $('count').textContent=visible.length===data.length?'':visible.length+' of '+data.length
 rowsShown=Math.max(rowsShown,visible.findIndex(r=>r.id===state.selected)+21)
 $('queue').innerHTML=visible.slice(0,rowsShown).map(rowHTML).join('')
 if(!state.known){const s=state;knownOf(s).then(()=>{if(s===state&&drawn.complaints)render()}).catch(fail)}
 $('results').innerHTML=Api.app&&can('download')&&state.batchId?`<span>${state.leftOut?.length?`<button class="plain" id="leftOpen">${leftText(state.leftOut.length)}</button>`:'Everything in one table'}</span><a class="button" data-file href="${e(Api.resultsUrl(state,'xlsx'))}">Excel</a><a class="button" data-file href="${e(Api.resultsUrl(state,'csv'))}">CSV</a>`:''
 $('empty').hidden=visible.length>0
 const r=caseOf(state.selected)
 $('detail').innerHTML=r?detailHTML(r):'<div class="case"><p>Select a complaint to inspect the evidence.</p></div>'
 if(r){
  if($('review'))$('review').onclick=()=>decide([r.id],'Flagged',$('reason')?.value||'')
  if($('dismiss'))$('dismiss').onclick=()=>decide([r.id],'Dismissed',$('reason')?.value||'')
  $('export').onclick=()=>{const {searchText,...record}=r,d=decisionOf(r);save('kaval-'+r.id.replace(/[^\w-]+/g,'_')+'.json',JSON.stringify({demo:true,ruleVersion:2,record,reason:reasonFor(r),decision:{state:d.state,at:d.at,...(d.reason?{reason:d.reason}:{})}},null,2))}
  $('print').onclick=()=>window.print()
  $('next').onclick=()=>{const i=visible.findIndex(x=>x.id===r.id),n=[...visible.slice(i+1),...visible.slice(0,i+1)].find(x=>x.id!==r.id&&!decisionOf(x));if(n)choose(n.id)}
  const s=state;moneyLine('caseMoney',[r.id],s)
  if(Api.app&&!findList)loadFinds().then(()=>{if(state===s&&s.selected===r.id&&$('caseFinds'))$('caseFinds').innerHTML=foundBeforeHTML(r)}).catch(()=>{})
  if(Api.app)Api.proofs({scope:'case',id:r.id,batch:s.batchId}).then(l=>{if(state===s&&s.selected===r.id&&$('caseProofs'))$('caseProofs').innerHTML=proofsHTML('case',r.id,l,s.batchId)}).catch(()=>{})
  if(Api.app&&s.decisions.get(r.id))Api.evidence(s,r.id).then(ev=>{
   if(state!==s||state.selected!==r.id||!$('log')||!ev.events.length)return
   $('log').hidden=false;$('log').innerHTML='<h3>History</h3><ul class="log">'+ev.events.map(x=>`<li>${e(x.data.state||(KINDONE[x.kind]||x.kind))} <span class="soft">${x.data.by?e(x.data.by)+', ':''}${ist(x.at)}${x.data.reason?' · '+e(x.data.reason):''}</span></li>`).join('')+'</ul>'
  }).catch(()=>{})
 }
 // Rebuilding the page must not lose a keyboard user's place.
 if(fromQueue)focusRow();else if(keep&&view==='complaints'&&$(keep)!==active)($(keep)&&!$(keep).disabled?$(keep):$('detail')).focus?.()
}
function focusRow(){const row=$('queue').querySelector?.('[aria-selected=true]');row?.focus();row?.scrollIntoView({block:'nearest'})}

// ---- Events ----
$('filter').onchange=$('search').oninput=()=>{note('');refilter()}
$('queue').onscroll=()=>{const q=$('queue');if(rowsShown<visible.length&&q.scrollTop+q.clientHeight>q.scrollHeight-900){const from=rowsShown;rowsShown+=ROWS;q.insertAdjacentHTML('beforeend',visible.slice(from,rowsShown).map(rowHTML).join(''))}}
$('results').onclick=ev=>{if(ev.target.id==='leftOpen')showLeft()}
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
 const d=b.dataset
 if(d.mark){const key=b.parentElement.dataset.key;if(d.mark==='edited'||d.mark==='rejected'){marking={what:d.mark,key};render();$('detail').querySelector('form.mark input').focus()}else saveMark({state:d.mark,key},d.mark==='confirmed'?'Confirmed. The groups were worked out again.':'Undone.');return}
 if(d.markStop!==undefined){marking=null;render();return}
 if(d.add!==undefined){marking={what:'added',...takeWords()};if(marking.quote)marking.kind=['upi','phone','domain','telegram'].find(k=>Kaval.readClue(k,marking.quote))||'phone';render();$('detail').querySelector('#addClue [name=value]').focus();return}
 if(d.point!==undefined){askToPoint();return}
 if(d.take){const g=pointed.list[+d.take];marking={what:'added',start:g.start,end:g.end,quote:g.words,value:g.value,kind:g.kind};render();$('detail').querySelector('#addClue [name=value]').focus();return}
 if(b.dataset.siteOpen)return openSite(b.dataset.siteOpen)
 if(d.far)return openFar(d.far,d.farId)
 if(d.remember){marking={what:'remember',key:d.remember};render();$('detail').querySelector('#rememberClue select').focus();return}
 if(d.forget)return rememberClue(d.forget,'clear','')
 if(b.dataset.visit){go('lab');checkSite(addressOf(b.dataset.visit))}
 else if(b.dataset.group){group=b.dataset.group;delete drawn.groups;go('groups')}
 else if(b.id==='notice'){startNotice(state.selected)}
 else if(b.dataset.peer){choose(b.dataset.peer,state.selected);$('detail').focus()}
 else if(b.id==='back'){choose(cameFrom);$('detail').focus()}
 else if(b.id==='more'||b.className==='more'){showAll=true;render()}
 else if(b.id==='undecide'){decide([state.selected],'Reopened')}
}
