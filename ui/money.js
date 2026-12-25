// Money trail: which payment IDs pay into one bank account, and where the money went next.
// KAVAL has no link to any bank. It reads the answer an officer brings and covers all but the last four digits of an account number.
let moneyAt='',wholeNow=null,wholeOpen=false,wholeTimer=0,moneyJob=false
const SURE={bank:['good','Bank confirmed'],old:['warn','Check again'],settled:['good','An officer settled it']}
const HIDE_AFTER=60
const rs=p=>Kaval.rupees(p),fullDay=d=>day(d)+' '+d.slice(0,4),lastFour=n=>e(n.replace(/^\w+ /,''))
const moneyOf=(s=state)=>s.money||=Api.accounts(s).catch(err=>{s.money=null;throw err})
const bankOf=a=>a.bank||(a.code?'Bank code '+a.code:'Bank not named')
const signOf=a=>`${e(bankOf(a))} <span class="digits">${lastFour(a.name)}</span>`
const idTicket=(v,n,cls='')=>`<span class="ticketchip ${cls}" data-chip="${e(v)}"><b>${e(v)}</b>${n>1?`<i title="${plural(n,'complaint')}">${n}</i>`:''}</span>`

// ---- The board: every payment ID is a ticket, and every account is a bay ----
function bayHTML(a){
 const next=!a.ids.length,cls=a.apart?'service':next?'next':'',sub=a.apart?'Payment service. Joins nothing.':next?`${rs(a.feeds.reduce((n,f)=>n+f.paise,0))} from ${plural(a.feeds.length,'account')}`:plural(a.complaints.length,'complaint')+(a.districts.length>1?', '+a.districts.length+' districts':'')
 return `<button class="bay ${cls}" data-account="${e(a.id)}" aria-pressed="${a.id===moneyAt}"><span class="bayname">${signOf(a)}</span><small>${e(sub)}</small><span class="tickets">${a.ids.slice(0,12).map(i=>idTicket(i.value,i.complaints.length,i.level)).join('')}${a.ids.length>12?`<small>and ${a.ids.length-12} more</small>`:''}</span></button>`
}
function boardHead(m,a){
 const n=m.counts.ids,best=a&&!a.apart&&a.parts>1&&a.ids.length>1?a:null
 if(!n)return ['No payment IDs.','Nothing to follow yet.','No complaint in this set names a payment ID, so there is nothing to ask a bank about.']
 if(!m.accounts.length&&!m.split.length)return [plural(n,'payment ID')+'.',n===1?'Which account?':'Which accounts?','Two IDs that look nothing alike can fill the same bank account. A complaint cannot show that. Only a bank can, so KAVAL reads the answer you bring.']
 if(!best)return [m.counts.answered+' of '+plural(n,'ID')+'.','Answered.','No two complaints lead to the same account so far. The rest still need an answer.']
 const alone=!best.groups.length
 return [plural(best.ids.length,'payment ID')+'.','One bank account.',alone?`KAVAL had found nothing in common between these ${best.complaints.length} complaints. The bank's answer shows that all the money went to one place.`:`${list([...best.groups.slice(0,2).map(g=>plural(g.n,'complaint')+' from the linked group '+tidy(g.lead)),...(best.alone.length?[plural(best.alone.length,'complaint')+' that stood alone']:[])])} lead to the same place.`]
}
function yardHTML(m){
 const own=m.accounts.filter(a=>a.ids.length&&!a.apart),rest=m.accounts.filter(a=>!a.ids.length),service=m.accounts.filter(a=>a.apart),any=m.accounts.length||m.split.length,a=own.find(x=>x.id===moneyAt)||own[0],[big,sun,say]=boardHead(m,a),give=can('source')
 const acts=!m.counts.ids?'':!Api.app?any?'<button class="again" id="moneyReset">Take the answer away</button>':'<button class="go" id="moneyPlay">Bring in the practice answer</button>':!give?any?'':'<p class="soft">An officer can bring in a bank\'s answer here.</p>':any?'<button class="again" id="moneyPick">Add another answer</button>':'<button class="go" id="moneyPick">Choose the bank\'s answer</button><button class="again" id="moneyPlay">Use the practice answer</button>'
 return `<section class="yard" data-light><div class="yardtop"><div class="yardtext"><h2>${e(big)} <span class="sun">${e(sun)}</span></h2><p>${e(say)}</p><div class="acts">${acts}</div></div>${m.counts.ids?`<div class="yardcount"><b>${m.counts.answered}<span> of ${m.counts.ids}</span></b><small>payment IDs answered by a bank</small></div>`:''}</div>
 <div class="bays">${own.slice(0,12).map(bayHTML).join('')}${m.split.map(s=>`<div class="bay split"><span class="bayname">Two answers</span><small>${e(list(s.names))}</small><span class="tickets">${idTicket(s.value,s.complaints.length,'old')}</span></div>`).join('')}${rest.slice(0,6).map(bayHTML).join('')}${service.slice(0,4).map(bayHTML).join('')}${m.open.length?`<div class="bay open"><span class="bayname">No answer yet</span><small>${plural(m.open.length,'payment ID')}</small><span class="tickets">${m.open.slice(0,40).map(o=>idTicket(o.value,o.complaints.length)).join('')}${m.open.length>40?`<small>and ${m.open.length-40} more</small>`:''}</span></div>`:''}</div></section>`
}

