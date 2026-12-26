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
const KEY_LABEL={utr:'Same transaction number',profile:'Profile on another service',ip:'Internet address',app:'Same app file',payment:'Payment ID',phone:'Phone or WhatsApp',contact:'Reported contact',site:'Site',telegram:'Telegram',instagram:'Instagram',facebook:'Facebook',account:'Bank account',crypto:'Coin wallet',wording:'Similar wording',amount:'Same unusual amount',brand:'Imitates the same site',handle:'Same handle, platform unclear'}
const phoneKey=v=>{const d=v.replace(/\D/g,'');return d.length===10?'+91'+d:d.length===12&&d.startsWith('91')?'+'+d:d.length===11&&d[0]==='0'?'+91'+d.slice(1):null}
function keysOf(r){
 const strong=new Map(),weak=new Map(),add=(map,type,value,from)=>{const k=type+'|'+value;if(!map.has(k))map.set(k,{type,value,from})}
 const usable=f=>f.status==='observed'||f.status==='inferred'
 if(r.payee)add(strong,'payment',r.payee.toLowerCase(),'record')
 if(r.contact&&r.role==='reported'){const p=phoneKey(r.contact);p?add(strong,'phone',p,'record'):add(strong,'contact',r.contact.toLowerCase(),'record')}
 const named=K.sitesNamed(r),genuine=new Set((r.watchlist?.checks||[]).filter(c=>c.matches.some(m=>m.type==='exact'&&m.list==='genuine')).map(c=>c.host))
 for(const f of r.findings||[]){
  if(f.kind==='handle'&&f.status==='unknown')add(weak,'handle',f.value,'text')
  if(!usable(f))continue
  if(f.kind==='upi')add(strong,'payment',f.value,'text')
  else if((f.kind==='phone'||f.kind==='whatsapp')&&f.value[0]==='+')add(strong,'phone',f.value,'text')
  else if(['telegram','instagram','facebook','account','crypto'].includes(f.kind))add(strong,f.kind,f.value,'text')
  else if(f.kind==='profile'||f.kind==='utr')add(strong,f.kind,f.value,'text')
  else if(f.kind==='ip'||f.kind==='app')add(weak,f.kind,f.value.toLowerCase(),'text')
  // A big service such as Google Forms proves nothing, so only the single page on it counts as a shared site.
  else if(f.kind==='domain'){const h=f.value.replace(/^www\./,'');if(!genuine.has(h)&&(h.includes('/')||named.sites.includes(h)))add(strong,'site',h,'text')}
  else if(f.kind==='url'){const p=K.sharedPage(f.value);if(p&&!r.findings.some(x=>['telegram','instagram','facebook','whatsapp','profile'].includes(x.kind)&&x.start<f.end&&f.start<x.end))add(strong,'site',p.key,'text')}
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
// Two stories count as alike when at least half of all their words are shared. Such a pair always has a word in common among the rarest words of both,
// so KAVAL compares only those pairs and still finds every one of them.
function alikeStories(sets,on){
 const count=new Map(),at=new Map();for(const [,A] of sets)for(const w of A)count.set(w,(count.get(w)||0)+1)
 const rare=sets.map(([,A])=>[...A].sort((x,y)=>count.get(x)-count.get(y)||(x<y?-1:1)).slice(0,A.size-Math.ceil(A.size/2)+1))
 rare.forEach((words,i)=>{for(const w of words){const l=at.get(w);l?l.push(i):at.set(w,[i])}})
 const seen=new Int32Array(sets.length).fill(-1)
 for(let i=0;i<sets.length;i++){
  const A=sets[i][1],near=[];for(const w of rare[i])for(const j of at.get(w))if(j>i&&seen[j]!==i){seen[j]=i;near.push(j)}
  for(const j of near.sort((x,y)=>x-y)){
   const B=sets[j][1],small=A.size<B.size?A:B,big=small===A?B:A
   if(small.size<big.size*.5)continue
   let both=0;for(const w of small)if(big.has(w))both++
   const score=both/(A.size+B.size-both)
   if(both>=4&&score>=.5)on(i,j,Math.round(score*100))
  }
 }
}
// A growing list of whole numbers. A day with 5,000 complaints can have millions of stories that are only alike, too many for ordinary objects.
function numbers(){let a=new Uint32Array(1024),n=0;return {push(v){if(n===a.length){const b=new Uint32Array(n*2);b.set(a);a=b}a[n++]=v},get size(){return n},at:i=>a[i]}}
const oneWeak=p=>({ids:[p.a,p.b],kind:'one-weak',value:p.basis[0].value,reason:'Only one weak clue: '+p.basis.map(b=>KEY_LABEL[b.kind].toLowerCase()+' ('+b.value+')').join(' and ')+'. Two independent ones are needed.'})
// cuts: links that an officer took out, each with a reason. A clue that joins nobody, one pair of complaints, or one complaint that stands alone.
function findCampaigns(results,{most=60,all=500,cuts=[]}={}){
 const pairKey=(a,b)=>a<b?a+'\0'+b:b+'\0'+a,off={clue:new Map,pair:new Map,out:new Map},byHand=[],took=(c,ids,value)=>byHand.push({ids,kind:'officer',value,reason:value+(c.known?' is known to be fine. ':' was taken out as a link. ')+(c.by||'An officer')+': '+(c.reason||'no reason given')})
 for(const c of cuts)off[c.what]?.set(c.what==='pair'?pairKey(c.a,c.b):c.a,c)
 const byId=new Map(results.map(r=>[r.id,r])),keys=new Map(results.map(r=>[r.id,keysOf(r)])),type=new Map(results.map(r=>[r.id,scamType(r.story)]))
 const parent=new Map(results.map(r=>[r.id,r.id])),find=x=>{while(parent.get(x)!==x){parent.set(x,parent.get(parent.get(x)));x=parent.get(x)}return x}
 const join=(a,b)=>parent.set(find(a),find(b))
 const groups=new Map(),common=[],role=[],weakOnes=[]
 // An account number is written with or without its branch code. It is the same account, unless two banks are named with it.
 const banks=new Map;for(const k of keys.values())for(const s of k.strong)if(s.type==='account'){const [n,code]=s.value.split(' ');if(code)banks.set(n,(banks.get(n)||new Set).add(code.slice(0,4)))}
 const plain=s=>s.type==='account'&&!(banks.get(s.value.split(' ')[0])?.size>1)?s.value.split(' ')[0]:s.value
 for(const [id,k] of keys)if(!off.out.has(id))for(const s of k.strong){const value=plain(s),g=s.type+'|'+value;if(!groups.has(g))groups.set(g,{type:s.type,value,ids:[]});const l=groups.get(g).ids;if(l.at(-1)!==id)l.push(id)}
 const shared=[]
 for(const g of groups.values()){
  if(g.ids.length<2)continue
  const no=off.clue.get(g.type+'|'+g.value);if(no){took(no,g.ids,g.value);continue}
  const kinds=new Set(g.ids.map(id=>type.get(id).id).filter(t=>t!=='unknown'))
  if(kinds.size>=COMMON_TYPES){common.push({ids:g.ids,kind:'common',value:g.value,reason:g.value+' appears in '+kinds.size+' different kinds of scam, so it looks like a common service. Sharing it is not enough.'});continue}
  shared.push(g);for(const id of g.ids.slice(1))join(g.ids[0],id)
 }
 // Weak evidence: count how many different kinds two complaints share.
 const pairs=new Map(),pair=(a,b,kind,value)=>{const k=pairKey(a,b);if(!pairs.has(k))pairs.set(k,{a:a<b?a:b,b:a<b?b:a,basis:[]});const p=pairs.get(k);if(!p.basis.some(x=>x.kind===kind))p.basis.push({kind,value})}
 const weakGroups=new Map()
 for(const [id,k] of keys)if(!off.out.has(id))for(const w of k.weak){const g=w.type+'|'+w.value;if(!weakGroups.has(g))weakGroups.set(g,{type:w.type,value:w.value,ids:[]});weakGroups.get(g).ids.push(id)}
 for(const [k,g] of weakGroups)if(g.ids.length>1&&g.ids.length<60)if(off.clue.has(k))took(off.clue.get(k),g.ids,g.value);else for(let i=0;i<g.ids.length;i++)for(let j=i+1;j<g.ids.length;j++)pair(g.ids[i],g.ids[j],g.type,g.value)
 const sets=results.map(r=>[r.id,wordSet(r)]).filter(x=>x[1].size>=5)
 // Alike words alone never join. Such a pair is only written down, in few bytes, and looked at again when all groups are known.
 const alikeA=numbers(),alikeB=numbers(),alikeBy=numbers(),withWeak=new Set;for(const p of pairs.values()){withWeak.add(p.a);withWeak.add(p.b)}
 alikeStories(sets,(i,j,percent)=>{const a=sets[i][0],b=sets[j][0];if(withWeak.has(a)&&withWeak.has(b)&&pairs.has(pairKey(a,b)))pair(a,b,'wording',percent+'% of the words');else{alikeA.push(i);alikeB.push(j);alikeBy.push(percent)}})
 const weakLinks=[],within=new Map();shared.forEach((g,i)=>{for(const id of g.ids){if(!within.has(id))within.set(id,new Set);within.get(id).add(i)}})
 const together=(a,b)=>{const x=within.get(a),y=within.get(b);if(x&&y)for(const i of x)if(y.has(i))return true;return false}
 for(const p of pairs.values()){
  if(clues(p)>=2){const no=off.pair.get(pairKey(p.a,p.b));if(no){took(no,[p.a,p.b],p.basis.map(b=>b.value).join(' and '));continue}if(find(p.a)!==find(p.b)||!together(p.a,p.b))weakLinks.push(p);join(p.a,p.b)}
 }
 for(const p of pairs.values())if(clues(p)<2&&find(p.a)!==find(p.b))weakOnes.push(oneWeak(p))
 for(const r of results)for(const l of r.links||[])if(l.status==='excluded'&&r.id<l.otherId&&find(r.id)!==find(l.otherId))role.push({ids:[r.id,l.otherId],kind:'role',value:r.contact,reason:l.reason})
 for(const [id,c] of off.out)if(byId.has(id))took(c,[id],id)
 const members=new Map()
 for(const r of results){const k=find(r.id);if(!members.has(k))members.set(k,[]);members.get(k).push(r)}
 // What was kept apart, for each group and in all. Long lists are cut for the screen and for memory, but the full number is always given.
 const ties=new Map();for(const p of weakLinks){const k=find(p.a);if(!ties.has(k))ties.set(k,[]);ties.get(k).push(p)}
 const list=()=>({hand:[],common:[],weak:[],words:[],role:[],count:0}),whole=list(),group=new Map(),cut=(l,n)=>(l.count>n?[...l.hand,...l.common,...l.role,...l.weak,...l.words].slice(0,n):[...l.hand,...l.common,...l.weak,...l.words,...l.role])
 for(const [k,m] of members)if(m.length>1)group.set(k,list())
 let apart=0;const pairsSeen=new Set,inPair=new Set
 for(const [k,some] of [['hand',byHand],['common',common],['weak',weakOnes],['role',role]])for(const n of some){
  const to=new Set(n.ids.map(find).filter(x=>group.has(x)));for(const l of [whole,...[...to].map(x=>group.get(x))]){l[k].push(n);l.count++}
  const key=n.ids.join();if(to.size&&!pairsSeen.has(key)){pairsSeen.add(key);apart++}for(const id of n.ids)inPair.add(id)
 }
 const root=sets.map(([id])=>find(id)),mineOf=root.map(k=>group.get(k))
 for(let n=0;n<alikeA.size;n++){
  const i=alikeA.at(n),j=alikeB.at(n);if(root[i]===root[j])continue
  const x=mineOf[i],y=mineOf[j],a=sets[i][0]<sets[j][0]?sets[i][0]:sets[j][0],b=a===sets[i][0]?sets[j][0]:sets[i][0];let said
  const say=()=>said||=oneWeak({a,b,basis:[{kind:'wording',value:alikeBy.at(n)+'% of the words'}]})
  whole.count++;if(whole.words.length<all)whole.words.push(say())
  if(x){x.count++;if(x.words.length<most)x.words.push(say())}if(y){y.count++;if(y.words.length<most)y.words.push(say())}
  if((x||y)&&!(inPair.has(a)&&inPair.has(b)&&pairsSeen.has(a+','+b)))apart++
 }
 const campaigns=[...members.values()].filter(m=>m.length>1).map(m=>{
  const ids=m.map(r=>r.id),key=find(ids[0]),mine=group.get(key),inside=new Set(ids),count={},dates=m.map(r=>r.date).filter(Boolean).sort()
  for(const id of ids){const t=type.get(id);if(t.id!=='unknown')(count[t.id]??={n:0,label:t.label}).n++}
  const top=Object.entries(count).sort((a,b)=>b[1].n-a[1].n)[0]
  const used=shared.filter(g=>inside.has(g.ids[0])).sort((a,b)=>b.ids.length-a.ids.length).map(g=>({...g,label:KEY_LABEL[g.type]}))
  const lead=used.find(g=>g.type==='site')||used[0]
  const districts=[...new Set(m.map(r=>r.district))]
  return {id:'C-'+[...ids].sort()[0],type:top?.[0]||'unknown',label:top?.[1].label||'Type not clear',lead:lead?.value||'Similar complaints',complaints:ids,districts,keys:used,weakLinks:(ties.get(key)||[]).slice(0,all),first:dates[0]||'',last:dates[dates.length-1]||'',
   signs:[...new Set(m.flatMap(r=>(r.signs||[]).filter(s=>s.strength==='strong').map(s=>s.label)))],notJoined:cut(mine,most),notJoinedCount:mine.count}
 }).sort((a,b)=>b.complaints.length-a.complaints.length||(a.id<b.id?-1:1))
 return {campaigns,notJoined:cut(whole,all),notJoinedCount:whole.count,apart}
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
// Every complaint read by the rules, without comparing them with each other.
const readRows=(rows,options={})=>K.analyze(rows,options).map(r=>({...r,type:scamType(r.story),...K.sitesNamed(r)}))
function review(rows,options={}){
 if(options.demoWatchlist===true)options={...options,watchlist:K.watchlist||K.demoWatchlist}
 const results=readRows(rows,options)
 for(const r of results)r.signs=warningSigns(r)
 const {campaigns,...rest}=findCampaigns(results,{cuts:options.cuts||[]}),byId=new Map(results.map(r=>[r.id,r]))
 for(const c of campaigns)for(const id of c.complaints)byId.get(id).campaign=c.id
 return {results,campaigns,...rest,trend:trend(results)}
}
Object.assign(K,{keysOf,phoneKey,scamType,warningSigns,findCampaigns,trend,readRows,review,KEY_LABEL})
})(globalThis)
