// The full picture of one website, under the answer on "Check a website": how many checks raised a warning, how it takes money,
// who runs it, what kind of site it is, which sites it is tied to, and what changed since the last look.
let pfNow=null,pfTurn=0,pfDraft=null
const LEVEL_TA={low:'குறைவு',medium:'நடுத்தரம்',high:'அதிகம்',critical:'மிக அதிகம்',unknown:'தெரியவில்லை'}
const plateHTML=(s,small)=>`<span class="status s-${e(s.id)}${small?' small':''}" title="${e(s.why||'')}">${e(s.label)}</span>`
const longDay=d=>d?new Date(String(d).slice(0,10)+'T00:00:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',dateStyle:'long'}):''
// A milestone, like the ones beside every road here. The number is a share of checks, never a measure of guilt.
const stoneHTML=p=>`<div class="stone l-${e(p.level)}" role="img" aria-label="${p.percent==null?'Not enough was checked':p.percent+' percent of the checks raised a warning'}. Risk level: ${e(p.levelText)}"><div class="crown"><b>${e(p.levelText)}</b><span lang="ta">${LEVEL_TA[p.level]||''}</span></div><div class="face">${p.percent==null?'<b>?</b>':`<b data-n="${p.percent}">${p.percent}%</b>`}<span>${p.count} of ${p.checks}<br>checks</span></div></div>`
function postsHTML(p){
 const order={yes:0,unknown:1,no:2,na:3};let i=0
 return `<div class="fences">${Object.entries(Kaval.RISK_PARTS).map(([part,name])=>{const f=p.flags.filter(f=>f.part===part).sort((a,b)=>order[a.state]-order[b.state]||b.weight-a.weight),yes=f.filter(f=>f.state==='yes').length,asked=f.filter(f=>['yes','no'].includes(f.state)).length;return `<figure><div class="fence" aria-hidden="true">${f.map(f=>`<i class="${f.state} w${f.weight}" style="--i:${i++}" title="${e(f.label)}"></i>`).join('')}</div><figcaption><b>${e(name)}</b><span>${asked?`${yes} of ${asked} raised a warning`:f.every(x=>x.state==='na')?'Does not apply here':'Not checked'}</span></figcaption></figure>`}).join('')}</div>
 <ul class="fencekey" aria-label="What the posts mean"><li><i class="yes"></i>Raised a warning</li><li><i class="no"></i>Nothing odd</li><li><i class="unknown"></i>Could not be checked</li><li><i class="na"></i>Does not apply</li></ul>`
}
const flagHTML=(f,i,can1)=>`<li data-in style="--i:${Math.min(i,8)}" class="${f.said==='rejected'?'struck':''}"><span class="weight ${HOWBAD[f.weight]?.[0]||'light'}">${plural(f.weight,'point')}</span><div><b>${e(f.label)}</b><p>${e(f.reason)}</p></div>${can1?`<div class="yesno" role="group" aria-label="Is this warning right? ${e(f.label)}"><button data-said="confirmed" data-flag="${e(f.id)}" aria-pressed="${pfDraft.flags[f.id]==='confirmed'}">Right</button><button data-said="rejected" data-flag="${e(f.id)}" aria-pressed="${pfDraft.flags[f.id]==='rejected'}">Wrong</button></div>`:f.said?`<em class="${f.said==='confirmed'?'good':''}">${f.said==='confirmed'?'Confirmed':'Marked wrong'}</em>`:''}</li>`
const quietList=(p,state,title)=>{const f=p.flags.filter(f=>f.state===state);return f.length?`<details class="gapup"><summary>${title(f.length)}</summary><ul class="small-list">${f.map(f=>`<li><b>${e(f.label)}</b> <span>${e(f.reason)}</span></li>`).join('')}</ul></details>`:''}
const stoneBox=p=>`<section class="milestone"><div class="mstop">${stoneHTML(p)}<div><h2>${p.percent==null?'Too little could be checked.':p.count?`${plural(p.count,'check')} raised a warning.`:'No check raised a warning.'}</h2><p>KAVAL asked ${plural(p.checks+p.unknown,'question')} about this site and could answer ${p.checks}. Stronger checks count more, so this is ${p.points} of ${p.most} points.${p.raised?' '+e(p.raised):''}</p>${p.finds?.length?`<p>Found on patrol: ${p.finds.map(f=>`<b title="${e(f.label)}, kept by ${e(f.by)}">${e(f.number)}</b>`).join(', ')}</p>`:''}<p class="notguilt">${e(p.note)}</p>${p.settings?`<p class="soft">${p.settings.version>1?`Worked out with version ${p.settings.version} of the red flags, saved on ${longDay(p.settings.at)}.`:'Worked out with KAVAL’s own red flags.'}</p>`:''}${postsHTML(p)}</div></div></section>`
// Puts the parts in two columns of about the same length, in their usual order.
function flagSides(yes){
 const parts=Object.keys(Kaval.RISK_PARTS).map(k=>[k,yes.filter(f=>f.part===k).sort((a,b)=>b.weight-a.weight)]).filter(x=>x[1].length),long=l=>l.reduce((n,x)=>n+x[1].length+1,0)
 let best=null;for(let m=1;m<1<<parts.length;m++){const a=parts.filter((_,i)=>m>>i&1),b=parts.filter((_,i)=>!(m>>i&1)),d=Math.abs(long(a)-long(b));if(m&1&&(!best||d<best.d))best={d,sides:[a,b]}}
 return best?best.sides.filter(s=>s.length):[]
}
function flagsHTML(p){
 const yes=p.flags.filter(f=>f.state==='yes'),may=can('decide')&&p.opened
 return `${yes.length?`<section class="panel" id="jFlags"><h2>The red flags, one by one</h2><p>${may?'Say which ones are right. Your answers are saved with your decision below.':'An officer can confirm or reject each one.'}</p><div class="flagcols">${flagSides(yes).map(side=>`<div>${side.map(([part,f])=>`<h3>${e(Kaval.RISK_PARTS[part])}</h3><ul class="reasons flags">${f.map((f,i)=>flagHTML(f,i,may)).join('')}</ul>`).join('')}</div>`).join('')}</div>${quietList(p,'no',n=>`${plural(n,'check')} found nothing odd`)}${quietList(p,'unknown',n=>`${plural(n,'check')} could not be done. Unknown is never counted as clean`)}</section>`:''}`
}
const rowsHTML=r=>`<dl class="sheet">${r.filter(x=>x[1]).map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`
// The picture of each payment code is kept as evidence of its own.
const codesHTML=m=>{const l=m.codes.map(q=>[q,Api.shot({sha256:q.shot})]).filter(x=>x[1]);return l.length?`<div class="codepics">${l.map(([q,src])=>`<figure><img src="${e(src)}" alt="QR code from the page" loading="lazy"><figcaption>${q.id?`Pays <span class="id">${e(q.id)}</span>${q.name?', '+e(q.name):''}`:q.says?`Says <span class="id">${e(cut(q.says,70))}</span>`:'KAVAL could not read this code'}</figcaption></figure>`).join('')}</div>`:''}
function moneyHTML(p){
 const m=p.payment;if(!m.seen)return `<section class="panel"><h2>How it takes money</h2><p>${p.live&&p.checks>15?'The page that was opened shows no way to pay. Other pages were not visited.':'Not known, because the page could not be read.'}</p></section>`
 const ids=[...m.upi.map(u=>`<span class="id">${e(u.id)}</span>`),...m.accounts.map(a=>`<span class="id">${e(a)}</span>`),...m.wallets.map(a=>`<span class="id">${e(a)}</span>`)],tone=v=>v==='Yes'?`<em class="bad">Yes</em>`:v==='No'?'<em>No</em>':v?`<em class="warn">${e(v)}</em>`:''
 return `<section class="panel money" id="jMoney"><div class="phead"><h2>How it takes money</h2>${m.percent==null?'':`<p class="pct"><b data-n="${m.percent}">${m.percent}%</b><span>${m.flags} of ${m.checks} payment checks</span></p>`}</div><ul class="ways">${m.modes.map(x=>`<li><b>${e(x.label)}</b><span>${e(x.how)}</span></li>`).join('')}</ul>
 ${rowsHTML([['Where the money goes',ids.join('<br>')],['Who gets it',m.names.length?m.names.map(n=>`${e(n.name)} <span class="soft">from ${e(n.from)}</span>`).join('<br>'):'<em class="warn">Not visible</em>'],['Payment company',m.gateway==='Identified'?`${e(m.gatewayName)} <span class="soft id">${e(m.gatewayDomain)}</span>`:m.gateway==='Not identified'?`<em class="warn">Not identified</em> <span class="id">${e(m.gatewayDomain)}</span>`:e(m.gateway)],['Hard to trace',tone(m.anonymous)],['Looks suspicious',tone(m.suspicious)],['Company not approved',tone(m.unauthorised)],['Officer’s answer',`<em class="${m.checked==='Confirmed'?'good':''}">${e(m.checked)}</em>`]])}${codesHTML(m)}<p class="soft gapup">KAVAL only reads what the page shows. It never pays and never types anything.</p></section>`
}
function whoHTML(p){
 const a=p.about,mail=x=>x?`<span class="id">${e(x)}</span> <button class="plain" data-copy="${e(x)}">Copy</button>`:'',ids=l=>(l||[]).map(x=>`<span class="id">${e(x)}</span>`).join('<br>'),c=a.cert
 if(!a.registrar&&!a.ips?.length&&!p.age?.on)return `<section class="panel"><h2>Who registered and hosts it</h2><p>${p.opened?'The public registers gave no answer for this site.':'KAVAL asks the public registers when the site is opened.'}</p></section>`
 return `<section class="panel" id="jWho"><h2>Who registered and hosts it</h2>${a.invented?'<p>These details are invented for practice.</p>':''}${rowsHTML([['Registered on',p.age?.on?`${longDay(p.age.on)} <span class="soft">${plural(p.age.days,'day')} ago</span>`:''],['Registered through',e(a.registrar)],['Owner in the register',a.registrant?e(a.registrant):a.private?'Not shown':''],['Status in the register',e((a.state||[]).join(', '))],['Runs out on',a.expires?longDay(a.expires)+(a.expired?' <em class="bad">Expired</em>':''):''],['Name servers',ids(a.ns)],['Mail servers',a.mx?.length?ids(a.mx):'None found'],['Server address',ids(a.ips)],['Hosting company',e(a.hosting||a.network)+(a.country?` <span class="soft">${e(a.country)}</span>`:'')],['Network',a.asn?`<span class="id">${e(a.asn)}</span> <span class="soft">${e(a.network)}</span>`:''],['Stands in front of it',a.cdn?`${e(a.cdn)} <span class="soft">The real server is hidden behind it.</span>`:''],['Certificate',c?`${e(c.issuer||'Unknown signer')}${c.until?`<br><span class="soft">good until ${longDay(c.until)}</span>`:''}<br><span class="id soft">${e(c.sha256.slice(0,24))}…</span>`:''],['Report abuse to',[mail(a.abuse),mail(a.hostAbuse!==a.abuse?a.hostAbuse:'')].filter(Boolean).join('<br>')],['Legal contact',mail(a.contact)]])}${a.missing?.length?`<p class="soft gapup">No answer about: ${e(a.missing.join(', ').toLowerCase())}.</p>`:''}</section>`
}
// ---- The officer's answer. The suggestion stays on the page beside it. ----
const SAYS=[['accepted','I agree','The suggested kind is right.'],['changed','Another kind','I choose the kind myself.'],['examine','Needs a further look','Not decided yet.'],['rejected','The suggestion is wrong','But I choose no other kind.'],['benign','It is genuine','This was a false alarm.']]
function kindHTML(p){
 const t=p.type,r=p.review,may=can('decide')&&p.opened,d=pfDraft,said=r&&SAYS.find(s=>s[0]===r.answer)
 return `<section class="panel kind" id="jKind"><h2>${t.id?e(t.label):'No suspicious kind fits'}</h2><p>${t.id==='genuine'?'KAVAL knows who owns this address.':`A suggestion by fixed rules. KAVAL is ${({High:'quite sure',Medium:'fairly sure',Low:'not sure'})[t.sure]}.`}${t.second?` It could also be: ${e(t.second.label.toLowerCase())}.`:''}${p.fraud.label?` Kind of scam: ${e(p.fraud.label.toLowerCase())}. ${e(p.fraud.why)}.`:''}</p>${t.why.length?`<ul class="why">${t.why.map(w=>`<li>${e(w)}.</li>`.replace('..','.')).join('')}</ul>`:''}
 <div class="answer ${p.checked==='Confirmed'?'warn':p.checked==='Rejected'?'good':''}"><b>${r?`${e(said[1])}${p.saidType&&r.answer==='changed'?': '+e(p.saidType.label):''}`:'No officer has answered yet'}</b><span>${r?`${e(r.by)}, ${ist(r.at)}.${r.remarks?` “${e(r.remarks)}”`:''}`:'Next step: '+e(p.action.why)}</span>${r?.stale?.length?`<span class="red">The site changed after this answer: ${e(r.stale.join(', ').toLowerCase())}. Please look again.</span>`:''}${r?`<span>Next step: <b class="inline">${e(p.action.id)}</b>. ${e(p.action.why)}</span>`:''}</div>
 ${may?`<form id="pfForm"><h3>${r?'Change the answer':'Your answer'}</h3><div class="picks" role="radiogroup" aria-label="Your answer">${SAYS.filter(s=>s[0]!=='accepted'||t.id&&t.id!=='genuine').map(([id,l,why])=>`<label><input type="radio" name="answer" value="${id}" ${d.answer===id?'checked':''}><span><b>${l}</b><small>${why}</small></span></label>`).join('')}</div>
 <label class="block" id="pfTypeBox" ${d.answer==='changed'?'':'hidden'}>Kind of website<select name="type"><option value="">Choose one</option>${(p.choices||[]).filter(c=>c.id!=='genuine').map(c=>`<option value="${e(c.id)}" ${d.type===c.id?'selected':''}>${e(c.label)}${c.own?' (your own)':''}</option>`).join('')}</select></label>
 ${p.payment.seen?`<label class="block">The payment details<select name="payment">${[['Pending','Not checked yet'],['Confirmed','Confirmed as suspicious'],['Rejected','Nothing wrong with them']].map(([v,l])=>`<option value="${v}" ${d.payment===v?'selected':''}>${l}</option>`).join('')}</select></label>`:''}
 <label class="block">Remarks${d.answer==='accepted'?' (if you like)':''}<textarea name="remarks" rows="2" maxlength="1000" placeholder="Why, in a few words">${e(d.remarks)}</textarea></label><div class="acts"><button class="primary" ${d.answer?'':'disabled'}>Save my answer</button><span class="soft">The screenshot, its fingerprint and the date are saved with it.</span></div></form>`:p.opened?'<p class="soft">Your role can read this but not answer.</p>':'<p class="soft">Check the website first. Then you can answer.</p>'}</section>`
}
// ---- Sites it is tied to ----
function tiesHTML(p){
 const l=p.links.slice(0,7);if(!l.length)return `<section class="panel"><h2>Connected websites</h2><p>${p.opened?'No other site that KAVAL has checked shares a server, certificate, payment ID or phone number with this one.':'Nothing to compare until the site is opened.'}</p>${tieCutHTML(p)}</section>`
 const slim=innerWidth<640,W=slim?340:640,row=slim?66:58,H=Math.max(150,l.length*row+10),x0=slim?70:150,x1=slim?150:330
 return `<section class="panel" id="jTies"><h2>Connected websites</h2><p>What these sites share. Press one to open it. A shared server alone is only a hint.</p><svg class="ties" viewBox="0 0 ${W} ${H}" role="group" aria-label="${plural(l.length,'connected website')}">${l.map((k,i)=>{const y=(i+.5)*H/l.length;return `<path pathLength="1" class="${k.strong?'strong':''}" style="--i:${i}" d="M${x0} ${H/2}C${(x0+x1)/2} ${H/2} ${(x0+x1)/2} ${y} ${x1} ${y}"/>`}).join('')}<g class="me"><circle cx="${x0-(slim?24:36)}" cy="${H/2}" r="${slim?26:38}"/><text x="${x0-(slim?24:36)}" y="${H/2+5}" text-anchor="middle">This site</text></g>${l.map((k,i)=>{const y=(i+.5)*H/l.length;return `<g class="tie" tabindex="0" role="button" data-site-open="${e(k.host)}" aria-label="Open ${e(k.host)}. ${e(k.why.map(w=>w.label+' '+w.value).join('. '))}"><circle cx="${x1}" cy="${y}" r="6"/><rect x="${x1}" y="${y-22}" width="${W-x1}" height="44" fill="transparent"/><text class="t" x="${x1+15}" y="${y-3}">${e(cut(k.host,slim?22:34))}</text><text x="${x1+15}" y="${y+15}">${e(cut(k.why.map(w=>w.label).join(', '),slim?30:44))}</text><title>${e(k.why.map(w=>w.label+': '+w.value).join('\n'))}</title></g>`}).join('')}</svg>${p.links.length>7?`<p class="soft">And ${p.links.length-7} more.</p>`:''}${tieCutHTML(p)}</section>`
}
// ---- Changes, and looking again on a timer ----
const everyText=m=>m<60?`every ${m===1?'minute':m+' minutes'}`:m===60?'every hour':m===1440?'once a day':`every ${Math.round(m/60)} hours`
const soon=s=>s>5400?`in about ${Math.round(s/3600)} hours`:s>90?`in about ${Math.round(s/60)} minutes`:s>20?'in about a minute':'now'
const changeHTML=c=>`<li class="${c.big?'big':''}"><b>${e(c.label)}</b>${c.from?`<s>${e(c.from)}</s>`:''}<span>${e(c.to)}</span></li>`
function watchHTML(p){
 const w=p.watch,on=w?.state==='on',looks=p.looks||[]
 const past=p.history?.length?`<ol class="looks">${p.history.slice(0,8).map(h=>`<li><time>${ist(h.at)}${h.timed?' <em>Timed</em>':''}</time>${h.changes.length?`<ul class="changes">${h.changes.map(changeHTML).join('')}</ul>`:'<p>Nothing changed.</p>'}</li>`).join('')}${looks[0]?`<li><time>${ist(looks[0].at)}</time><p>First look.</p></li>`:''}</ol>`:`<p>${looks.length?'KAVAL has looked at it once. The next look will be compared with this one.':'KAVAL has not looked at it yet.'}</p>`
 const form=!Api.app?'<p class="soft gapup">Timed looks need the KAVAL app.</p>':!p.opened||!can('lab')?'':on?`<div class="answer good"><b><i class="lamp now"></i> KAVAL looks again ${everyText(w.every)}</b><span>Until ${ist(w.until)}. Next look ${soon(w.in)}.${w.looks?` ${plural(w.looks,'look')} so far. ${e(w.note||'')}`:''}</span><span>It runs only while KAVAL is open.</span><div class="acts"><button id="pfStop">Stop watching</button></div></div>`
 :`<form id="pfWatch" class="watchform"><h3>Look again on a timer</h3><div class="acts"><label>How often <select name="every">${(p.practice?[[1,'Every minute'],[5,'Every 5 minutes'],[60,'Every hour']]:[[60,'Every hour'],[360,'Every 6 hours'],[1440,'Once a day']]).map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}</select></label><label>For how long <select name="days">${[[1,'1 day'],[3,'3 days'],[7,'7 days'],[30,'30 days']].map(([v,l])=>`<option value="${v}" ${v===7?'selected':''}>${l}</option>`).join('')}</select></label><button>Watch this site</button></div>${p.practice?'':'<label class="agree"><input type="checkbox" name="yes"> Yes, KAVAL may open this real website by itself until then. The site can see this computer’s internet address each time.</label>'}</form>${w?.why?`<p class="soft">Last time it ended because: ${e(w.why)}.</p>`:''}`
 return `<section class="panel" id="jTime"><h2>What changed over time</h2>${past}${Api.app&&p.history?.length&&can('download')?`<p class="acts"><a class="button" data-file href="${e(Api.changesUrl('xlsx',p.host))}">Excel</a><a class="button" data-file href="${e(Api.changesUrl('csv',p.host))}">CSV</a></p>`:''}${form}</section>`
}
function listsHTML(p){
 const b=p.blacklist;return `<section class="panel"><h2>${b.id==='confirmed'?'On a blacklist':b.id==='reported'?'Reported before':b.id==='suspected'?'Only suspected':b.id==='none'?'Not on any list':'No list to compare with'}</h2><p>${e(b.text)}</p>${b.entries.length?`<div class="scroll"><table><tr><th>List</th><th>Says</th><th>Date</th><th>Why</th><th>How reliable</th></tr>${b.entries.map(x=>`<tr><td>${e(x.source)}<br><span class="soft id">${e(x.ref)}</span></td><td>${e(x.says)}</td><td>${e(longDay(x.on)||'Not given')}</td><td>${e(x.reason||'Not given')}</td><td>${e(x.trust||'Not given')}</td></tr>`).join('')}</table></div>`:''}
 ${rowsHTML([['Complaints that name it',p.complaints.length?p.complaints.slice(0,8).map(c=>state.data.some(r=>r.id===c.id)?`<button class="plain" data-case="${e(c.id)}">${e(c.id)}</button>`:e(c.id)).join(' ')+(p.complaints.length>8?` and ${p.complaints.length-8} more`:''):'None'],['Notices from this office',p.internal.length?p.internal.map(i=>`${e(i.ref)}, ${longDay(i.at)}`).join('<br>'):'None'],['Its payment ID elsewhere',p.repeats.map(r=>`<span class="id">${e(r.value)}</span> <span class="soft">${[r.complaints?plural(r.complaints,'complaint'):'',...r.sites.slice(0,3)].filter(Boolean).map(e).join(', ')}</span>`).join('<br>')],['Connected sites on a list',b.related.map(r=>`<span class="id">${e(r.host)}</span>`).join('<br>')]])}</section>`
}
const JUMPS=[['jWhy','Why'],['jFlags','Red flags'],['jKind','Kind of site'],['jMoney','Money'],['jWho','Who runs it'],['jTime','Changes'],['jTies','Connected']]
const topHTML=p=>`<div class="statusrow">${plateHTML(p.status)}${p.status.also.map(s=>plateHTML(s,true)).join('')}<p>${e(p.status.why)}</p></div>${stoneBox(p)}`
const moreHTML=p=>`${flagsHTML(p)}<div class="two">${kindHTML(p)}<div class="stack">${moneyHTML(p)}${listsHTML(p)}</div></div><div class="two"><div class="stack">${whoHTML(p)}${p.opened?proofsHTML('site',p.host,p.proofs||[]):''}</div><div class="stack">${watchHTML(p)}${tiesHTML(p)}</div></div>`
function showMore(still=false){
 const top=$('siteTop'),box=$('siteMore');if(!box||!pfNow)return
 top.classList.toggle('still',still);top.innerHTML=topHTML(pfNow);box.classList.toggle('still',still);box.innerHTML=moreHTML(pfNow);jumpBar()
}
// A short row of links that stays in sight, because this page is long.
function jumpBar(){const j=$('siteJump');if(j)j.innerHTML=JUMPS.filter(([id])=>$(id)).map(([id,t])=>`<button data-jump="${id}">${t}</button>`).join('')}
// What an officer has picked and typed stays when the page loads again. It starts fresh when the suggestion, the check or the saved answer is a different one.
const draftOf=p=>{const at=[p.host,p.id,p.review?.version||0,p.type.id,p.verdict.id].join('|');return pfDraft?.at===at?pfDraft:{...freshDraft(p),at}}
const freshDraft=p=>({answer:'',type:'',payment:p.payment.checked,remarks:'',flags:Object.fromEntries(p.flags.filter(f=>f.said).map(f=>[f.id,f.said]))})
async function loadMore(host,still){
 const turn=++pfTurn;if(pfNow?.host!==host)pfNow=null
 if(labCapture?.only&&siteList&&!siteList.sites.some(s=>s.host===host)){$('siteMore').innerHTML='';return}
 try{const p=await Api.site(state,host);if(turn!==pfTurn)return;pfNow=p;pfDraft=draftOf(p);if(labCapture&&!labCapture.only&&p.verdict.id!==judgedOf(labCapture).verdict&&$('verdict')?.dataset.verdict!==p.verdict.id)showResult(true);showMore(still)}
 catch(err){if(turn===pfTurn&&$('siteMore'))$('siteMore').innerHTML=`<section class="panel"><p>The full picture could not be made. ${e(err.message)}</p></section>`}
}
// Opens a site from any other page: the last check if there is one, else the address is ready to be checked.
async function openSite(host){
 go('lab');++labTurn;labBusy='';labForm=null;labAsk='';labJob=null
 const c=(await Api.capturesOf(host).catch(()=>[]))[0];labUrl=c?c.url:addressOf(host);labCapture=c||null;if(c)pfNow=null;drawLab()
 if(!c){labCapture={only:true,url:labUrl,host,judged:Kaval.judgeSite({url:labUrl})};drawLab()}
}
function putSite(p){pfNow=p;pfDraft=draftOf(p);showMore(true);for(const v of ['sites','notices','history','conflicts'])delete drawn[v];siteCount()}
{const box=$('view-lab'),put=putSite
box.addEventListener('click',async ev=>{
 const b=ev.target.closest('button'),s=ev.target.closest('[data-site-open]');if(s)return openSite(s.dataset.siteOpen);if(!b)return
 if(b.dataset.jump)$(b.dataset.jump).scrollIntoView({behavior:calm()?'auto':'smooth',block:'start'})
 else if(b.dataset.said){const f=pfDraft.flags;f[b.dataset.flag]===b.dataset.said?delete f[b.dataset.flag]:f[b.dataset.flag]=b.dataset.said;b.parentElement.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',f[b.dataset.flag]===x.dataset.said))}
 else if(b.dataset.copy)navigator.clipboard?.writeText(b.dataset.copy).then(()=>{b.textContent='Copied';setTimeout(()=>{b.textContent='Copy'},1500)}).catch(()=>{})
 else if(b.id==='pfStop'){b.disabled=true;Api.unwatchSite(pfNow.host).then(p=>{put(p);note('KAVAL no longer looks at '+p.host+' by itself.')}).catch(fail)}
})
box.addEventListener('keydown',ev=>{const s=ev.target.closest?.('[data-site-open]');if(s&&(ev.key==='Enter'||ev.key===' ')){ev.preventDefault();openSite(s.dataset.siteOpen)}})
box.addEventListener('input',ev=>{
 const f=ev.target.closest('#pfForm');if(!f)return
 pfDraft[ev.target.name]=ev.target.value
 if(ev.target.name==='answer'){$('pfTypeBox').hidden=pfDraft.answer!=='changed';f.querySelector('.primary').disabled=false}
})
box.addEventListener('submit',async ev=>{
 const f=ev.target;if(f.id!=='pfForm'&&f.id!=='pfWatch')return
 ev.preventDefault();ev.stopImmediatePropagation();$('msg').textContent='';const b=f.querySelector('button.primary,button:not([type])');b.disabled=true
 try{
  if(f.id==='pfForm'){const p=await Api.reviewSite(state,pfNow.host,{answer:pfDraft.answer,type:pfDraft.type,payment:pfDraft.payment,remarks:pfDraft.remarks,flags:pfDraft.flags,expectedVersion:pfNow.review?.version||0});pfDraft=null;put(p);note(Api.app?'Your answer is saved.':'Your answer is kept until you close this page.')}
  else{const p=await Api.watchSite(pfNow.host,{url:pfNow.url,every:+f.every.value,days:+f.days.value,yes:!!f.yes?.checked});put(p);note('KAVAL looks at '+p.host+' '+everyText(p.watch.every)+' while it is open.')}
 }catch(err){fail(err);b.disabled=false;if(err.status===409)loadMore(pfNow.host,true)}
},true)}
// While a site is watched and on the screen, the page follows along quietly.
setInterval(()=>{if(Api.app&&view==='lab'&&!document.hidden&&pfNow?.watch?.state==='on'&&$('siteMore')?.firstChild&&!$('siteMore').contains(document.activeElement)&&!pfDraft?.answer){const h=pfNow.host,n=pfNow.watch.looks;Api.site(state,h).then(p=>{if(pfNow?.host!==h)return;const moved=p.watch?.looks!==n||p.watch?.state!=='on';pfNow=p;if(moved){pfDraft=draftOf(p);showMore(true);siteCount()}}).catch(()=>{})}},8000)
