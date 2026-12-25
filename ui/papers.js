// Papers: notices and intelligence packages. One person makes a paper and a different person approves it.
// Only then does KAVAL make the files, once, and lock them with fingerprints.
let approvers=null,paperList=null,openRef={notice:'',package:'',request:''},paperData={notice:null,package:null,request:null},packForm={},packResult=null,packTurn=0,fileSaid=''
const PAPER={waiting:['warn','Waiting for approval'],approved:['good','Approved'],returned:['bad','Sent back'],old:['','Made before sign-in']}
const PILE={notice:'Notices',package:'Packages',request:'Requests'},PAPERNAME={notice:'Draft',package:'Package',request:'Request'}
const meter=g=>{const ok=g.items.filter(i=>i.status==='pass').length,n=g.items.length;return `<div class="lock"><b>${ok} of ${n} checks passed</b></div><div class="meter" aria-hidden="true"><i style="width:${ok/n*100}%"></i></div>`}
const itemsHTML=(g,extra=()=>'')=>meter(g)+`<ul class="gates" style="margin-top:14px">${g.items.map(i=>`<li data-check="${e(i.id)}" data-status="${e(i.status)}">${ICON[i.status]}<div><b>${e(i.label)}</b><p>${e(i.reason)}</p>${i.status==='pass'?'':extra(i)}</div></li>`).join('')}</ul>`
const approverSelect=(id,chosen)=>`<label>Who approves it<select id="${id}"><option value="">Choose</option>${(approvers||[]).map(a=>`<option value="${e(a.id)}" ${a.id===chosen?'selected':''}>${e(a.name)}, ${e(a.rank)}</option>`).join('')}</select></label>`
const readApprovers=async()=>{if(Api.app&&!approvers)approvers=await Api.approvers().catch(()=>[])}
const listed=async kind=>(paperList=await Api.papers()).filter(p=>p.kind===kind)
function paperTable(all,kind){
 if(!Api.app||!all.length)return ''
 const mine=p=>p.state==='waiting'&&can('approve')&&p.makerId!==me?.id
 return `<section class="panel"><h2>${PILE[kind]} so far</h2><div class="scroll"><table class="papers"><tr><th>Number</th><th>About</th><th>Made by</th><th>Where it is now</th><th></th></tr>${[...all].sort((a,b)=>mine(b)-mine(a)).slice(0,20).map(p=>`<tr><td class="id">${e(p.ref)}</td><td class="about">${e(p.title)}</td><td>${e(p.maker)}<br><span class="soft">${ist(p.at)}</span></td><td><em class="${PAPER[p.state][0]}">${PAPER[p.state][1]}</em>${p.state==='returned'?`<br><span class="soft">${e(p.note)}</span>`:p.state==='waiting'?`<br><span class="soft">by ${e(p.approver)}</span>`:p.delivered?`<br><b class="clock tiny" data-until="${Date.parse(p.delivered.at)+THREE}">${clockText(leftOf(p))}</b> <span class="soft">for ${e(p.delivered.to)}</span>`:''}</td><td><button data-paper="${e(p.ref)}" class="${mine(p)&&openRef[kind]!==p.ref?'primary':''}" aria-expanded="${openRef[kind]===p.ref}">${openRef[kind]===p.ref?'Close':mine(p)?'Check it':'Open'}</button></td></tr>`).join('')}</table></div></section>`
}
const ZIPS={notice:'Download evidence ZIP',package:'Download package ZIP',request:'Download request ZIP'}
function ticketHTML(p){
 return `<section class="ticket"><div>${p.qr||''}</div><div><h2>${PAPERNAME[p.kind]} ${e(p.ref)} is approved</h2><p>Approved by ${e(p.approver)}${p.decidedAt?' on '+ist(p.decidedAt):''}. ${p.kind==='notice'?'It is still a draft, and KAVAL has not sent it to anyone.':'KAVAL has not sent it to anyone. You hand it over yourself.'}${p.kind==='request'?' The file holds full account numbers, so give it to the bank only.':''} Anyone can check this code under Notices, so an edited copy is easy to spot.</p><p class="code">${e(p.code)}</p>${can('download')?`<div class="actions" style="justify-content:flex-start">${p.kind==='notice'?`<a class="button" data-file data-get="docx" href="${e(Api.paperUrl(p.ref,'docx'))}">Download Word file</a><a class="button" data-file data-get="pdf" href="${e(Api.paperUrl(p.ref,'pdf'))}">Download PDF</a>`:''}${p.state==='approved'?`<a class="button" data-file data-get="zip" href="${e(Api.paperUrl(p.ref,'zip'))}">${ZIPS[p.kind]}</a>`:''}</div>`:'<p class="soft">Your role cannot download files.</p>'}${p.kind==='notice'?handedHTML(p):''}</div><b class="stamp" aria-hidden="true"><span lang="ta">ஒப்புதல்</span>Approved</b></section>`
}
// Handing over happens outside KAVAL. From that moment a platform is expected to act within three hours.
const THREE=3*3600e3,leftOf=p=>Date.parse(p.delivered.at)+THREE-Date.now(),clockText=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return Math.floor(s/3600)+':'+String(Math.floor(s/60)%60).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}
function handedHTML(p){
 if(p.delivered){const ms=leftOf(p);return `<div class="handed"><b class="clock ${ms<=0?'over':''}" data-until="${Date.parse(p.delivered.at)+THREE}">${ms>0?clockText(ms):'Time is over'}</b><p>Handed to <b>${e(p.delivered.to)}</b> by ${e(p.delivered.by)}, ${ist(p.delivered.at)}. Platforms are expected to act within three hours.</p></div>`}
 return p.state==='approved'&&can('notice')&&Api.app?`<form class="handed ask small" id="handForm"><label for="handTo">Who did you hand it to?</label><input id="handTo" autocomplete="off" maxlength="120" placeholder="Grievance officer of the hosting company"><button>Start the three-hour clock</button></form>`:''
}
setInterval(()=>{for(const c of document.querySelectorAll('[data-until]')){const ms=+c.dataset.until-Date.now();c.textContent=ms>0?clockText(ms):'Time is over';c.classList.toggle('over',ms<=0)}},1000)
function insideHTML(p){
 if(p.kind==='notice'){const d=p.details,c=p.capture;return `<dl class="facts two"><div><dt>Web address</dt><dd class="id">${e(d.url)}</dd></div><div><dt>Reason</dt><dd>${e(d.ground)}</dd></div><div><dt>Complaint</dt><dd><button data-case="${e(d.id)}">Read ${e(d.id)}</button></dd></div><div><dt>File number</dt><dd>${e(d.reference)}</dd></div>${c?`<div><dt>Last site check</dt><dd>${e(c.result.title)}, ${ist(c.at)}</dd></div>`:''}</dl>`}
 if(p.kind==='request')return askedHTML(p)
 const c=p.content,d=p.details
 return `<dl class="facts two"><div><dt>For</dt><dd>${e(d.unit)}</dd></div><div><dt>Purpose</dt><dd>${e(d.purpose)}</dd></div><div><dt>Complaints inside</dt><dd>${c.complaints.length}${c.leftOut.length?`, and ${c.leftOut.length} dismissed and left out`:''}</dd></div><div><dt>Complainants' details</dt><dd>${{clues:'Stories left out',hidden:'Own numbers covered',full:'Full stories. Reason: '+e(d.why)}[d.detail]}</dd></div></dl>
 <h3 style="margin-top:14px">Clues inside</h3><div class="scroll"><table><tr><th>Clue</th><th class="num">Complaints</th><th>I4C</th><th>Other sources</th></tr>${c.clues.slice(0,8).map(k=>`<tr><td class="id">${e(tidy(k.value))}</td><td class="num">${k.count}</td><td>${e({'not checked':'Not looked up',confirmed:SAW[k.i4c.outcome],differs:'Answers differ'}[k.i4c.state])}</td><td>${k.says.map(s=>e(s.source+': '+s.says)).join('<br>')||'<span class="soft">Nothing</span>'}</td></tr>`).join('')}</table></div>
 ${c.disagreements.length?`<p style="margin-top:10px"><b>${plural(c.disagreements.length,'disagreement')} listed inside.</b> ${e(list([...new Set(c.disagreements.map(d=>d.about))].slice(0,4).map(tidy)))}.</p>`:''}<h3 style="margin-top:14px">What is not known</h3><ul class="why">${c.unknown.map(u=>`<li>${e(u)}</li>`).join('')}</ul>`
}
function paperHTML(p){
 if(!p)return ''
 if(p.state==='approved'||p.state==='old')return ticketHTML(p)
 const mine=p.makerId===me?.id,sign=can('approve')&&!mine,go=p.checks?.ready&&!p.stale
 return `<section class="panel desk"><p><em class="${PAPER[p.state][0]}">${PAPER[p.state][1]}</em></p><h2>${e(p.ref)}, made by ${e(p.maker)}</h2>
 ${p.state==='returned'?`<p class="answer bad"><b>Sent back by ${e(p.approver)}</b><span>${e(p.note)}</span></p><p>Fix it, then make a new one.</p>`:''}
 <div class="two"><div>${insideHTML(p)}</div>${p.checks?`<div>${p.stale?'<p class="answer bad"><b>Something changed after this was made</b><span>Send it back, so it can be made again with the new facts.</span></p>':''}${itemsHTML(p.checks)}</div>`:''}</div>
 ${p.state!=='waiting'?'':sign?`<form class="sign"><p><b>Read it yourself before you approve.</b> Your name and rank go on it.</p><label>If you send it back, say what to change<input name="note" maxlength="500" autocomplete="off"></label><div class="actions"><button type="button" data-answer="return">Send it back</button><button type="button" class="primary" data-answer="approve" ${go?'':'disabled'}>Approve it</button></div></form>`
 :`<p class="sign">${mine?`Waiting for <b>${e(p.approver)}</b>. You cannot approve your own paper. ${playAs(p.approver,'Practise as')}`:'Only a supervisor can approve it.'}</p>`}</section>`
}
// Click handling shared by the three pages. Returns true when it dealt with the click.
async function paperClick(ev,kind,redrawPage){
 const b=ev.target.closest('button'),box=$('view-'+kind+'s'),onShow=()=>box.querySelector('.desk,.ticket')?.scrollIntoView({block:'nearest'});if(!b)return false
 if(b.dataset.case){openCase(b.dataset.case);return true}
 if(b.dataset.paper){
  const ref=b.dataset.paper,shut=openRef[kind]===ref;openRef[kind]=shut?'':ref;paperData[kind]=null
  try{if(!shut)paperData[kind]=await Api.paper(ref)}catch(err){fail(err)}
  await redrawPage();onShow();return true
 }
 if(b.dataset.answer){
  const say=box.querySelector('form.sign').note.value.trim();$('msg').textContent='';const both=[...box.querySelectorAll('[data-answer]')],was=b.textContent;both.forEach(x=>{x.disabled=true});b.textContent=b.dataset.answer==='approve'?'Making the files...':'Sending it back...'
  try{const p=await Api.decidePaper(paperData[kind],b.dataset.answer,say);paperData[kind]=p.state==='approved'?await Api.paper(p.ref):null;if(!paperData[kind])openRef[kind]='';note(p.state==='approved'?'Approved. The files are made and locked.':'Sent back to '+p.maker+'.')}
  catch(err){fail(err);if(err.status===409){paperData[kind]=await Api.paper(openRef[kind]).catch(()=>null)}else{both.forEach(x=>{x.disabled=false});b.textContent=was;box.querySelector('form.sign')?.note.focus();return true}}
  delete drawn.history;delete drawn.sources;await redrawPage();counts();onShow();return true
 }
 return false
}
// A paper that was open must be read again, because the person or the facts may have changed.
async function refreshOpen(kind,all){if(!openRef[kind])return;if(!all.some(p=>p.ref===openRef[kind])){openRef[kind]='';return}paperData[kind]=await Api.paper(openRef[kind]).catch(()=>null)}