// ---- One account: who paid, through which ID, and where the money went ----
const partsOf=a=>[...a.groups.map(g=>({key:g.id,big:g.n,name:tidy(g.lead),sub:plural(g.n,'complaint')+', already linked',group:g.id,has:i=>i.complaints.some(id=>caseOf(id)?.campaign===g.id)})),...a.alone.map(id=>({key:id,name:id,sub:caseOf(id)?.district||'',one:id,direct:a.direct.includes(id),has:i=>i.complaints.includes(id)}))]
const nextOf=a=>a.to.length?a.to.slice(0,5):[]
function trailHTML(a){
 if(innerWidth<760)return trailList(a)
 const from=a.ids.length||a.direct.length?partsOf(a).slice(0,14):a.feeds.map(f=>({key:f.id,name:f.name,sub:rs(f.paise)+' in '+plural(f.n,'payment'),account:f.id})),ids=a.ids.slice(0,10),to=nextOf(a),wait=!a.money,W=1160,H=Math.max(from.length*42,ids.length*50,to.length*70,176)+16,y=(i,n)=>Math.round((i+.5)*H/n),mid=Math.round(H/2)
 const xL=238,xI=[330,574],xA=[676,892],xR=[982,W-2],bend=(x1,y1,x2,y2)=>`M${x1} ${y1.toFixed(1)}C${(x1+x2)/2} ${y1.toFixed(1)} ${(x1+x2)/2} ${y2.toFixed(1)} ${x2} ${y2.toFixed(1)}`,land=(i,n)=>mid+(n>1?(i/(n-1)-.5)*56:0)
 const lines=[]
 from.forEach((p,i)=>{const at=y(i,from.length);if(!ids.length||p.direct&&!ids.some(p.has)){lines.push(`<path pathLength="1" class="late" data-from="${i}" d="${bend(xL+12,at,xA[0],land(i,from.length))}"/>`);return}ids.forEach((d,k)=>{if(p.has(d))lines.push(`<path pathLength="1" data-from="${i}" data-id="${k}" d="${bend(xL+12,at,xI[0],y(k,ids.length))}"/>`)})})
 ids.forEach((d,k)=>lines.push(`<path pathLength="1" class="late ${d.level}" data-id="${k}" d="${bend(xI[1],y(k,ids.length),xA[0],land(k,ids.length))}"/>`))
 const all=a.money?.in||1
 to.forEach((t,k)=>lines.push(`<path class="flowing" data-to="${k}" style="stroke-width:${(3+t.paise/all*13).toFixed(1)}" d="${bend(xA[1],land(k,to.length),xR[0],y(k,to.length))}"/>`))
 return `<div class="trail"><svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${e(trailWords(a))}">${lines.join('')}
 ${from.map((p,i)=>`<g class="start" tabindex="0" role="button" data-from="${i}" ${p.one?`data-case="${e(p.one)}"`:p.group?`data-group="${e(p.group)}"`:`data-account="${e(p.account)}"`} aria-label="${e('Open '+p.name+', '+p.sub)}"><rect x="0" y="${y(i,from.length)-19}" width="${xL+18}" height="38" fill="transparent"/><circle cx="${xL}" cy="${y(i,from.length)}" r="${p.big?15:7}"/>${p.big?`<text class="n" x="${xL}" y="${y(i,from.length)+5}" text-anchor="middle">${p.big}</text>`:''}<text x="${xL-(p.big?24:16)}" y="${y(i,from.length)-1}" text-anchor="end">${e(cut(p.name,26))}</text><text class="s" x="${xL-(p.big?24:16)}" y="${y(i,from.length)+15}" text-anchor="end">${e(cut(p.sub,30))}</text></g>`).join('')}
 ${ids.map((d,k)=>`<g class="pid ${d.level}" data-id="${k}"><rect x="${xI[0]}" y="${y(k,ids.length)-18}" width="${xI[1]-xI[0]}" height="36" rx="8"/><text x="${(xI[0]+xI[1])/2}" y="${y(k,ids.length)+5}" text-anchor="middle">${e(cut(d.value,28))}</text><title>${e(d.value)}. ${SURE[d.settled?'settled':d.level][1]}</title></g>`).join('')}
 <g class="plate"><rect x="${xA[0]}" y="${mid-58}" width="${xA[1]-xA[0]}" height="116" rx="13"/><rect class="edge" x="${xA[0]+5}" y="${mid-53}" width="${xA[1]-xA[0]-10}" height="106" rx="9"/><text class="b" x="${(xA[0]+xA[1])/2}" y="${mid-22}" text-anchor="middle">${e(cut(bankOf(a),26))}</text><text class="d" x="${(xA[0]+xA[1])/2}" y="${mid+20}" text-anchor="middle">${lastFour(a.name)}</text><text class="b" x="${(xA[0]+xA[1])/2}" y="${mid+42}" text-anchor="middle">${a.money?e(rs(a.money.in))+' came in':a.feeds.length?e(rs(a.feeds.reduce((n,f)=>n+f.paise,0)))+' came in':e(plural(a.complaints.length,'complaint'))}</text></g>
 ${to.map((t,k)=>{const h=y(k,to.length),open=t.id!=='cash'&&t.id!=='unknown';return `<g class="end ${open?'':'cash'}" data-to="${k}" ${open?`tabindex="0" role="button" data-account="${e(t.id)}" aria-label="${e('Open account '+t.name)}"`:''}><rect x="${xR[0]}" y="${h-26}" width="${xR[1]-xR[0]}" height="52" rx="9"/><text class="${open?'d':'w'}" x="${(xR[0]+xR[1])/2}" y="${h-3}" text-anchor="middle">${e(open?t.name:cut(t.name,24))}</text><text class="s" x="${(xR[0]+xR[1])/2}" y="${h+16}" text-anchor="middle">${e(rs(t.paise))} in ${plural(t.n,'payment')}</text></g>`}).join('')}
 ${wait?`<path class="ghost" d="M${xA[1]} ${mid}H${xR[0]}"/><g class="end unknown"><rect x="${xR[0]}" y="${mid-34}" width="${xR[1]-xR[0]}" height="68" rx="9"/><text class="w" x="${(xR[0]+xR[1])/2}" y="${mid-6}" text-anchor="middle">Where did it go?</text><text class="s" x="${(xR[0]+xR[1])/2}" y="${mid+15}" text-anchor="middle">No statement yet</text></g>`:''}</svg></div>`
}
const trailWords=a=>(a.ids.length?plural(a.complaints.length,'complaint')+' paid '+plural(a.ids.length,'payment ID')+' that '+(a.ids.length===1?'pays':'pay')+' into '+a.name:a.name+' received money from '+plural(a.feeds.length,'account'))+(a.to.length?'. The money went on to '+list(a.to.map(t=>t.name)):'')+'. The tables below list the same.'
function trailList(a){
 const from=partsOf(a).slice(0,12)
 return `<ol class="traillist">${from.length?`<li><h3>Who paid</h3>${from.map(p=>p.one?`<button data-case="${e(p.one)}">${e(p.name)}<small>${e(p.sub)}</small></button>`:`<button data-group="${e(p.group)}">${e(p.name)}<small>${e(p.sub)}</small></button>`).join('')}</li>`:`<li><h3>Money came from</h3>${a.feeds.map(f=>`<button data-account="${e(f.id)}">${e(f.name)}<small>${rs(f.paise)}</small></button>`).join('')}</li>`}${a.ids.length?`<li><h3>Through these payment IDs</h3>${a.ids.slice(0,12).map(i=>`<span class="id">${e(i.value)}</span>`).join('')}</li>`:''}<li class="here"><h3>Into this account</h3><b>${signOf(a)}</b></li>${a.to.length?`<li><h3>Then on to</h3>${nextOf(a).map(t=>t.id==='cash'||t.id==='unknown'?`<span>${e(t.name)}, ${rs(t.paise)}</span>`:`<button data-account="${e(t.id)}">${e(t.name)}<small>${rs(t.paise)}</small></button>`).join('')}</li>`:a.money?'':'<li><h3>Then</h3><span>No statement yet</span></li>'}</ol>`
}
function splitBar(a){
 const m=a.money,rest=Math.max(0,m.in-m.out),all=Math.max(m.in,m.out),part=[...a.to.map(t=>({name:t.id==='cash'?'Taken out in cash':t.id==='unknown'?'Other payments':'To '+t.name,paise:t.paise,cls:t.id==='cash'?'cash':t.id==='unknown'?'other':'next'})),...(rest?[{name:'Not gone yet',paise:rest,cls:'left'}]:[])]
 return `<section class="panel"><h2>${rs(m.in)} came in. ${rs(m.out)} went out.</h2><p>${plural(m.inN,'payment')} in and ${m.outN} out, from ${fullDay(m.from)} to ${fullDay(m.to)}.</p><div class="splitbar" role="img" aria-label="${e(part.map(p=>p.name+' '+rs(p.paise)).join(', '))}">${part.map(p=>`<i class="${p.cls}" style="flex-grow:${(p.paise/all).toFixed(4)}"></i>`).join('')}</div><ul class="splitkey">${part.map(p=>`<li class="${p.cls}"><b>${rs(p.paise)}</b><span>${e(p.name)}</span></li>`).join('')}</ul>
 ${rest?`<p class="answer warn"><b>${rs(rest)} had not left by ${day(m.to)}</b><span>If it is still there, only the bank can hold it. Ask today.</span></p>`:m.out>m.in?'<p class="answer"><span>More went out than came in on these lines, so older money was in the account too.</span></p>':''}
 ${a.paid.length?`<h3 style="margin-top:16px">Payments that fit a complaint</h3><div class="scroll"><table><tr><th>Complaint</th><th>Day</th><th class="num">Amount</th><th>Why it fits</th></tr>${a.paid.slice(0,12).map(p=>`<tr><td><button class="plain" data-case="${e(p.complaint)}">${e(p.complaint)}</button></td><td class="keep">${day(p.on)}</td><td class="num">${rs(p.paise)}</td><td>${p.sure?'The complaint gives this transaction number':'Same payment ID and amount, and the days fit'}</td></tr>`).join('')}</table></div>`:''}
 ${a.others.n?`<p style="margin-top:12px"><b>${plural(a.others.n,'other payment')} came in, ${rs(a.others.paise)} in all.</b> KAVAL could not match ${a.others.n===1?'it':'them'} to a complaint. Some may be from people who have not complained yet.</p>`:''}</section>`
}
function wholeHTML(a){
 if(!can('money'))return ''
 if(!Api.app)return '<p class="soft whole">The full number is covered. In the KAVAL app an officer can see it after writing down a reason.</p>'
 if(wholeNow?.id===a.id)return `<div class="whole shown" role="status"><b class="id">${e(wholeNow.number)}</b><span class="id">${e(wholeNow.ifsc)}</span><small>Your name and reason are in the history. It is covered again in ${HIDE_AFTER} seconds.</small><button id="wholeHide">Cover it now</button></div>`
 return wholeOpen?`<form class="whole ask small" id="wholeForm"><label for="wholeWhy">Why do you need the full number?</label><input id="wholeWhy" maxlength="300" autocomplete="off" placeholder="For the letter to the bank in file 12/2026"><button>Show it</button><button type="button" class="plain" id="wholeStop">Cancel</button></form>`:'<p class="whole"><button id="wholeAsk">Show the full account number</button></p>'
}
function accountHTML(a,m){
 const asked=m.asks.find(q=>q.items.some(i=>i.account===a.id)),flag=a.signs.length
 return `<section class="panel" id="account"><div class="accounthead"><div><h2>${signOf(a)}</h2><p class="soft">${e([a.holderText,a.since?'Opened '+fullDay(a.since):''].filter(Boolean).join('. ')||'Seen only in a statement. No bank has said what kind of account it is.')}</p></div>${wholeHTML(a)}</div>
 ${a.apart?`<p class="answer"><b>This one joins nothing</b><span>${e(a.apart)}</span></p>`:!a.ids.length&&a.feeds.length>1?`<p class="answer warn"><b>${a.feeds.length} money trails meet here</b><span>${e(list(a.feeds.map(f=>f.name)))} both sent money to this account. Ask for its statement next.</span></p>`:''}${trailHTML(a)}
 <p class="soft fair">${a.apart?'':'One account shows where the money went. It does not show who took it, and the holder may be a victim too. '}${Api.app?'KAVAL has no link to any bank or to NPCI. It reads only the files an officer adds.':'These banks, accounts and payments are invented. KAVAL has no link to any bank or to NPCI.'}</p>
 ${asked&&can('money')?`<div class="actions" style="justify-content:flex-start;margin-top:12px"><button class="primary" data-ask="${e(asked.key)}">Ask the bank where the money went</button></div>`:''}</section>
 ${a.ids.length||a.money?`<div class="two"><div class="stack">${a.money?splitBar(a):''}${a.ids.length?`<section class="panel"><h2>How sure is each link?</h2><p>A link counts only when a bank wrote it down.</p><div class="scroll"><table><tr><th>Payment ID</th><th>How sure</th><th>Reply</th><th class="num">Complaints</th></tr>${a.ids.map(i=>{const [c,t]=SURE[i.settled?'settled':i.level];return `<tr><td class="id">${e(i.value)}</td><td><em class="${c}">${t}</em>${i.level==='old'?`<br><span class="soft">A complaint came in on ${day(i.last)}, after this reply.</span>`:''}</td><td class="keep">${e(cut(i.ref,24))}<br><span class="soft">${day(i.on)}</span></td><td class="num">${i.complaints.length}</td></tr>`}).join('')}${a.direct.map(id=>`<tr><td><button class="plain" data-case="${e(id)}">${e(id)}</button></td><td><em>Written in the complaint</em></td><td>None</td><td class="num">1</td></tr>`).join('')}</table></div></section>`:''}</div>
 <div class="stack"><section class="panel"><h2>${a.apart?'Signs of a borrowed account':flag?plural(flag,'sign')+' of a borrowed account':'No sign of a borrowed account'}</h2><p>${a.apart?'Not looked for. A payment service has many payers and quick payouts every day.':flag?'Reasons to ask the bank, not proof. The holder may have lent the account, sold it or been tricked out of it.':'That does not clear it. KAVAL knows only what the bank has sent.'}</p>${flag?`<ul class="why signs2">${a.signs.map(s=>`<li><b>${e(s.label)}</b><br><span class="soft">${e(s.reason)}</span></li>`).join('')}</ul><details><summary>Where these limits come from</summary><p class="soft">They are KAVAL's own starting values: ${m.limits.share*100}% gone within ${m.limits.hours} hours, ${m.limits.payers} payers in ${m.limits.within} hours, opened in the last ${m.limits.fresh} days, or ${m.limits.ids} payment IDs. A bank can suggest better ones.</p></details>`:''}</section>${keptApart(m)}</div></div>`:keptApart(m)}`
}
function keptApart(m){
 const rows=[...m.split.map(s=>`<li><b class="id">${e(s.value)}</b><br><span class="soft">Two replies name two accounts, ${e(list(s.names))}. KAVAL joins it to neither until an officer settles it.</span> <button class="plain" data-clash="${e(s.value)}">Settle it</button></li>`),...m.likely.map(l=>`<li><b class="id">${e(list(l.values))}</b><br><span class="soft">Only the names look alike. That is a reason to ask the bank, never a link.</span></li>`),...m.accounts.filter(a=>a.apart).map(a=>`<li><b>${signOf(a)}</b><br><span class="soft">${e(a.apart)}</span></li>`)]
 return `<section class="panel"><h2>Kept apart on purpose</h2>${rows.length?`<ul class="why">${rows.slice(0,6).join('')}</ul>`:'<p>Nothing here needed to be kept apart.</p>'}</section>`
}
function askNext(m){
 if(!m.asks.length)return ''
 return `<section class="panel"><h2>What to ask next</h2><p>Sorted by how much money went there, then by how many complaints wait for it.</p><ul class="nextasks">${m.asks.slice(0,6).map(q=>`<li><div><b>${e(q.who)}</b><span class="soft">${e(plural(q.items.length,'question'))}. ${e(q.items[0].why)}</span></div>${can('money')?`<button data-ask="${e(q.key)}">Write the request</button>`:''}</li>`).join('')}</ul></section>`
}
async function drawMoney(){
 const s=state,box=$('view-money');let m
 if(!box.firstChild)box.innerHTML='<div class="page"><p>Reading the bank answers</p></div>'
 try{m=await moneyOf(s)}catch(err){return fail(err)}
 if(s!==state)return
 const a=m.accounts.find(a=>a.id===moneyAt)||m.accounts[0];moneyAt=a?.id||''
 box.innerHTML=`<div class="page">${yardHTML(m)}${a?accountHTML(a,m):m.split.length||m.likely.length?keptApart(m):''}${askNext(m)}<input type="file" id="moneyFile" accept=".xlsx,.csv" hidden aria-label="The bank's answer"></div>`
}
// The tickets travel from where they were to where the bank says they belong.
async function regroup(work){
 const box=$('view-money'),was=new Map([...box.querySelectorAll('[data-chip]')].map(c=>[c.dataset.chip,c.getBoundingClientRect()]));await work();if(calm())return
 box.querySelector('.bays')?.classList.add('arriving')
 ;[...box.querySelectorAll('[data-chip]')].forEach((c,i)=>{const from=was.get(c.dataset.chip),to=c.getBoundingClientRect();if(!from||Math.hypot(from.left-to.left,from.top-to.top)<3)return;c.animate([{transform:`translate(${from.left-to.left}px,${from.top-to.top}px)`,zIndex:3},{transform:'none',zIndex:3}],{duration:950,delay:Math.min(i,30)*34,easing:'cubic-bezier(.3,.9,.25,1)',fill:'backwards'})})
}
async function bring(get){
 if(moneyJob)return;moneyJob=true;$('msg').textContent=''
 try{
  const r=await get(),n=(r?.read||[]).reduce((n,x)=>n+x.records,0),left=(r?.read||[]).flatMap(x=>x.warnings),same=r?.read?.length&&r.read.every(x=>x.repeat)
  state.money=null;state.others=null;moneyAt='';wholeNow=null;await regroup(drawMoney);for(const v of ['groups','conflicts','sources','history','requests','packages','complaints'])delete drawn[v]
  note(!r?'':same?'That file is already here.':`${plural(n,'line')} read.${left.length?' '+left[0]:''}${r.notRead?.length?' '+r.notRead[0]:''}`);counts()
 }catch(err){fail(err)}finally{moneyJob=false}
}
function coverNumber(){clearTimeout(wholeTimer);wholeNow=null;wholeOpen=false;if(view==='money'&&!moneyJob)drawMoney()}
{const box=$('view-money')
const lightTrail=t=>{
 const g=box.querySelector('.trail');if(!g)return
 g.querySelectorAll('.on').forEach(x=>x.classList.remove('on'));g.classList.toggle('lit',!!t);if(!t)return
 const paths=[...g.querySelectorAll('path')],on=x=>x?.classList.add('on');on(t);on(g.querySelector('.plate'))
 let ids=t.dataset.id?[t.dataset.id]:t.dataset.from?paths.filter(p=>p.dataset.from===t.dataset.from&&p.dataset.id).map(p=>p.dataset.id):[]
 for(const p of paths)if(t.dataset.to?p.dataset.to===t.dataset.to:t.dataset.from?p.dataset.from===t.dataset.from||p.dataset.from===undefined&&ids.includes(p.dataset.id):p.dataset.id===t.dataset.id){on(p);if(p.dataset.from)on(g.querySelector(`.start[data-from="${p.dataset.from}"]`))}
 for(const i of ids)on(g.querySelector(`.pid[data-id="${i}"]`))
}
const part=ev=>ev.target.closest?.('.start,.pid,.end:not(.unknown)')
box.onpointerover=ev=>lightTrail(part(ev));box.onpointerleave=()=>lightTrail();box.addEventListener('focusin',ev=>lightTrail(part(ev)))
const press=async t=>{
 const d=t.dataset
 if(d.case)openCase(d.case)
 else if(d.group){group=d.group;delete drawn.groups;go('groups')}
 else if(d.account){const top=t.classList.contains('bay');moneyAt=d.account;wholeNow=null;wholeOpen=false;await drawMoney();const at=top?box.querySelector(`.bay[data-account="${CSS.escape(moneyAt)}"]`):null;if(at)at.focus({preventScroll:true});$('account')?.scrollIntoView({block:top?'nearest':'start',behavior:calm()?'auto':'smooth'})}
 else if(d.ask){askForm={...askForm,to:d.ask,items:null};delete drawn.requests;go('requests')}
 else if(d.clash){clashShow='open';clashAt='account:payment:'+d.clash;delete drawn.conflicts;go('conflicts')}
 else if(t.id==='moneyPick'){$('moneyFile').value='';$('moneyFile').click()}
 else if(t.id==='moneyPlay')await bring(()=>Api.practiceAnswers())
 else if(t.id==='moneyReset')await bring(()=>Api.forgetAnswers())
 else if(t.id==='wholeAsk'){wholeOpen=true;await drawMoney();$('wholeWhy').focus()}
 else if(t.id==='wholeStop'||t.id==='wholeHide')coverNumber()
}
box.onclick=ev=>{const t=ev.target.closest('button,.start,.end[data-account]');if(t)press(t)}
box.onkeydown=ev=>{const t=ev.target.closest?.('.start,.end[data-account]');if(t&&(ev.key==='Enter'||ev.key===' ')){ev.preventDefault();press(t)}}
box.onchange=ev=>{const f=ev.target.files?.[0];if(ev.target.id!=='moneyFile'||!f)return;if(f.size>5_000_000)fail(Error('This file is larger than 5 MB.'));else bring(()=>Api.giveAnswer(f))}
box.onsubmit=async ev=>{
 ev.preventDefault();$('msg').textContent='';const id=moneyAt
 try{const x=await Api.wholeNumber(state,id,$('wholeWhy').value);if(id!==moneyAt)return;wholeNow={...x,id};wholeOpen=false;delete drawn.history;await drawMoney();clearTimeout(wholeTimer);wholeTimer=setTimeout(coverNumber,HIDE_AFTER*1000)}catch(err){fail(err);$('wholeWhy')?.focus()}
}}
matchMedia('(max-width:759px)').addEventListener('change',()=>{delete drawn.money;if(view==='money')draw()})

