// What KAVAL remembers about a payment ID, a phone number, a profile or any other clue, from every file opened so far.
// It uses the same words as the Websites page. It only repeats what was said, and it never calls a clue safe.
(function(root){
const K=root.Kaval,{plural,sayDay}=K.riskTools
const GROUP={upi:'payment',phone:'phone',whatsapp:'phone',account:'account',crypto:'crypto',telegram:'telegram',instagram:'instagram',facebook:'facebook',profile:'profile',email:'email',handle:'handle',paylink:'paylink',utr:'utr',app:'app'}
const NAME={payment:'payment ID',phone:'phone number',account:'bank account',crypto:'coin wallet',telegram:'Telegram name',instagram:'Instagram name',facebook:'Facebook page',profile:'profile',email:'email address',handle:'handle',paylink:'payment link',utr:'transaction number',app:'app file',site:'site'}
// The name of a clue in the memory. A bank account is written with or without its branch code, and it is the same account.
const clueKey=f=>GROUP[f.kind]?GROUP[f.kind]+'|'+(f.kind==='account'?f.value.split(' ')[0]:f.value):f.kind==='domain'?'site|'+f.value:''
// Every clue of one complaint that is worth remembering. A branch code or an internet address belongs to many people, so it is left out.
function clueKeys(r){
 const out=new Set(),add=(kind,value)=>{if(value)out.add(kind+'|'+value)}
 if(r.payee?.includes('@'))add('payment',K.tidyClue('payment',r.payee))
 if(r.contact&&r.role==='reported')add('phone',K.phoneKey(r.contact))
 for(const f of r.findings||[])if(GROUP[f.kind]&&(f.status==='observed'||f.status==='inferred')&&(GROUP[f.kind]!=='phone'||f.value[0]==='+'))out.add(clueKey(f))
 const s=r.sites?r:K.sitesNamed(r);for(const h of [...s.sites,...s.pages])add('site',h)
 return [...out]
}
// One file in short: what each complaint names. Kept in the database, so older files need not be worked through again.
const fileMemory=(rows,options={})=>K.readRows(rows,options).map(r=>({id:r.id,type:r.type.id,typeLabel:r.type.label,sites:[...r.sites,...r.pages],pages:r.pages,ids:[...new Set(r.findings.filter(f=>['upi','account','crypto'].includes(f.kind)&&f.status!=='excluded').map(f=>f.value))],keys:clueKeys(r)}))
/* mine: {complaint: [clue]}  others: {clue: [{id,batch,name,at}]}, complaints in other files, newest first
   records, i4c: what lists, banks and I4C said  papers: {clue: [{what,ref,at}]}  says: {clue: {state,reason,by,at}}  sites: {host: status} */
function known({mine={},others={},records=[],i4c=[],papers={},says={},sites={},watchlist}){
 const word=K.SITE_STATUS,clues=Object.create(null),of=Object.create(null),here=new Map,lists=new Map,push=(m,k,x)=>{m.has(k)?m.get(k).push(x):m.set(k,[x])}
 for(const [id,keys] of Object.entries(mine))for(const k of keys)push(here,k,id)
 for(const r of records)if(here.has(r.kind+'|'+r.value))push(lists,r.kind+'|'+r.value,r)
 for(const c of i4c)if(c.state==='confirmed'&&c.outcome==='found'&&here.has(c.kind+'|'+c.value))push(lists,c.kind+'|'+c.value,{label:'I4C, looked up by hand',word:'reported',state:'reported',on:c.at.slice(0,10),ref:c.ref})
 for(const w of watchlist||K.watchlist)if(here.has('site|'+w.host))push(lists,'site|'+w.host,{label:'KAVAL practice list',word:w.list,state:w.list,on:'',ref:w.name})
 for(const [key,ids] of here){
  const at=key.indexOf('|'),kind=key.slice(0,at),value=key.slice(at+1),has=[],add=(id,why)=>has.push({id,label:word[id],why}),said=lists.get(key)||[],latest=new Map
  for(const r of [...said].sort((a,b)=>a.on<b.on?1:-1))if(!latest.has(r.source||r.label))latest.set(r.source||r.label,r)
  const live=[...latest.values()],say=r=>`${r.label}: ${r.word}${r.on?' on '+sayDay(r.on):''}${r.ref?', '+r.ref:''}.`,black=live.find(r=>r.source==='blacklist'&&['blacklisted','blocked'].includes(r.word)),listed=live.find(r=>['reported','suspected'].includes(r.state)&&r!==black),fine=live.find(r=>r.state==='genuine'),stopped=live.find(r=>r.state==='stopped'&&r!==black),word1=says[key],old=others[key]||[],done=papers[key]||[],n=new Set([...ids,...old.map(o=>o.id)]).size,files=new Set(old.map(o=>o.batch)).size
  const genuine=word1?.state==='genuine'||fine
  if(genuine&&(black||listed))add('clash',`${word1?.state==='genuine'?word1.by:fine.label} calls it genuine and ${(black||listed).label} does not. Ask both how they know.`)
  if(word1?.state==='genuine')add('genuine',`${word1.by} said on ${sayDay(word1.at)}: ${word1.reason}`);else if(fine)add('genuine',say(fine))
  if(black)add('blacklisted',say(black)+(black.reason?' '+black.reason+'.':''))
  if(done.length)add('actioned',`${done[0].what} ${done[0].ref} on ${sayDay(done[0].at)}.`);else if(stopped)add('actioned',say(stopped))
  if(word1?.state==='watch')add('watching',`${word1.by} asked KAVAL to watch for it on ${sayDay(word1.at)}${word1.reason?': '+word1.reason:'.'}`)
  if(listed||n>1)add('reported',[n>1?`Named in ${plural(n,'complaint')}${files?`, ${old.length} of them in ${files===1?'another file':files+' other files'}`:''}.`:'',listed?say(listed):''].filter(Boolean).join(' '))
  if(!has.length)add('new',`No other complaint, list or paper in KAVAL names this ${NAME[kind]||'clue'}.`)
  const s=kind==='site'&&sites[value];if(s&&s.id!=='new'){for(const x of [s,...(s.also||[])])if(!has.some(h=>h.id===x.id))has.push({id:x.id,label:x.label,why:x.why});const i=has.findIndex(h=>h.id===s.id);if(i>0)has.unshift(...has.splice(i,1));const none=has.findIndex(h=>h.id==='new');if(none>=0)has.splice(none,1)}
  // Known from before: something outside this file already says something about it.
  const before=!!(old.length||said.length||done.length||word1||s&&['blacklisted','actioned','watching','genuine','clash'].includes(s.id))
  if(has[0].id==='new')continue // new clues need no line of their own
  clues[key]={kind,value,name:NAME[kind]||'clue',status:{...has[0],also:has.slice(1)},before,here:ids.length,seen:old.slice(0,5),more:Math.max(0,old.length-5),files,...(word1?{said:word1}:{})}
  if(before)for(const id of ids)(of[id]||=[]).push(key)
 }
 const count={};let fresh=0;for(const k of here.keys()){const c=clues[k];if(!c)fresh++;else count[c.status.id]=(count[c.status.id]||0)+1}
 return {clues,of,count:{...count,new:(count.new||0)+fresh},back:Object.values(clues).filter(c=>c.said?.state==='watch').map(c=>({kind:c.kind,value:c.value,here:c.here,reason:c.said.reason}))}
}
// For the results file: one line of words for each complaint.
const RANK=['clash','blacklisted','actioned','watching','reported','genuine','new']
const knownWords=k=>Object.fromEntries(Object.entries(k.of).map(([id,keys])=>[id,keys.map(x=>k.clues[x]).sort((a,b)=>RANK.indexOf(a.status.id)-RANK.indexOf(b.status.id)).map(c=>`${c.value}: ${c.status.label}. ${c.status.why}`).join(' | ')]))
Object.assign(K,{clueKeys,fileMemory,known,knownWords,clueKey})
})(globalThis)
