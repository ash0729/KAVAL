// Facts from other sources, and the places where they do not agree.
// KAVAL never picks the winner. It shows both sides and an officer settles it.
(function(root){
const K=root.Kaval
// ---- What each kind of file must contain. A new kind of file needs only a new entry here. ----
const REPLY={ref:['Reply number',1,/repl|ref|letter|number|no\b/i],on:['Reply date',1,/repl.*date|date|dated/i]}
const SOURCES={
 bank:{label:'Bank reply',kind:'payment',columns:{value:['Payment ID',1,/upi|vpa|payment|beneficiary|payee/i],state:['Status',1,/status|state/i],since:['Opened on',0,/open|since|start/i],until:['Closed on',0,/clos|until|end/i],place:['Branch district',0,/branch|district|place|city/i],...REPLY},states:{active:'working',frozen:'stopped',blocked:'stopped',closed:'stopped'}},
 telecom:{label:'Phone company reply',kind:'phone',columns:{value:['Phone number',1,/phone|mobile|msisdn/i],state:['Status',1,/status|state/i],since:['Active since',0,/since|activ|start/i],until:['Stopped on',0,/stop|disconnect|until|end/i],place:['Area',0,/area|district|place|circle/i],...REPLY},states:{active:'working',disconnected:'stopped',blocked:'stopped'}},
 sites:{label:'Reported site list',kind:'site',most:20000,columns:{value:['Site',1,/site|domain|url|web/i],state:['Listed as',1,/listed|status|state|type/i],ref:['Entry number',1,/entry|ref|number|no\b/i],on:['Date',1,/date|on\b/i]},states:{reported:'reported',genuine:'genuine','taken down':'stopped'}},
 blacklist:{label:'Blacklist',kind:'any',most:20000,columns:{value:['Site or other clue',1,/site|domain|url|web|clue|identifier|value|payment|phone/i],state:['Listed as',1,/listed|status|state|type/i],ref:['Entry number',1,/entry|ref|number|no\b/i],on:['Date',1,/date|on\b/i],reason:['Reason',0,/reason|categor|why/i],trust:['How reliable',0,/reliab|confiden|trust/i]},states:{blacklisted:'reported',blocked:'stopped',suspected:'suspected',removed:'removed'}}
}
const KINDS={payment:'Payment ID',phone:'Phone',site:'Site'}
const siteKey=v=>{const page=K.sharedPage(v);if(page)return page.key;const m=/^(?:https?:\/\/)?(?:www\.)?([a-z0-9][a-z0-9.-]*\.[a-z]{2,})(?:[\/:?#].*)?$/i.exec(v.trim());return m?m[1].toLowerCase():null}
const TIDY={payment:v=>/^[\w.+-]{2,}@[a-z][\w.]*$/i.test(v.trim())?v.trim().toLowerCase():null,phone:v=>/^[\d\s+()-]+$/.test(v.trim())?K.phoneKey(v):null,site:siteKey}
// A blacklist may hold any clue. The rules that read complaints say what each line is, so both end up with the same spelling.
const SOCIAL={telegram:'telegram',instagram:'instagram',facebook:'facebook',profile:'profile',account:'account',crypto:'crypto',paylink:'paylink'}
function anyClue(v){
 const t=v.trim().slice(0,200),phone=TIDY.phone(t);if(phone)return {kind:'phone',value:phone}
 if(/^[\w.+-]+@[\w-]+(?:\.[\w-]+)+$/.test(t))return {kind:'email',value:t.toLowerCase()}
 const pay=TIDY.payment(t);if(pay)return {kind:'payment',value:pay}
 const row={id:'x',district:'',language:'',story:/^\d{9,18}$/.test(t)?'account '+t:/^@/.test(t)?'telegram '+t:t,payee:'',contact:'',role:'unknown'},f=K.withMarks(K.extractFindings(row),{},row).find(f=>SOCIAL[f.kind]&&f.status!=='unknown');if(f)return {kind:SOCIAL[f.kind],value:f.kind==='account'?f.value.split(' ')[0]:f.value}
 const site=siteKey(t);return site?{kind:'site',value:site}:null
}
function dateOf(v){
 v=String(v||'').trim().replace(/[ T]\d{1,2}:\d{2}.*$/,'')
 const a=/^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v),b=/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4}|\d{2})$/.exec(v),p=a?[a[1],a[2],a[3]]:b?[b[3].length===2?'20'+b[3]:b[3],b[2],b[1]]:null
 if(!p)return null
 const s=p[0]+'-'+p[1].padStart(2,'0')+'-'+p[2].padStart(2,'0'),t=new Date(s+'T00:00:00Z')
 return !isNaN(t)&&t.toISOString().slice(0,10)===s?s:null
}
// rows: [[cell,...],...] as text. nums: the row number each line has in the file.
// Returns {records, warnings, left}. A line that cannot be used is counted and explained, never dropped in silence.
function readSource(id,rows,nums){
 const S=SOURCES[id];if(!S)throw Error('KAVAL does not know this kind of file.')
 const names=Object.keys(S.columns),find=head=>{
  const used=new Set(),map={}
  for(const exact of [true,false])for(const k of names){
   if(map[k]!==undefined)continue
   const [label,,like]=S.columns[k],i=head.findIndex((h,i)=>!used.has(i)&&(exact?h.trim().toLowerCase()===label.toLowerCase():h.trim()&&h.length<=40&&like.test(h)))
   if(i>=0){map[k]=i;used.add(i)}
  }
  return map
 }
 let at=-1,map={}
 for(let i=0;i<Math.min(10,rows.length);i++){const m=find(rows[i]);if(names.every(k=>!S.columns[k][1]||m[k]!==undefined)){at=i;map=m;break}}
 if(at<0)throw Error('This file needs these columns: '+names.filter(k=>S.columns[k][1]).map(k=>S.columns[k][0]).join(', ')+'.')
 const body=rows.slice(at+1);if(!body.length)throw Error('There are no lines under the headings.')
 const most=S.most||500;if(body.length>most)throw Error(`KAVAL reads up to ${most} lines in one file. This one has ${body.length}.`)
 const records=[],warnings=[],seen=new Set();let left=0
 // Names, addresses and identity numbers are never read, even when the sender put them in.
 const spare=S.notRead?.(rows[at],new Set(Object.values(map)))||[];if(spare.length)warnings.push('Not read and not kept: '+spare.join(', ')+'. KAVAL does not need them.')
 body.forEach((cells,i)=>{
  const n=nums?.[at+1+i]??at+2+i,get=k=>map[k]===undefined?'':String(cells[map[k]]??'').trim().slice(0,200),skip=why=>{left++;warnings.push(`Row ${n} was left out: ${why}`)}
  if(S.line){
   const r=S.line(get,skip,why=>warnings.push(`Row ${n}: ${why}`));if(!r)return
   const key=JSON.stringify(r);if(seen.has(key))return skip('it repeats an earlier line.')
   seen.add(key);records.push({source:id,label:S.label,kind:S.kind,...r,row:n});return
  }
  const got=S.kind==='any'?anyClue(get('value')):{kind:S.kind,value:TIDY[S.kind](get('value'))},value=got?.value;if(!value)return skip(`“${get('value').slice(0,40)}” is not a ${{payment:'payment ID',phone:'phone number',site:'site',any:'site, payment ID, phone number or other clue'}[S.kind]}.`)
  if(!get('ref'))return skip('it has no '+S.columns.ref[0].toLowerCase()+'.')
  const on=dateOf(get('on'));if(!on)return skip(`the date “${get('on').slice(0,20)}” was not understood.`)
  const word=get('state').toLowerCase(),known=Object.hasOwn(S.states,word),state=known?S.states[word]:'unknown',r={source:id,label:S.label,kind:got.kind,value,word:known?word:'unknown',state,on,ref:get('ref'),row:n}
  if(state==='unknown')warnings.push(`Row ${n}: “${get('state').slice(0,30)}” is not a status KAVAL knows. It is kept as unknown.`)
  for(const k of ['since','until'])if(get(k)){const d=dateOf(get(k));if(d)r[k]=d;else warnings.push(`Row ${n}: the date “${get(k).slice(0,20)}” was not understood and left blank.`)}
  for(const k of ['reason','trust'])if(get(k))r[k]=get(k).slice(0,120)
  if(get('place'))r.place=K.placeOf(get('place'))||get('place').slice(0,60)
  const key=JSON.stringify([r.value,r.word,r.on,r.ref]);if(seen.has(key))return skip('it repeats an earlier line.')
  seen.add(key);records.push(r)
 })
 if(!records.length)throw Error('No line in this file could be used. '+warnings[0])
 return {records,warnings,left}
}

// ---- Clues inside complaints ----
// Clues that point at a suspect. The complainant's own details are listed apart, by ownOf.
function cluesOf(r){
 const out=new Map(),add=(kind,value)=>{if(value)out.set(kind+'|'+value,{kind,value})},usable=f=>f.status==='observed'||f.status==='inferred'
 if(r.payee?.includes('@'))add('payment',TIDY.payment(r.payee))
 if(r.contact&&r.role==='reported')add('phone',K.phoneKey(r.contact))
 for(const f of r.findings||[])if(usable(f)){
  if(f.kind==='upi')add('payment',f.value)
  else if((f.kind==='phone'||f.kind==='whatsapp')&&f.value[0]==='+')add('phone',f.value)
  else if(f.kind==='domain')add('site',f.value.replace(/^www\./,''))
 }
 return [...out.values()]
}
function rolesOf(r){
 const out=[],add=(value,role)=>{if(value&&!out.some(x=>x.value===value&&x.role===role))out.push({value,role})}
 if(r.contact&&r.role!=='unknown')add(K.phoneKey(r.contact)||r.contact.toLowerCase(),{reported:'scammer',victim:'complainant',support:'help line'}[r.role])
 for(const f of r.findings||[])if((f.kind==='phone'||f.kind==='whatsapp')&&(f.status==='observed'||f.status==='inferred')&&f.value[0]==='+')add(f.value,'scammer')
 return out
}

// ---- Disagreements ----
const LEVEL={stop:0,check:1,note:2}
const WORDS={active:'still working',frozen:'frozen',blocked:'blocked',closed:'closed',disconnected:'disconnected','taken down':'already taken down',blacklisted:'on a blacklist',suspected:'suspected',removed:'taken off the list',reported:'reported for fraud',genuine:'the genuine site',unknown:'status not clear'}
const dayOf=at=>new Date(Date.parse(at)+198e5).toISOString().slice(0,10) // the day in India
const plain=d=>d?new Date(d.slice(0,10)+'T00:00:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'}):''
/* input: {results, records, checks, captures, watchlist, settled}
   checks are answers an officer copied from I4C by hand. settled holds earlier officer decisions, keyed by id. */
function disagreements(input){
 const {results,records=[],checks=[],captures=[],watchlist=[],settled={}}=input,uses=new Map(),out=[]
 for(const r of results)for(const c of cluesOf(r)){const k=c.kind+'|'+c.value;if(!uses.has(k))uses.set(k,{...c,rows:[]});uses.get(k).rows.push(r)}
 const add=(rule,level,title,subject,claims,ids,reason,next)=>{
  // One source can speak twice, so add the reply number and an officer can say which one they trust.
  const twice=claims.some((c,i)=>claims.findIndex(x=>x.source===c.source)!==i);if(twice)claims=claims.map(c=>c.ref?{...c,source:c.source+' '+c.ref}:c)
  const id=rule+':'+subject.kind+':'+subject.value,basis=JSON.stringify(claims.map(c=>[c.source,c.says,c.on||'',c.ref||'']).sort()),old=settled[id]
  out.push({id,rule,level,title,subject,claims,complaints:[...new Set(ids)],reason,next,basis,state:!old?'open':old.basis===basis?'settled':'changed',...(old?{settled:old}:{})})
 }
 const say=r=>({source:r.label,says:WORDS[r.word]||r.word,on:r.on,ref:r.ref})
 for(const u of uses.values()){
  const mine=records.filter(r=>r.kind===u.kind&&r.value===u.value),ids=u.rows.map(r=>r.id),subject={kind:u.kind,value:u.value}
  const check=checks.filter(c=>c.kind===u.kind&&c.value===u.value&&c.state!=='waiting').sort((a,b)=>a.at<b.at?1:-1)[0],sure=check?.state==='confirmed'?check:null
  const i4c=c=>({source:'I4C, looked up by hand',says:{found:'has a record','not found':'no record'}[c.outcome]||'could not check',on:dayOf(c.at),ref:c.ref})
  // One list calls it genuine, another calls it reported.
  const listed=watchlist.filter(w=>u.kind==='site'&&w.host===u.value).map(w=>({source:'KAVAL practice list',says:WORDS[w.list],on:'',ref:w.name,side:w.list}))
  const sides=[...listed,...mine.filter(r=>['reported','genuine'].includes(r.state)).map(r=>({...say(r),side:r.state})),...(sure?.outcome==='found'?[{...i4c(sure),side:'reported'}]:[])]
  if(sides.some(s=>s.side==='genuine')&&sides.some(s=>s.side==='reported'))add('list','stop','Genuine or a scam?',subject,sides.map(({side,...s})=>s),ids,'One source calls this genuine and another says it was reported. Acting on it could harm an honest business.','Ask both sources how they know. Compare the exact spelling with the real site.')
  // Working or already stopped. Only the newest answer from each source counts.
  const newest=new Map();for(const r of mine)if(['working','stopped'].includes(r.state)&&(newest.get(r.source)?.on||'')<=r.on)newest.set(r.source,r)
  const cap=u.kind==='site'?captures.filter(c=>c.host===u.value).sort((a,b)=>a.at<b.at?1:-1)[0]:null
  const now=[...[...newest.values()].map(r=>({...say(r),state:r.state})),...(cap?[{source:'Website check',says:cap.live?'still working':'did not answer',on:dayOf(cap.at),ref:cap.id,state:cap.live?'working':'stopped'}]:[])]
  if(now.some(s=>s.state==='working')&&now.some(s=>s.state==='stopped'))add('state',u.kind==='site'?'stop':'check','Working or stopped?',subject,now.map(({state,...s})=>s),ids,'One source says it still works and another says it does not. The newer answer may be right, but that needs checking.',u.kind==='site'?'Check the site again, then ask the list owner what was taken down.':'Ask for a fresh reply before you act.')
  // Dates that cannot both be true.
  for(const r of mine){
   const early=r.since?u.rows.filter(x=>x.date&&x.date<r.since):[],late=r.until?u.rows.filter(x=>x.date&&x.date>r.until):[]
   for(const [rows,when,verb] of [[early,r.since,u.kind==='phone'?'started':'opened'],[late,r.until,u.kind==='phone'?'stopped':'closed']])if(rows.length){
    const d=rows.map(x=>x.date).sort(),edge=verb==='started'||verb==='opened'?d[0]:d[d.length-1]
    add('time-'+(rows===early?'start':'end'),'check','The dates do not fit',subject,[{source:r.label,says:verb+' on '+plain(when),on:r.on,ref:r.ref},{source:plural(rows.length,'complaint'),says:'used on '+plain(edge),on:edge,ref:rows.map(x=>x.id).slice(0,4).join(', ')+(rows.length>4?' and more':'')}],rows.map(x=>x.id),rows===early?'It was used before the source says it existed.':'It was used after the source says it had stopped.','Check the complaint date first. Then ask the source if the ID or number was used by someone else before or after.')
   }
  }
  // Two replies send the money of one payment ID to two accounts.
  const two=u.kind==='payment'&&K.linkClash?.(u.value,records)
  if(two)add('account','check','One ID, two accounts',subject,two.map(r=>({source:r.label,says:'pays into '+K.accountName(r.account,r.ifsc),on:r.on,ref:r.ref})),ids,'A payment ID can be moved to another account. Until this is settled, KAVAL joins it to neither.','Ask the payment service which account it paid into on the day of the complaint.')
  // Two replies put it in two places.
  const spots=mine.filter(r=>r.place),names=[...new Set(spots.map(r=>r.place))]
  if(names.length>1)add('place','check','In two places at once',subject,spots.map(r=>({source:r.label,says:'in '+r.place,on:r.on,ref:r.ref})),ids,'Two replies place it in different districts, so the map may point to the wrong one.','Ask which reply is the current one.')
  // I4C has nothing, but someone else does. Not a contradiction, but easy to misread.
  const bad=[...mine.filter(r=>r.state==='reported'||r.word==='frozen'||r.word==='blocked').map(say)]
  if(sure?.outcome==='not found'&&bad.length)add('gap','note','Only one source knows it',subject,[i4c(sure),...bad],ids,'I4C had no record, but another source took action. No record does not mean it is safe.','Keep it open. Think about reporting it, so others can find it.')
  if(check?.state==='differs')add('check','check','Two officers got different answers',subject,[{...i4c(check),source:'First look-up'},{...i4c({...check,outcome:check.second.outcome,at:check.second.at,ref:check.second.ref}),source:'Second look-up'}],ids,'The same clue was looked up twice and the answers do not match.','Look it up again together.')
 }
 // The same number called the scammer's in one complaint and someone's own in another.
 const roles=new Map();for(const r of results)for(const x of rolesOf(r)){if(!roles.has(x.value))roles.set(x.value,{});(roles.get(x.value)[x.role]??=[]).push(r.id)}
 for(const [value,by] of roles)if(by.scammer&&(by.complainant||by['help line'])){
  const kinds=Object.keys(by);add('role','check','Whose number is it?',{kind:'phone',value},kinds.map(k=>({source:plural(by[k].length,'complaint'),says:k==='scammer'?"the scammer's":k==='help line'?'a help line':"the complainant's own",on:'',ref:by[k].slice(0,4).join(', ')+(by[k].length>4?' and more':'')})),kinds.flatMap(k=>by[k]),'It cannot be both. A victim could be treated as a suspect.','Call the complainant back and ask whose number it is.')
 }
 // The form and the story name different payees.
 for(const r of results){
  const ids=[...new Set((r.findings||[]).filter(f=>f.kind==='upi'&&(f.status==='observed'||f.status==='inferred')).map(f=>f.value))],payee=r.payee.toLowerCase()
  if(payee.includes('@')&&ids.length&&!ids.includes(payee))add('payee','check','Who was paid?',{kind:'complaint',value:r.id},[{source:'Complaint form',says:'paid '+payee,on:r.date||'',ref:r.id},{source:'The story',says:'names '+ids.slice(0,3).join(', '),on:r.date||'',ref:r.id}],[r.id],'The form and the story name different payment IDs. One may be a payment service in the middle.','Ask for the payment receipt.')
 }
 return out.sort((a,b)=>(a.state==='settled')-(b.state==='settled')||LEVEL[a.level]-LEVEL[b.level]||b.complaints.length-a.complaints.length||(a.id<b.id?-1:1))
}
const plural=(n,one)=>n+' '+one+(n===1?'':'s')

// ---- One table of every clue, used for the I4C list and for packages ----
const FRESH_DAYS=7
function clueTable(input){
 const {results,records=[],checks=[],now='',only}=input,keep=only?new Set(only):null,map=new Map()
 for(const r of results)if(!keep||keep.has(r.id))for(const c of cluesOf(r)){
  const k=c.kind+'|'+c.value;if(!map.has(k))map.set(k,{...c,ids:[],districts:new Set(),dates:[]});const x=map.get(k);x.ids.push(r.id);x.districts.add(r.district);if(r.date)x.dates.push(r.date)
 }
 const listed=new Map((K.watchlist||K.demoWatchlist||[]).map(w=>[w.host,w.list]))
 return [...map.values()].map(x=>{
  const d=x.dates.sort(),all=checks.filter(c=>c.kind===x.kind&&c.value===x.value).sort((a,b)=>a.at<b.at?1:-1),c=all.find(c=>c.state!=='waiting'),half=all.find(c=>c.state==='waiting'),old=c&&now&&Date.parse(now)-Date.parse(c.at)>FRESH_DAYS*864e5
  return {kind:x.kind,value:x.value,ids:x.ids,count:x.ids.length,districts:[...x.districts].sort(),first:d[0]||'',last:d[d.length-1]||'',listed:x.kind==='site'?listed.get(x.value)||'':'',
   says:records.filter(r=>r.kind===x.kind&&r.value===x.value).map(r=>({source:r.label,says:WORDS[r.word]||r.word,place:r.place||'',on:r.on,ref:r.ref})),
   i4c:!c?{state:'not checked'}:{id:c.id,state:c.state,outcome:c.outcome,ref:c.ref,at:c.at,by:c.by,second:c.second?.by||'',old:!!old},...(half?{half:{id:half.id,by:half.by,byId:half.byId,at:half.at}}:{})}
 }).sort((a,b)=>b.count-a.count||(a.kind+a.value<b.kind+b.value?-1:1))
}
// ---- Hiding complainants' details before anything is shared ----
// detail: 'clues' leaves the stories out, 'hidden' keeps them with own numbers covered, 'full' keeps everything.
function shareable(r,detail){
 const base={id:r.id,district:r.district,date:r.date||'',type:r.type?.label||'',payee:r.payee,clues:cluesOf(r)}
 if(detail==='clues')return base
 if(detail==='full')return {...base,story:r.story,contact:r.contact,contactIs:r.role}
 let story='',at=0
 for(const f of (r.findings||[]).filter(f=>f.status==='excluded'||f.status==='unknown').sort((a,b)=>a.start-b.start))if(f.start>=at){story+=r.story.slice(at,f.start)+'[hidden]';at=f.end}
 story+=r.story.slice(at)
 const own=r.role!=='reported'&&r.contact;if(own&&r.contact.length>3)story=story.split(r.contact).join('[hidden]')
 return {...base,story,contact:r.role==='reported'?r.contact:r.contact?'[hidden]':'',contactIs:r.role}
}

// Everything the other sources add to one set of complaints, in one call.
function intel(input){return {disagreements:disagreements(input),clues:clueTable(input)}}
// What goes into an intelligence package. ids are the complaints an officer flagged.
function packageContent(input,group,ids,leftOut,detail){
 const inside=new Set(ids),rows=input.results.filter(r=>inside.has(r.id)),clues=clueTable({...input,only:ids}),own=disagreements(input).filter(d=>d.complaints.some(id=>inside.has(id)))
 const keys=group.keys.map(k=>({label:k.label,value:k.value,ids:k.ids.filter(id=>inside.has(id))})).filter(k=>k.ids.length>1)
 // Which bank accounts this group pays into, with the number covered. Only there when a bank has answered.
 const accounts=(K.money&&(input.records||[]).some(r=>r.kind==='link')?K.money(input).accounts:[]).filter(a=>!a.apart&&a.complaints.some(id=>inside.has(id))).map(a=>({name:a.name,bank:a.bank,ids:a.ids.map(i=>i.value),inside:a.complaints.filter(id=>inside.has(id)),others:a.complaints.filter(id=>!inside.has(id))}))
 return {...(accounts.length?{accounts}:{}),group:{id:group.id,label:group.label,lead:group.lead,districts:[...new Set(rows.map(r=>K.placeOf(r.district)||r.district))].sort(),first:rows.map(r=>r.date).filter(Boolean).sort()[0]||'',last:rows.map(r=>r.date).filter(Boolean).sort().pop()||''},
  complaints:rows.map(r=>shareable(r,detail)),leftOut,keys,weakLinks:group.weakLinks.filter(p=>inside.has(p.a)&&inside.has(p.b)).map(p=>({a:p.a,b:p.b,basis:p.basis.map(b=>(K.KEY_LABEL[b.kind]||b.kind)+': '+b.value)})),
  signs:[...new Set(rows.flatMap(r=>(r.signs||[]).map(s=>s.label)))],clues,disagreements:own.map(d=>({title:d.title,level:d.level,state:d.state,about:d.subject.value,claims:d.claims,complaints:d.complaints.filter(id=>inside.has(id)),reason:d.reason,next:d.next,...(d.state==='settled'?{settled:{trust:d.settled.trust,reason:d.settled.reason,by:d.settled.by,at:d.settled.at}}:{})})),
  unknown:[...(clues.some(c=>c.i4c.state==='not checked')?[clues.filter(c=>c.i4c.state==='not checked').length+' of '+clues.length+' clues have not been looked up in I4C.']:[]),...(rows.some(r=>!r.date)?[rows.filter(r=>!r.date).length+' complaints have no date.']:[]),...(rows.some(r=>!K.placeOf(r.district))?['Some places are not on the map.']:[]),'KAVAL does not know who is behind this group. That needs an investigation.'],
  places:K.geojson(K.places(rows,{records:input.records}),{filters:{group:group.id}})}
}

// ---- An invented register to practise on. It is not I4C and never answers for it. ----
const REGISTER={'neithal.pay1@ybl':6,'neithal.pay2@okaxis':3,'+919000001102':5,'+919000001101':2,'neithal-lnvest.example':9,'marudham-bank-kyc.example':4,'kurinji.hr@okicici':7,'+919000002201':2,'mullai-sarees.example':3,'kadan.clear@axl':1}
function practiceRegister(text){
 const v=String(text||''),key=TIDY.payment(v)||TIDY.phone(v)||TIDY.site(v)
 if(!key)return {status:'bad',text:'Type a phone number, a payment ID or a site.'}
 const n=REGISTER[key];return n?{status:'found',value:key,reports:n,ref:'PR-'+String([...key].reduce((s,c)=>(s*31+c.charCodeAt(0))%9000,7)+1000)}:{status:'not found',value:key,reports:0,ref:''}
}
Object.assign(K,{intel,packageContent,SOURCES,sourceKinds:()=>SOURCES,dateOf,KINDS,FRESH_DAYS,readSource,cluesOf,disagreements,clueTable,shareable,practiceRegister,tidyClue:(kind,v)=>TIDY[kind]?.(String(v||''))||null})
})(globalThis)