// What the bank says about one complaint or one group. Filled in after the page is drawn, and only when there is something to say.
async function moneyLine(at,ids,s=state){
 let m;try{m=await moneyOf(s)}catch{return}
 const box=$(at);if(!box||s!==state)return
 const mine=new Set(ids),hit=m.accounts.filter(a=>!a.apart&&a.complaints.some(id=>mine.has(id))).map(a=>({a,own:a.ids.filter(i=>i.complaints.some(id=>mine.has(id))),more:a.complaints.filter(id=>!mine.has(id)).length})).sort((x,y)=>y.more-x.more).slice(0,3);if(!hit.length)return
 box.hidden=false;const h=at==='caseMoney'?'h3':'h2';box.innerHTML=`<${h}>Where the money went</${h}>${hit.map(({a,own,more})=>`<p>${own.length?`The bank says <span class="id">${e(list(own.map(i=>i.value)))}</span> ${own.length===1?'pays':'pay'} into`:'It names the account'} <b>${signOf(a)}</b>. ${more?`<b>${plural(more,'other complaint')} ${more===1?'leads':'lead'} to the same account.</b>`:'No other complaint leads there so far.'} <button class="plain" data-trail="${e(a.id)}">Follow the money</button></p>`).join('')}`
}
document.addEventListener('click',ev=>{const b=ev.target.closest?.('[data-trail]');if(b){moneyAt=b.dataset.trail;delete drawn.money;go('money')}})

