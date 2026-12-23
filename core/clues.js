// Unclear clues and the officer's own marks. Classic script, loaded after address.js.
// People write "nine eight four double zero" or "name at the rate ybl". Fixed rules read these.
// A local AI may point at more words, but the value is always worked out here, never by the AI.
(function(root){
const K=root.Kaval
const SAID=Object.fromEntries(`0 zero oh o nil poojyam pujyam poojiyam poojjiyam பூஜ்யம் பூஜ்ஜியம் பூச்சியம் சைபர் ௦
1 one onnu ondru onru ஒன்று ஒண்ணு ஒன்னு ௧
2 two rendu irandu randu இரண்டு ரெண்டு ௨
3 three moonu munu moondru muunu மூன்று மூணு ௩
4 four naalu nalu naangu naanku நான்கு நாலு ௪
5 five anju aindhu ainthu ஐந்து அஞ்சு ௫
6 six aaru aru ஆறு ௬
7 seven ezhu yezhu yelu elu ஏழு ௭
8 eight ettu yettu எட்டு ௮
9 nine ombathu onbathu ombadhu onbadhu ஒன்பது ஒம்பது ௯`.split('\n').flatMap(l=>{const [d,...w]=l.split(' ');return w.map(x=>[x,d])}))
const TIMES={double:2,triple:3,rettai:2,இரட்டை:2}
const UPI='ybl|ibl|axl|upi|apl|paytm|okaxis|okhdfcbank|okicici|oksbi|sbi|icici|hdfcbank|axisbank|kotak|yesbank|idfcbank|idfcfirst|idbi|federal|freecharge|waaxis|waicici|wasbi|cnrb|pnb|iob|indianbank|kvb|tmb|valid[a-z]+'
const TLD='com|in|org|net|co|xyz|top|shop|online|site|store|info|live|click|app|vip|club|example'
const kindOf={phone:['phone','whatsapp'],payment:['upi'],upi:['upi'],site:['domain','url'],domain:['domain','url'],telegram:['telegram']}
// The part before the @, whose dots may be written as words too.
const ID='[a-z0-9][a-z0-9._-]{1,40}(?:\\s*(?:\\(\\s*dot\\s*\\)|\\s+dot\\s+)\\s*[a-z0-9][a-z0-9_-]{0,40}){0,3}',noDots=s=>s.replace(/\s*(?:\(\s*dot\s*\)|\s+dot\s+)\s*/gi,'.')
function spokenClues(story,known=[]){
 const out=[],taken=(s,t)=>known.some(f=>f.start<t&&s<f.end)||out.some(f=>f.start<t&&s<f.end),add=(kind,value,start,end,reason)=>{if(!taken(start,end))out.push({kind,value,start,end,quote:story.slice(start,end),reason})}
 // Digits said as words, possibly mixed with written digits.
 const words=[...story.matchAll(/[\p{L}\p{M}]+|[௦-௯]|\d+/gu)].map(m=>({w:m[0].toLowerCase(),s:m.index,e:m.index+m[0].length}))
 for(let i=0;i<words.length;i++){
  let digits='',spoken=0,j=i,times=1,end=0
  for(;j<words.length;j++){
   const {w,s}=words[j]
   if(j>i&&!/^[\s,.\-–:]{0,3}$/.test(story.slice(words[j-1].e,s)))break
   if(TIMES[w]){times=TIMES[w];continue}
   if(/^\d+$/.test(w)&&w.length<11)digits+=w.repeat(times);else if(SAID[w]!==undefined){digits+=SAID[w].repeat(times);spoken++}else break
   times=1;end=words[j].e
  }
  if(spoken>=2&&digits.length>=10){
   const d=/^(?:0|91)?([6-9]\d{9})$/.exec(digits)
   if(d)add('phone','+91'+d[1],words[i].s,end,/^[௦-௯\s,.–:-]+$/.test(story.slice(words[i].s,end))?'The number is in Tamil digits.':'The digits are written as words.')
   i=j-1
  }
 }
 for(const m of story.matchAll(new RegExp(`(?<![\\p{L}\\p{N}.])(${ID})\\s*(?:\\(\\s*at\\s*\\)|\\[\\s*at\\s*\\]|\\bat the rate(?: of)?\\b|\\b@ the rate\\b)\\s*(${UPI})(?![a-z0-9.])`,'giu')))add('upi',(noDots(m[1])+'@'+m[2]).toLowerCase(),m.index,m.index+m[0].length,'The @ is written as words.')
 // A bare "at" counts only before an ending that is not also a word or a bank: "paid at SBI" is not an ID.
 for(const m of story.matchAll(new RegExp(`(?<![\\p{L}\\p{N}.])(${ID})\\s+at\\s+(ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|waaxis|waicici|wasbi)(?![a-z0-9.])`,'giu')))add('upi',(noDots(m[1])+'@'+m[2]).toLowerCase(),m.index,m.index+m[0].length,'The @ is written as a word.')
 for(const m of story.matchAll(new RegExp(`(?<![\\p{L}\\p{N}.])((?:[a-z0-9][a-z0-9-]{0,40}\\s*(?:\\(\\s*dot\\s*\\)|\\[\\s*(?:dot|\\.)\\s*\\]|\\s+dot\\s+)\\s*){1,3})(${TLD})(?![\\p{L}\\p{N}])`,'giu')))add('domain',(m[1].replace(/\s*(?:\(\s*dot\s*\)|\[\s*(?:dot|\.)\s*\]|\s+dot\s+)\s*/gi,'.')+m[2]).toLowerCase(),m.index,m.index+m[0].length,'The dots are written as words.')
 return out.sort((a,b)=>a.start-b.start)
}
// What the rules make of a few words somebody pointed at or typed. Null when they make nothing of it.
function readClue(kind,text){
 const want=kindOf[kind];if(!want)return null
 const t=String(text||'').trim().slice(0,300),row=t=>({story:t,contact:'',role:'unknown'}),usable=f=>want.includes(f.kind)&&f.value[0]!=='@'||kind==='telegram'&&f.kind==='telegram'
 const f=[...K.extractFindings(row(kind==='payment'||kind==='upi'?'pay to '+t:kind==='telegram'?'telegram '+t:t)),...spokenClues(t)].find(usable)
 if(!f)return null
 if(f.kind==='url'){const h=/^https?:\/\/([^\/?#:]+)/.exec(f.value);return h?{kind:'domain',value:h[1].replace(/^www\./,'')}:null}
 return {kind:f.kind==='whatsapp'?'phone':f.kind,value:f.value}
}
const keyOf=f=>f.kind+':'+f.start+':'+f.end
// marks: {key:{state,kind,value,start,end,reason,by,at}}. States: confirmed, edited, rejected, added.
function withMarks(findings,marks,row){
 const spoken=spokenClues(row.story,findings).map(s=>({kind:s.kind,value:s.value,sourceField:'story',start:s.start,end:s.end,status:'unknown',reason:s.reason+' An officer must confirm it.',spoken:true}))
 // Bank accounts and coin wallets. A number read as one of these is not also a phone number.
 const more=(K.moneyIds?.(row.story)||[]).filter(m=>!findings.some(f=>f.start<m.end&&m.start<f.end&&!(f.kind==='phone'&&f.status!=='observed'||f.kind==='whatsapp'&&f.status!=='observed'))).map(m=>{
  const own=/(?:^|[^\p{L}])(?:my|our|en|ennoda|enoda|என்|என்னுடைய|எனது)(?![\p{L}\p{M}])[^.!?\n]{0,40}$/iu.test(row.story.slice(Math.max(0,m.start-70),m.start)),what=m.kind==='account'?'Bank account number':'Coin wallet address ('+m.coin+')'
  return {kind:m.kind,value:m.value,sourceField:'story',start:m.start,end:m.end,status:own?'excluded':'observed',reason:own?"Written as the complainant's own account.":what+' written in the complaint.'}})
 let all=[...findings.filter(f=>!more.some(m=>f.start<m.end&&m.start<f.end)),...spoken.filter(f=>!more.some(m=>f.start<m.end&&m.start<f.end)),...more]
 if(marks&&Object.keys(marks).length){
  all=all.map(f=>{
   const m=marks[keyOf(f)];if(!m)return f
   const mark={state:m.state,by:m.by,at:m.at,reason:m.reason||''},who=m.by?' by '+m.by:''
   if(m.state==='rejected')return {...f,status:'excluded',reason:'Rejected'+who+(m.reason?': '+m.reason:'.'),mark}
   if(m.state==='edited')return {...f,value:m.value,status:'observed',reason:'Corrected'+who+'. KAVAL had read '+f.value+'.',mark:{...mark,was:f.value}}
   return {...f,status:'observed',reason:'Confirmed'+who+'.',mark}
  })
  for(const m of Object.values(marks))if(m.state==='added'&&m.start>=0&&m.end<=row.story.length)all.push({kind:m.kind,value:m.value,sourceField:'story',start:m.start,end:m.end,status:'observed',reason:'Added'+(m.by?' by '+m.by:'')+'.',mark:{state:'added',by:m.by,at:m.at,reason:m.reason||''}})
 }
 return all.sort((a,b)=>a.start-b.start||a.end-b.end||(a.kind<b.kind?-1:1))
}
// One line for every complaint, with everything KAVAL and the officers worked out.
function resultRows(results,campaigns,decisions,sites={}){
 const of=(r,...kinds)=>[...new Set((r.findings||[]).filter(f=>kinds.includes(f.kind)&&f.status!=='excluded'&&f.status!=='unknown').map(f=>f.value))],by=new Map(campaigns.flatMap(c=>c.complaints.map(id=>[id,c]))),d=id=>decisions instanceof Map?decisions.get(id):decisions[id]
 const head=['Complaint','District','Date','Language','Look at it','Kind of scam','Paid to','Contact','Whose contact','Payment IDs in the text','Phones in the text','Sites in the text','Last site check','Warning signs','Linked group','Complaints in group','Clues an officer marked','Decision','Decided by','Decided at (UTC)','Reason','Telegram','Instagram','Facebook','Email addresses','Bank accounts','Coin wallets']
 const role={reported:'Reported contact',support:'Support contact',victim:'The complainant',unknown:'Not stated'},look={High:'1 First',Review:'2 Next',Routine:'3 Later'}
 const rows=results.map(r=>{const c=by.get(r.id),x=d(r.id),on=x&&x.state!=='Reopened'?x:null,s=of(r,'domain').map(h=>h.replace(/^www\./,'')),m=(r.findings||[]).filter(f=>f.mark)
  return [r.id,r.district,r.date||'',r.language,look[r.priority]||r.priority,r.type?.label||'',r.payee,r.contact,role[r.role]||r.role,of(r,'upi').join(', '),of(r,'phone','whatsapp').join(', '),s.join(', '),s.map(h=>sites[h]?h+': '+sites[h].title:h+': not checked').join('; '),(r.signs||[]).map(x=>x.label).join(', '),c?c.id:'',c?c.complaints.length:0,m.map(f=>f.value+' '+f.mark.state).join(', '),on?on.state:'Not reviewed',on?.by||'',on?.at||'',on?.reason||'',of(r,'telegram').join(', '),of(r,'instagram').join(', '),of(r,'facebook').join(', '),of(r,'email').join(', '),of(r,'account').join(', '),of(r,'crypto').join(', ')]})
 const seen=new Set(),apart=campaigns.flatMap(c=>c.notJoined||[]).filter(n=>{const k=n.ids.join()+n.reason;return !seen.has(k)&&seen.add(k)}).map(n=>[n.ids.join(', '),n.reason])
 return {head,rows,wide:[14,18,12,11,11,18,28,18,16,30,24,32,40,40,14,12,30,14,22,24,34,22,22,30,30,30,40],groupHead:['Group','Kind of scam','Complaints','Districts','Clearest shared clue','First day','Last day','Every shared clue'],groups:campaigns.map(c=>[c.id,c.label,c.complaints.length,c.districts.join(', '),c.lead,c.first,c.last,[...c.keys.map(k=>k.label+' '+k.value+' ('+k.ids.length+')'),...c.weakLinks.map(p=>p.a+' and '+p.b+': '+p.basis.map(b=>b.value).join(' and '))].join('; ')]),apart}
}
Object.assign(K,{resultRows,spokenClues,readClue,withMarks,findingKey:keyOf})
})(globalThis)