// ---- Packages ----
const DETAIL={clues:['Clues only','Stories are left out. The safest choice.'],hidden:['Stories, with numbers covered',"The complainants' own phone numbers are hidden. Names are not."],full:['Everything','Only when there is a good reason.']}
async function drawPackages(){
 const s=state,box=$('view-packages'),cs=s.campaigns;let all=[]
 if(!box.firstChild)box.innerHTML='<div class="page"><p>Reading the packages</p></div>'
 try{await readApprovers();all=await listed('package');await refreshOpen('package',all)}catch(err){fail(err)}
 if(s!==state)return
 const f=packForm;if(!cs.some(c=>c.id===f.group))f.group=cs.find(c=>c.complaints.every(id=>decisionOf(caseOf(id))))?.id||cs[0]?.id||'';f.detail||='clues'
 const sel=(id,label,opts,cur)=>`<label>${label}<select id="p-${id}"><option value="">Choose</option>${opts.map(([v,t])=>`<option value="${e(v)}" ${v===cur?'selected':''}>${e(t)}</option>`).join('')}</select></label>`
 box.innerHTML=`<div class="page">${openRef.package?paperHTML(paperData.package):''}${cs.length&&can('package')?`<div class="gate"><section class="panel"><h2>Share a linked group with another unit</h2><p>KAVAL puts the facts, the sources, the map and the unanswered questions in one ZIP. You hand it over yourself.</p><div class="fields" id="packForm">
 ${sel('group','Linked group',cs.slice(0,40).map(c=>[c.id,tidy(c.lead)+' ('+plural(c.complaints.length,'complaint')+')']),f.group)}${sel('purpose','Why you are sharing it',Kaval.PURPOSES.map(p=>[p,p]),f.purpose)}<label>Which unit gets it<input id="p-unit" value="${e(f.unit||'')}" maxlength="120" autocomplete="off" placeholder="Cyber Crime Police Station, Salem"></label>
 <fieldset><legend>What about the complainants' details?</legend>${Object.entries(DETAIL).map(([k,[t,h]])=>`<label class="pickone"><input type="radio" name="detail" value="${k}" ${f.detail===k?'checked':''}><span><b>${t}</b><small>${h}</small></span></label>`).join('')}</fieldset>
 <label id="whyBox" ${f.detail==='full'?'':'hidden'}>Why are full stories needed?<input id="p-why" value="${e(f.why||'')}" maxlength="300" autocomplete="off"></label>
 ${Api.app?approverSelect('p-approver',f.approver)+`<div class="actions" style="justify-content:flex-start"><button class="primary" id="sendPack" type="button" disabled>Send for approval</button></div>`:'<p class="soft">You can try the checks here. Making the package needs the KAVAL app, because two people must sign in.</p>'}</div></section>
 <section class="panel" id="packChecks" aria-live="polite">${packResult?itemsHTML(packResult,packFix):'<p>Checking</p>'}</section></div>`:cs.length?'':'<section class="panel"><h2>No linked groups here</h2><p>A package is about a group of linked complaints. This set has none.</p></section>'}
 ${paperTable(all,'package')}
 <section class="panel"><h2>Has this ZIP been changed?</h2><p>If a KAVAL file comes back to you, check it here. KAVAL compares it with its own locked copy and names any file that differs.</p>${Api.app?`<button id="pickZip">Choose a ZIP file</button><input type="file" id="zipFile" accept=".zip" hidden aria-label="ZIP file"><div id="zipOut" role="status">${fileSaid}</div>`:'<p class="soft">This needs the KAVAL app, because the locked copies stay on that computer.</p>'}</section></div>`
 if(cs.length&&can('package'))recheckPack()
}
const packFix=i=>i.id==='decision'?'<button type="button" data-fix="group">Review the group</button>':i.id==='sources'?'<button type="button" data-fix="conflicts">Settle it</button>':''
async function recheckPack(){
 const turn=++packTurn
 try{const g=await Api.checkPackage(state,{group:'',purpose:'',unit:'',detail:'clues',why:'',approver:'',...packForm},await others());if(turn!==packTurn||!$('packChecks'))return;packResult=g;$('packChecks').innerHTML=itemsHTML(g,packFix);if($('sendPack'))$('sendPack').disabled=!g.ready}catch(err){fail(err)}
}
function zipSaid(r){
 const about=r.paper?`<span class="id">${e(r.paper.ref)}</span>, approved by ${e(r.paper.approver)}`:'',name=a=>a.map(e).join(', ')
 return r.result==='same'?`<p class="answer good"><b>Exactly the same</b><span>This is ${about}. Not one letter has changed.</span></p>`
 :r.result==='changed'?`<p class="answer bad"><b>This ZIP was changed</b><span>It says it is ${about}.</span>${r.changed.length?`<span>Different inside: <b>${name(r.changed)}</b></span>`:''}${r.missing.length?`<span>Missing: <b>${name(r.missing)}</b></span>`:''}${r.added.length?`<span>Added: <b>${name(r.added)}</b></span>`:''}</p>`
 :r.result==='repacked'?`<p class="answer warn"><b>Same files, packed again</b><span>Everything inside matches ${about}, but the ZIP itself was made again by someone.</span></p>`
 :'<p class="answer bad"><b>Not from this KAVAL</b><span>KAVAL has no locked copy that matches it. Do not rely on it.</span></p>'
}
{const box=$('view-packages');let wait
box.oninput=box.onchange=async ev=>{
 const t=ev.target
 if(t.id==='zipFile'){if(ev.type!=='change'||!t.files[0])return;try{fileSaid=zipSaid(await Api.checkFile(t.files[0]));$('zipOut').innerHTML=fileSaid}catch(err){fail(err)}t.value='';return}
 const k=t.name==='detail'?'detail':t.id?.startsWith('p-')?t.id.slice(2):'';if(!k)return
 packForm[k]=t.value;if(k==='detail')$('whyBox').hidden=t.value!=='full'
 clearTimeout(wait);wait=setTimeout(recheckPack,180)
}
box.onclick=async ev=>{
 if(await paperClick(ev,'package',drawPackages))return
 const b=ev.target.closest('button');if(!b)return
 if(b.id==='pickZip')$('zipFile').click()
 else if(b.dataset.fix==='group'){group=packForm.group;delete drawn.groups;go('groups')}
 else if(b.dataset.fix==='conflicts'){clashShow='open';clashAt='';delete drawn.conflicts;go('conflicts')}
 else if(b.id==='sendPack'){b.disabled=true;$('msg').textContent='';try{const p=await Api.sendPackage(state,packForm);packForm={};packResult=null;openRef.package=p.ref;note('Sent to '+p.approver+' for approval.');delete drawn.history;delete drawn.sources;await drawPackages();counts();box.querySelector('.desk')?.scrollIntoView({block:'nearest'})}catch(err){fail(err);recheckPack()}}
}
box.onsubmit=ev=>ev.preventDefault()}