// ---- Requests to a bank ----
let askForm={},askResult=null,askTurn=0
async function drawRequests(){
 const s=state,box=$('view-requests');let all=[],m
 if(!box.firstChild)box.innerHTML='<div class="page"><p>Reading the requests</p></div>'
 try{await readApprovers();m=await moneyOf(s);all=await listed('request');await refreshOpen('request',all)}catch(err){return fail(err)}
 if(s!==state)return
 const f=askForm,ready=q=>q.items.some(i=>!i.complaints.length||i.complaints.some(id=>s.decisions.get(id)?.state==='Flagged'));if(!m.asks.some(q=>q.key===f.to)){f.to=(m.asks.find(ready)||m.asks[0])?.key||'';f.items=null}
 const q=m.asks.find(q=>q.key===f.to),keys=new Set((q?.items||[]).map(i=>i.key));f.items=f.items?f.items.filter(k=>keys.has(k)):[...keys]
 box.innerHTML=`<div class="page">${openRef.request?paperHTML(paperData.request):''}${q&&can('money')?`<div class="gate"><section class="panel"><h2>Ask a bank</h2><p>KAVAL writes the questions and an answer sheet it can read back. It sends nothing. You carry the approved letter yourself.</p><div class="fields" id="askForm">
 <label>Whom to ask<select id="q-to">${m.asks.map(x=>`<option value="${e(x.key)}" ${x===q?'selected':''}>${e(x.who)} (${plural(x.items.length,'question')})</option>`).join('')}</select></label>
 <fieldset><legend>What to ask</legend>${q.items.slice(0,40).map(i=>`<label class="pickone"><input type="checkbox" name="askItem" value="${e(i.key)}" ${f.items.includes(i.key)?'checked':''}><span><b class="id">${e(i.value)}</b><small>${i.kind==='id'?'Which account does it pay into? ':'What came in, and where did it go? '}${e(i.why)}</small></span></label>`).join('')}</fieldset>
 <label>Legal power for this request<input id="q-law" value="${e(f.law||'')}" maxlength="200" autocomplete="off" placeholder="As given by your legal team"></label><label>File number<input id="q-reference" value="${e(f.reference||'')}" maxlength="120" autocomplete="off" placeholder="CR 12/2026"></label>
 ${Api.app?approverSelect('q-approver',f.approver)+'<div class="actions" style="justify-content:flex-start"><button class="primary" id="sendAsk" type="button" disabled>Send for approval</button></div>':'<p class="soft">You can try the checks here. Making the request needs the KAVAL app, because two people must sign in.</p>'}</div></section>
 <section class="panel" id="askChecks" aria-live="polite">${askResult?itemsHTML(askResult,askFix):'<p>Checking</p>'}</section></div>`:q?'':'<section class="panel"><h2>Nothing to ask</h2><p>Every payment ID here has a fresh answer, or no complaint names one.</p></section>'}
 ${paperTable(all,'request')}</div>`
 if(q&&can('money'))recheckAsk()
}
const askFix=i=>i.id==='decision'?'<button type="button" data-fix="read">Read the first one</button>':''
async function recheckAsk(){
 const turn=++askTurn,f=askForm
 try{const g=await Api.checkRequest(state,{to:f.to,items:f.items,law:f.law||'',reference:f.reference||'',approver:f.approver||''},await moneyOf());if(turn!==askTurn||!$('askChecks'))return;askResult=g;$('askChecks').innerHTML=itemsHTML(g,askFix);if($('sendAsk'))$('sendAsk').disabled=!g.ready}catch(err){fail(err)}
}
{const box=$('view-requests');let wait
box.oninput=box.onchange=ev=>{
 const t=ev.target;if(t.id==='q-to'){if(ev.type==='change'){askForm.to=t.value;askForm.items=null;askResult=null;drawRequests().then(()=>$('q-to').focus())}return}
 if(t.name==='askItem')askForm.items=[...box.querySelectorAll('[name=askItem]:checked')].map(x=>x.value)
 else if(t.id?.startsWith('q-'))askForm[t.id.slice(2)]=t.value
 else return
 clearTimeout(wait);wait=setTimeout(recheckAsk,180)
}
box.onclick=async ev=>{
 if(await paperClick(ev,'request',drawRequests))return
 const b=ev.target.closest('button');if(!b)return
 if(b.dataset.fix==='read'){const q=(await moneyOf()).asks.find(q=>q.key===askForm.to),i=q?.items.find(i=>askForm.items.includes(i.key)&&i.complaints.length&&!i.complaints.some(id=>state.decisions.get(id)?.state==='Flagged'));if(i)openCase(i.complaints[0])}
 else if(b.id==='sendAsk'){b.disabled=true;$('msg').textContent='';try{const p=await Api.sendRequest(state,askForm);askForm={};askResult=null;openRef.request=p.ref;note('Sent to '+p.approver+' for approval.');delete drawn.history;delete drawn.sources;await drawRequests();counts();box.querySelector('.desk')?.scrollIntoView({block:'nearest'})}catch(err){fail(err);recheckAsk()}}
}
box.onsubmit=ev=>ev.preventDefault()}
const askedHTML=p=>{const c=p.content,d=p.details;return `<dl class="facts two"><div><dt>To</dt><dd>${e(c.who)}</dd></div><div><dt>Legal power, as typed</dt><dd>${e(d.law)}</dd></div><div><dt>File number</dt><dd>${e(d.reference)}</dd></div></dl>${c.ids.length?`<h3 style="margin-top:14px">Which account does each one pay into?</h3><ul class="why">${c.ids.map(i=>`<li><b class="id">${e(i.value)}</b><br><span class="soft">${plural(i.complaints,'complaint')}${i.first?', '+day(i.first)+(i.last!==i.first?' to '+day(i.last):''):''}. ${e(i.why)}</span></li>`).join('')}</ul>`:''}${c.statements.length?`<h3 style="margin-top:14px">Whose statement?</h3><ul class="why">${c.statements.map(i=>`<li><b class="id">${e(i.name)}</b><br><span class="soft">${e(i.why)}</span></li>`).join('')}</ul><p class="soft">The full account numbers are only in the finished file.</p>`:''}`}
