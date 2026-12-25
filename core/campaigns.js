// Campaigns, warning signs and trends. Classic script, loaded after engine.js.
// Two-key rule: join complaints on one strong rare identifier, or on two different weak ones.
// Everything here is a candidate for an officer to confirm. Nothing here establishes who did it.
(function(root){
const K=root.Kaval
const TYPES=[
 ['investment','Fake investment',/\b(?:invest\w*|trading|trade|profit|returns?|crypto|stocks?|ipo|mutual funds?|sebi|brokers?|demat)\b|முதலீடு|முதலீட்ட|லாபம்|வர்த்தக|பங்குச்/gi],
 ['job','Fake job',/\b(?:jobs?|recruit\w*|offer letter|hiring|part.?time|work from home|velai|velaikku|interview|hr)\b|வேலை(?!\s*செய்ய(?:வில்ல|ல|ாது|ாம))|நேர்காணல்/gi],
 ['bank','Bank or KYC',/\b(?:kyc|bank|otp|upi pin|pin|debit card|credit card|pan card|net ?banking)\b|வங்கி|கேஒய்சி|ஓடிபி/gi],
 ['shopping','Fake shop',/\b(?:order\w*|delivery|shop\w*|sarees?|product|pudavai)\b|ஆர்டர்|பொருள்|டெலிவரி|புடவை|சேலை/gi],
 ['loan','Loan app',/\b(?:loans?|emi|kadan|instant credit)\b|கடன்/gi],
 ['arrest','Fake police call',/\b(?:digital arrest|customs|cbi|narcotics|warrant|court case|police officer|video call)\b|கைது|சுங்கத்|போலீஸ்/gi]
]
function scamType(story){
 let best=null,tie=false
 for(const [id,label,re] of TYPES){
  const matched=[...new Set([...story.matchAll(re)].map(m=>m[0].toLowerCase()))]
  if(!matched.length)continue
  if(!best||matched.length>best.matched.length){best={id,label,matched};tie=false}else if(matched.length===best.matched.length)tie=true
 }
 return !best||tie?{id:'unknown',label:'Type not clear',matched:best?.matched||[]}:best
}

// ---- Warning signs: fixed rules, each tied to the exact words that triggered it ----
const SIGNS=[
 ['pay-to-withdraw','Pay more to get money out',/(?:withdraw\w*|release|refund|edukka|எடுக்க|திரும்ப)[^.!?]{0,70}?(?:fees?|tax|charges?|deposit|katta|kattu|கட்டணம்|வரி)|(?:fees?|tax|charges?|கட்டணம்|வரி)[^.!?]{0,40}?(?:to withdraw|to release|for withdrawal|edukka|எடுக்க)/i],
 ['upfront-fee','Fee before a job or loan',/(?:processing|registration|joining|security|clearance|insurance|file)\s*(?:fees?|deposit|charges?|amount)|பதிவுக் கட்டணம்|முன்பணம்/i],
 ['asks-secret','Asked for a secret code',/\b(?:otp|cvv|upi pin|pin number|password)\b|ஓடிபி|கடவுச்சொல்/i],
 ['remote-app','Asked to install an app',/\b(?:anydesk|teamviewer|quicksupport|screen.?shar\w*|apk)\b/i],
 ['guaranteed-profit','Promised sure profit',/\b(?:guaranteed|assured|risk.?free|double your|sure profit)\b|(?<!\d)\d+\s*%\s*(?:profit|returns?|weekly|daily|a day|a week)|உறுதியான லாபம்|இரட்டிப்பு/i],
 ['pressure','Rushed or threatened',/\b(?:within \d+\s*(?:minutes?|hours?)|immediately|last chance|odane|arrest\w*|threaten\w*|miratt?\w*)\b|உடனடியாக|மிரட்ட|கைது/i]
]
const NEGATED=/\b(?:never|not|no|without|didn'?t|doesn'?t|don'?t)\b[^.!?]{0,24}$/i
function warningSigns(r){
 const out=[],story=r.story
 for(const [id,label,re] of SIGNS){
  const m=re.exec(story)
  if(m&&!NEGATED.test(story.slice(Math.max(0,m.index-40),m.index)))out.push({id,label,strength:'weak',start:m.index,end:m.index+m[0].length,reason:'The complaint says “'+m[0]+'”.'})
 }
 for(const c of r.watchlist?.checks||[])for(const m of c.matches){
  if(m.list==='reported'&&m.type==='exact')out.unshift({id:'reported-site',label:'Previously reported site',strength:'strong',reason:m.reason})
  else if(c.status==='lookalike')out.unshift({id:'lookalike',label:'Look-alike site',strength:'strong',reason:m.reason})
 }
 // SEBI asks registered brokers and funds to collect through IDs ending in @valid<bank>.
 const claim=/\b(?:sebi|brokers?|mutual funds?|demat|stock market|ipo)\b|பங்குச் சந்தை/i.exec(story)
 const ids=[...(r.findings||[]).filter(f=>f.kind==='upi'&&['observed','inferred'].includes(f.status)).map(f=>f.value),r.payee].filter(v=>v.includes('@')&&!v.startsWith('@'))
 const bad=ids.find(v=>!/@valid[a-z]+$/i.test(v))
 if(claim&&bad)out.push({id:'sebi-upi',label:'Broker without a @valid payment ID',strength:'weak',start:claim.index,end:claim.index+claim[0].length,reason:'It mentions “'+claim[0]+'” but the payment ID '+bad+' does not use the @valid form registered brokers use. This is a prompt to check, not proof.'})
 const seen=new Set()
 return out.filter(s=>!seen.has(s.id)&&seen.add(s.id))
}

// ---- Keys that can join complaints ----
const KEY_LABEL={payment:'Payment ID',phone:'Phone or WhatsApp',contact:'Reported contact',site:'Site',telegram:'Telegram',instagram:'Instagram',facebook:'Facebook',account:'Bank account',crypto:'Coin wallet',wording:'Similar wording',amount:'Same unusual amount',brand:'Imitates the same site',handle:'Same handle, platform unclear'}
const phoneKey=v=>{const d=v.replace(/\D/g,'');return d.length===10?'+91'+d:d.length===12&&d.startsWith('91')?'+'+d:d.length===11&&d[0]==='0'?'+91'+d.slice(1):null}
function keysOf(r){
 const strong=new Map(),weak=new Map(),add=(map,type,value,from)=>{const k=type+'|'+value;if(!map.has(k))map.set(k,{type,value,from})}
 const usable=f=>f.status==='observed'||f.status==='inferred'
 if(r.payee)add(strong,'payment',r.payee.toLowerCase(),'record')
 if(r.contact&&r.role==='reported'){const p=phoneKey(r.contact);p?add(strong,'phone',p,'record'):add(strong,'contact',r.contact.toLowerCase(),'record')}
 const genuine=new Set((r.watchlist?.checks||[]).filter(c=>c.matches.some(m=>m.type==='exact'&&m.list==='genuine')).map(c=>c.host))
 for(const f of r.findings||[]){
  if(f.kind==='handle'&&f.status==='unknown')add(weak,'handle',f.value,'text')
  if(!usable(f))continue
  if(f.kind==='upi')add(strong,'payment',f.value,'text')
  else if((f.kind==='phone'||f.kind==='whatsapp')&&f.value[0]==='+')add(strong,'phone',f.value,'text')
  else if(['telegram','instagram','facebook','account','crypto'].includes(f.kind))add(strong,f.kind,f.value,'text')
  else if(f.kind==='domain'&&!genuine.has(f.value.replace(/^www\./,'')))add(strong,'site',f.value.replace(/^www\./,''),'text')
 }
 for(const c of r.watchlist?.checks||[])if(c.status==='lookalike')add(weak,'brand',c.matches[0].reference,'text')
 for(const m of r.story.matchAll(/(?:₹|\brs\.?|\binr)\s*([\d,]{4,12})/gi)){const n=Number(m[1].replace(/,/g,''));if(n>=1000&&n%500)add(weak,'amount','₹'+n.toLocaleString('en-IN'),'text')}
 return {strong:[...strong.values()],weak:[...weak.values()]}
}
const STOP=new Set('the and was were for that this with from they them then have had has but not you your his her him she their our are who when what which into after before told said asked and paid money send sent nan oru avanga enna athu inga anga illa naan'.split(' '))
function wordSet(r){
 let s=r.story
 for(const f of [...r.findings||[]].sort((a,b)=>b.start-a.start))s=s.slice(0,f.start)+' '+s.slice(f.end)
 return new Set((s.toLowerCase().match(/[\p{L}\p{M}]{3,}/gu)||[]).filter(w=>!STOP.has(w)))
}
const COMMON_TYPES=3
// Wording and amount both come from the scammer's script, so together they are one clue, not two.
const clues=p=>new Set(p.basis.map(b=>b.kind==='amount'||b.kind==='wording'?'script':b.kind)).size
function findCampaigns(results){
 const byId=new Map(results.map(r=>[r.id,r])),keys=new Map(results.map(r=>[r.id,keysOf(r)])),type=new Map(results.map(r=>[r.id,scamType(r.story)]))
 const parent=new Map(results.map(r=>[r.id,r.id])),find=x=>{while(parent.get(x)!==x){parent.set(x,parent.get(parent.get(x)));x=parent.get(x)}return x}
 const join=(a,b)=>parent.set(find(a),find(b))
 const groups=new Map(),notJoined=[]
 for(const [id,k] of keys)for(const s of k.strong){const g=s.type+'|'+s.value;if(!groups.has(g))groups.set(g,{type:s.type,value:s.value,ids:[]});groups.get(g).ids.push(id)}
 const shared=[]
 for(const g of groups.values()){
  if(g.ids.length<2)continue
  const kinds=new Set(g.ids.map(id=>type.get(id).id).filter(t=>t!=='unknown'))
  if(kinds.size>=COMMON_TYPES){notJoined.push({ids:g.ids,kind:'common',value:g.value,reason:g.value+' appears in '+kinds.size+' different kinds of scam, so it looks like a common service. Sharing it is not enough.'});continue}
  shared.push(g);for(const id of g.ids.slice(1))join(g.ids[0],id)
 }
 // Weak evidence: count how many different kinds two complaints share.
 const pairs=new Map(),pair=(a,b,kind,value)=>{const k=a<b?a+'\0'+b:b+'\0'+a;if(!pairs.has(k))pairs.set(k,{a:a<b?a:b,b:a<b?b:a,basis:[]});const p=pairs.get(k);if(!p.basis.some(x=>x.kind===kind))p.basis.push({kind,value})}
 const weakGroups=new Map()
 for(const [id,k] of keys)for(const w of k.weak){const g=w.type+'|'+w.value;if(!weakGroups.has(g))weakGroups.set(g,{type:w.type,value:w.value,ids:[]});weakGroups.get(g).ids.push(id)}
 for(const g of weakGroups.values())if(g.ids.length<60)for(let i=0;i<g.ids.length;i++)for(let j=i+1;j<g.ids.length;j++)pair(g.ids[i],g.ids[j],g.type,g.value)
 const sets=results.map(r=>[r.id,wordSet(r)]).filter(x=>x[1].size>=5)
 for(let i=0;i<sets.length;i++)for(let j=i+1;j<sets.length;j++){
  const [a,A]=sets[i],[b,B]=sets[j],small=A.size<B.size?A:B,big=small===A?B:A
  if(small.size<big.size*.5)continue
  let both=0;for(const w of small)if(big.has(w))both++
  const score=both/(A.size+B.size-both)
  if(both>=4&&score>=.5)pair(a,b,'wording',Math.round(score*100)+'% of the words')
 }
 const weakLinks=[]
 for(const p of pairs.values()){
  if(clues(p)>=2){if(find(p.a)!==find(p.b)||shared.every(g=>!g.ids.includes(p.a)||!g.ids.includes(p.b)))weakLinks.push(p);join(p.a,p.b)}
 }
 for(const p of pairs.values())if(clues(p)<2&&find(p.a)!==find(p.b))notJoined.push({ids:[p.a,p.b],kind:'one-weak',value:p.basis[0].value,reason:'Only one weak clue: '+p.basis.map(b=>KEY_LABEL[b.kind].toLowerCase()+' ('+b.value+')').join(' and ')+'. Two independent ones are needed.'})
 for(const r of results)for(const l of r.links||[])if(l.status==='excluded'&&r.id<l.otherId&&find(r.id)!==find(l.otherId))notJoined.push({ids:[r.id,l.otherId],kind:'role',value:r.contact,reason:l.reason})
 const members=new Map()
 for(const r of results){const k=find(r.id);if(!members.has(k))members.set(k,[]);members.get(k).push(r)}
 const campaigns=[...members.values()].filter(m=>m.length>1).map(m=>{
  const ids=m.map(r=>r.id),inside=new Set(ids),count={},dates=m.map(r=>r.date).filter(Boolean).sort()
  for(const id of ids){const t=type.get(id);if(t.id!=='unknown')(count[t.id]??={n:0,label:t.label}).n++}
  const top=Object.entries(count).sort((a,b)=>b[1].n-a[1].n)[0]
  const used=shared.filter(g=>inside.has(g.ids[0])).sort((a,b)=>b.ids.length-a.ids.length).map(g=>({...g,label:KEY_LABEL[g.type]}))
  const lead=used.find(g=>g.type==='site')||used[0]
  const districts=[...new Set(m.map(r=>r.district))]
  return {id:'C-'+[...ids].sort()[0],type:top?.[0]||'unknown',label:top?.[1].label||'Type not clear',lead:lead?.value||'Similar complaints',complaints:ids,districts,keys:used,weakLinks:weakLinks.filter(p=>inside.has(p.a)),first:dates[0]||'',last:dates[dates.length-1]||'',
   signs:[...new Set(m.flatMap(r=>(r.signs||[]).filter(s=>s.strength==='strong').map(s=>s.label)))],notJoined:notJoined.filter(n=>n.ids.some(id=>inside.has(id)))}
 }).sort((a,b)=>b.complaints.length-a.complaints.length||(a.id<b.id?-1:1))
 return {campaigns,notJoined}
}

// ---- Trend: two complete seven-day windows, never a guess from sparse data ----
const DAY=864e5,iso=t=>new Date(t).toISOString().slice(0,10)
const MIN_COUNT=5,MIN_CHANGE=3
function trend(results){
 const dated=results.filter(r=>r.date).map(r=>({t:Date.parse(r.date),type:scamType(r.story)}))
 if(!dated.length)return {status:'unknown',reason:'These complaints have no dates.',days:[],types:[]}
 const last=Math.max(...dated.map(d=>d.t)),first=Math.min(...dated.map(d=>d.t)),start=last-13*DAY
 const days=Array.from({length:14},(_,i)=>{const t=start+i*DAY;return {date:iso(t),count:dated.filter(d=>d.t===t).length,window:i<7?'before':'now'}})
 if(first>start)return {status:'unknown',reason:'Less than 14 days of dated complaints, so two full weeks cannot be compared.',days,types:[]}
 const types=[...TYPES.map(([id,label])=>({id,label})),{id:'unknown',label:'Type not clear'}].map(t=>{
  const of=dated.filter(d=>d.type.id===t.id),now=of.filter(d=>d.t>last-7*DAY).length,before=of.filter(d=>d.t<=last-7*DAY&&d.t>=start).length,change=now-before
  const status=Math.max(now,before)<MIN_COUNT?'few':Math.abs(change)<MIN_CHANGE?'steady':change>0?'rising':'falling'
  return {...t,now,before,change,status}
 }).filter(t=>t.now||t.before).sort((a,b)=>b.now-a.now)
 return {status:'ok',reason:'',days,types,now:{from:iso(last-6*DAY),to:iso(last)},before:{from:iso(start),to:iso(last-7*DAY)}}
}
function review(rows,options={}){
 if(options.demoWatchlist===true)options={...options,watchlist:K.watchlist||K.demoWatchlist}
 const results=K.analyze(rows,options).map(r=>({...r,type:scamType(r.story)}))
 for(const r of results)r.signs=warningSigns(r)
 const {campaigns,notJoined}=findCampaigns(results)
 for(const c of campaigns)for(const id of c.complaints)results.find(r=>r.id===id).campaign=c.id
 return {results,campaigns,notJoined,trend:trend(results)}
}
Object.assign(K,{keysOf,phoneKey,scamType,warningSigns,findCampaigns,trend,review,KEY_LABEL})
})(globalThis)
