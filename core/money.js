// The money trail: which payment IDs pay into one bank account, and where the money went next.
// A link exists only when a bank wrote it down. Names that merely look alike are shown apart and join nothing.
// A shared account names nobody as guilty. The holder may have lent it, sold it or lost control of it.
(function(root){
const K=root.Kaval
const HOUR=36e5,DAY=24*HOUR
// The limits behind the signs of a borrowed account. They are KAVAL's own starting values, not a bank's.
const LIMITS={share:.8,hours:24,credits:3,payers:6,within:48,fresh:30,ids:3}
const COMMON_TYPES=3

// ---- Reading what a bank wrote back. Added to the list in sources.js, so the import and the Connections page work by themselves. ----
const HOLDER=[[/payment service|payment aggregator|gateway|nodal|escrow|settlement|pool/i,'service'],[/current|business|merchant|shop|company|firm|trust/i,'business'],[/person|individual|saving|salary|joint/i,'person']]
const HOLDER_TEXT={service:'A payment service, used by many shops',business:'A business account',person:"A person's account",unknown:'The bank did not say what kind of account it is'}
const PRIVATE=/\bname\b|holder|kyc|\bpan\b|aadha+r|address|mobile|phone|e-?mail/i
const digits=v=>String(v||'').replace(/[\s-]/g,'')
const tidyNumber=v=>/^\d{6,18}$/.test(digits(v))&&/[1-9]/.test(v)?digits(v):null
const tidyCode=v=>{v=String(v||'').trim().toUpperCase();return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(v)?v:null}
const badNumber=v=>!v?'it has no account number.':/e\+?\d+$/i.test(v)?'Excel shortened the account number. Save that column as text and send the file again.':/[x*•]{2,}/i.test(v)?'part of the account number is hidden, so KAVAL cannot compare it.':`“${v.slice(0,30)}” is not an account number.`
const paiseOf=v=>{const s=String(v||'').replace(/₹|\brs\.?|\binr\b|[,\s]/gi,'');return /^\d{1,11}(\.\d{1,2})?$/.test(s)&&+s>0?Math.round(+s*100):null}
const PLACES={account:['Account number',1,/^(?!.*(?:other|counter|benef|payer)).*(?:account|a\/c)(?!.*(?:type|kind|name))/i],ifsc:['IFSC',1,/^(?!.*(?:other|counter|benef|payer)).*ifsc/i]}
// Both files name one account on each line. Returns it, or says why the line cannot be used.
function accountIn(get,skip,warn){
 const number=tidyNumber(get('account'));if(!number)return skip(badNumber(get('account')))
 const ifsc=tidyCode(get('ifsc'));if(!ifsc)return skip(`“${get('ifsc').slice(0,20)}” is not an IFSC.`)
 if(number.length>15&&number.endsWith('0'))warn('the account number ends in 0. Excel can shorten long numbers that way, so compare it with the letter.')
 return {account:number,ifsc}
}
const extra=(head,used)=>head.filter((h,i)=>!used.has(i)&&PRIVATE.test(h)).map(h=>h.trim().slice(0,30))
K.SOURCES.accounts={label:'Account reply',kind:'link',columns:{value:['Payment ID',1,/upi|vpa|payment id/i],...PLACES,bank:['Bank',0,/^(?!.*(?:account|reply)).*bank/i],holder:['Account type',0,/type|kind/i],since:['Account opened on',0,/open|since/i],ref:['Reply number',1,/repl|ref|letter/i],on:['Reply date',1,/repl.*date|date|dated/i]},
 notRead:extra,line(get,skip,warn){
  const value=K.tidyClue('payment',get('value'));if(!value)return skip(`“${get('value').slice(0,40)}” is not a payment ID.`)
  const a=accountIn(get,skip,warn);if(!a)return
  if(!get('ref'))return skip('it has no reply number.')
  const on=K.dateOf(get('on'));if(!on)return skip(`the date “${get('on').slice(0,20)}” was not understood.`)
  const since=get('since')&&K.dateOf(get('since'));if(get('since')&&!since)warn(`the date “${get('since').slice(0,20)}” was not understood and left blank.`)
  return {value,...a,holder:(HOLDER.find(([re])=>re.test(get('holder')))||[,'unknown'])[1],...(get('bank')?{bank:get('bank').slice(0,60)}:{}),...(since?{since}:{}),word:'linked',state:'linked',on,ref:get('ref').slice(0,60)}
 }}
K.SOURCES.statements={label:'Statement',kind:'transfer',most:5000,times:true,columns:{...PLACES,on:['Date and time',1,/date|time/i],way:['In or out',1,/in or out|credit|debit|cr\b|dr\b|direction/i],amount:['Amount',1,/amount|rupees|value/i],id:['Payment ID used',0,/upi|vpa|payment id/i],other:['Other account',0,/(?:other|counter|benef|payer).*(?:account|a\/c)/i],otherIfsc:['Other IFSC',0,/(?:other|counter|benef|payer).*ifsc/i],how:['How',0,/how|mode|channel|narration/i],ref:['Transaction number',1,/transaction|utr|rrn|ref/i]},
 notRead:extra,line(get,skip){
  const a=accountIn(get,skip,()=>{});if(!a)return
  const on=K.dateOf(get('on'));if(!on)return skip(`the date “${get('on').slice(0,20)}” was not understood.`)
  const t=/[ T](\d{1,2}):(\d{2})(?::\d{2})?\s*([ap]m)?/i.exec(get('on')),h=t&&(+t[1]%(t[3]?12:24))+(/pm/i.test(t[3]||'')?12:0),timed=!!t&&h<24&&+t[2]<60
  const way=/^(?:cr|credit|in|received|deposit)$/i.test(get('way'))?'in':/^(?:dr|debit|out|paid|withdraw\w*)$/i.test(get('way'))?'out':null;if(!way)return skip(`“${get('way').slice(0,20)}” does not say if the money came in or went out.`)
  const paise=paiseOf(get('amount'));if(!paise)return skip(`“${get('amount').slice(0,20)}” is not an amount.`)
  if(!get('ref'))return skip('it has no transaction number.')
  const other=tidyNumber(get('other')),otherIfsc=tidyCode(get('otherIfsc')),cash=/\b(?:atm|cash)\b/i.test(get('how')),id=K.tidyClue('payment',get('id'))
  return {value:a.ifsc.slice(0,4)+a.account,...a,way,paise,at:on+'T'+(timed?String(h).padStart(2,'0')+':'+t[2]:'12:00'),...(timed?{timed}:{}),...(id?{id}:{}),...(other?{other,...(otherIfsc?{otherIfsc}:{})}:get('other')?{from:get('other').toLowerCase().slice(0,60)}:{}),...(cash?{cash}:{}),word:way,state:way,on,ref:get('ref').slice(0,60)}
 }}

// ---- Naming an account without writing its number ----
const keyOf=(number,ifsc)=>(ifsc?ifsc.slice(0,4):'?')+number.replace(/^0+/,'')
function mark(s){let h=0x811c9dc5;for(const c of s)h=Math.imul(h^c.charCodeAt(0),0x01000193)>>>0;return ((h>>>16)^(h&0xffff)).toString(16).padStart(4,'0')}
const nameOf=(number,ifsc)=>(ifsc?ifsc.slice(0,4)+' ':'')+'··'+number.slice(-4)
const idOf=(number,ifsc)=>(ifsc?ifsc.slice(0,4):'ACCT')+'-'+number.slice(-4)+'-'+mark(keyOf(number,ifsc))
const rupees=p=>'₹'+(p/100).toLocaleString('en-IN',{minimumFractionDigits:p%100?2:0,maximumFractionDigits:2})
// What the screen may see of a bank's answer. The full number stays in the data file until an officer asks for it and says why.
const maskMoney=records=>records.map(r=>r.kind==='link'?{source:r.source,label:r.label,kind:r.kind,value:r.value,word:'pays into '+nameOf(r.account,r.ifsc),state:r.state,...(r.since?{since:r.since}:{}),place:r.bank||'',on:r.on,ref:r.ref,row:r.row,...(r.file?{file:r.file}:{})}
 :r.kind==='transfer'?{source:r.source,label:r.label,kind:r.kind,value:nameOf(r.account,r.ifsc),word:rupees(r.paise)+(r.way==='in'?' came in':r.cash?' taken out in cash':' went out'),state:r.state,place:'',on:r.on,ref:r.ref,row:r.row,...(r.file?{file:r.file}:{})}:r)
function accountNumber(records,id){for(const r of records){if((r.kind==='link'||r.kind==='transfer')&&idOf(r.account,r.ifsc)===id)return {name:nameOf(r.account,r.ifsc),number:r.account,ifsc:r.ifsc};if(r.other&&idOf(r.other,r.otherIfsc)===id)return {name:nameOf(r.other,r.otherIfsc),number:r.other,ifsc:r.otherIfsc||''}}return null}

// ---- One payment ID, two accounts ----
// Used by the Disagreements page. Nobody but an officer may say which reply is right.
function linkClash(value,records){
 const mine=records.filter(r=>r.kind==='link'&&r.value===value),newest=new Map()
 for(const r of mine){const k=keyOf(r.account,r.ifsc);if((newest.get(k)?.on||'')<=r.on)newest.set(k,r)}
 return newest.size<2?null:[...newest.values()].sort((a,b)=>a.on<b.on?-1:a.on>b.on?1:a.ref<b.ref?-1:1)
}

// ---- Names that look alike. A reason to ask the bank, never a link. ----
// "neithal.pay1" and "neithal.pay2", or one name with two endings. Long numbers say nothing, so they are left alone.
const stem=v=>{const name=v.split('@')[0],s=name.replace(/[._-]?\d{1,2}$/,'');return /\d$/.test(s)||s.replace(/[^a-z]/g,'').length<6?null:s}

const amountsIn=story=>[...story.matchAll(/(?:₹|\brs\.?|\binr)\s*([\d,]{3,12})(?!\d)/gi)].map(m=>Number(m[1].replace(/,/g,''))*100).filter(Boolean)
const time=at=>Date.parse(at+'Z')
/* What the lines of one statement show.
   Every rupee that left is set against money that came in up to a day before it, and only then against older money. No rupee is counted twice. */
function statementOf(lines){
 const a=[...lines].sort((x,y)=>x.at<y.at?-1:x.at>y.at?1:(x.way==='in'?0:1)-(y.way==='in'?0:1)),ins=a.filter(l=>l.way==='in'),outs=a.filter(l=>l.way==='out'),sum=x=>x.reduce((n,l)=>n+l.paise,0)
 const wait=[];let fast=0
 for(const l of a){
  if(l.way==='in'){wait.push({t:time(l.at),left:l.paise});continue}
  let need=l.paise;const now=time(l.at),use=(w,quick)=>{const n=Math.min(need,w.left);w.left-=n;need-=n;if(quick)fast+=n}
  for(const w of wait)if(now-w.t<=LIMITS.hours*HOUR)use(w,true)
  for(const w of wait)use(w,false)
 }
 const who=l=>l.other?keyOf(l.other,l.otherIfsc):l.from||'',days=ins.filter(who).map(l=>({t:time(l.at),who:who(l)}));let most=0,busiest=null
 for(let i=0;i<days.length;i++){const seen=new Set();for(let j=i;j<days.length&&days[j].t-days[i].t<=LIMITS.within*HOUR;j++)seen.add(days[j].who);if(seen.size>most){most=seen.size;busiest=days[i].t}}
 const total=sum(ins)
 return {in:total,out:sum(outs),left:total-sum(outs),inN:ins.length,outN:outs.length,payers:new Set(ins.map(who).filter(Boolean)).size,cash:sum(outs.filter(l=>l.cash)),from:a[0].on,to:a[a.length-1].on,fast,share:total?fast/total:0,most,busiest}
}
const dateText=d=>new Date(d.slice(0,10)+'T00:00:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'})
const many=(n,one,more=one+'s')=>n+' '+(n===1?one:more)
function borrowedSigns(a){
 const out=[],m=a.money,add=(id,label,reason)=>out.push({id,label,reason})
 if(m&&m.inN>=LIMITS.credits&&m.share>=LIMITS.share)add('fast','Money does not stay',`${rupees(m.in)} came in. ${rupees(m.fast)} went out within ${LIMITS.hours} hours of coming in.`)
 // A shop has many payers every day, so this one is only for a person's account.
 if(m&&a.holder!=='business'&&m.most>=LIMITS.payers)add('payers','Many strangers pay in',`${m.most} different payers sent money within ${LIMITS.within} hours.`)
 const first=[a.first,m?.from].filter(Boolean).sort()[0]
 if(a.since&&first&&time(first+'T00:00')-time(a.since+'T00:00')<=LIMITS.fresh*DAY&&first>=a.since)add('fresh','A new account',`It was opened on ${dateText(a.since)}. The first payment KAVAL knows of came ${first===a.since?'the same day':many(Math.round((time(first+'T00:00')-time(a.since+'T00:00'))/DAY),'day')+' later'}.`)
 if(a.ids.length>=LIMITS.ids)add('ids','Many payment IDs',`${a.ids.length} payment IDs pay into it. Most people use one or two, though a shop can have more.`)
 return out
}

/* input: {results, campaigns, records, settled}. records holds account replies and statements as readSource gives them.
   Nothing that comes back holds a full account number. */
function money(input){
 const {results,campaigns=[],records=[],settled={}}=input,links=records.filter(r=>r.kind==='link'),seen=new Set()
 const lines=records.filter(r=>r.kind==='transfer'&&!seen.has(r.value+r.way+r.ref+r.paise)&&seen.add(r.value+r.way+r.ref+r.paise)) // two statements may overlap
 const uses=new Map(),byId=new Map(results.map(r=>[r.id,r])),lead=new Map(campaigns.map(c=>[c.id,c]))
 for(const r of results)for(const c of K.cluesOf(r))if(c.kind==='payment'){if(!uses.has(c.value))uses.set(c.value,[]);uses.get(c.value).push(r)}
 const map=new Map(),bare=n=>n.replace(/^0+/,''),same=number=>[...map.values()].filter(a=>a.bare===bare(number)),find=(number,ifsc)=>map.get(keyOf(number,ifsc))||(ifsc?undefined:same(number).length===1?same(number)[0]:undefined)
 const open=(number,ifsc)=>{const old=find(number,ifsc);if(old)return old;const k=keyOf(number,ifsc);if(!map.has(k))map.set(k,{key:k,bare:bare(number),id:idOf(number,ifsc),name:nameOf(number,ifsc),code:ifsc?ifsc.slice(0,4):'',ids:[],lines:[],feeds:new Map()});return map.get(k)}
 // 1. Each payment ID goes to the account its bank named. Two different accounts: neither, until an officer settles it.
 const split=[],answered=new Set()
 for(const value of new Set(links.map(l=>l.value))){
  const clash=linkClash(value,links);let use
  if(clash){
   const d=K.disagreements({results,records:links.filter(l=>l.value===value),settled}).find(d=>d.rule==='account'),ok=d?.state==='settled'&&clash.find(l=>d.settled.trust===l.label+' '+l.ref)
   if(!ok){split.push({value,names:clash.map(l=>nameOf(l.account,l.ifsc)),complaints:(uses.get(value)||[]).map(r=>r.id),state:d?.state||'open'});answered.add(value);continue}
   use=ok
  }else use=links.filter(l=>l.value===value).sort((a,b)=>a.on<b.on?1:-1)[0]
  answered.add(value)
  const a=open(use.account,use.ifsc),mine=uses.get(value)||[],last=mine.map(r=>r.date).filter(Boolean).sort().pop()||''
  a.bank||=use.bank||'';if(!a.holder||a.holder==='unknown')a.holder=use.holder;if(use.since)a.since=use.since
  a.ids.push({value,level:last&&last>use.on?'old':'bank',settled:!!clash,ref:use.ref,on:use.on,complaints:mine.map(r=>r.id),last})
 }
 // 2. A complaint may name the account itself. Without an IFSC it counts only when exactly one known account has that number.
 for(const r of results)for(const f of r.findings||[])if(f.kind==='account'&&(f.status==='observed'||f.status==='inferred')){
  const [n,code]=f.value.split(' '),number=tidyNumber(n);if(!number||number.length<9)continue
  const a=find(number,tidyCode(code));if(a&&!a.ids.some(i=>i.complaints.includes(r.id))&&!a.direct?.includes(r.id))(a.direct||=[]).push(r.id)
 }
 for(const l of lines)open(l.account,l.ifsc).lines.push(l)
 // 3. Where the money went. An account that only receives appears too, because it is the next one to ask about.
 for(const a of [...map.values()])for(const l of a.lines)if(l.way==='out'&&l.other){
  const to=open(l.other,l.otherIfsc),x=to.feeds.get(a.key)||{id:a.id,name:a.name,paise:0,n:0,first:l.on,last:l.on};x.paise+=l.paise;x.n++;if(l.on<x.first)x.first=l.on;if(l.on>x.last)x.last=l.on;to.feeds.set(a.key,x)
 }
 const accounts=[...map.values()].map(a=>{
  const ids=a.ids.sort((x,y)=>y.complaints.length-x.complaints.length||(x.value<y.value?-1:1)),inside=[...new Set([...ids.flatMap(i=>i.complaints),...(a.direct||[])])],rows=inside.map(id=>byId.get(id)),dates=rows.map(r=>r.date).filter(Boolean).sort()
  const kinds=new Set(rows.map(r=>r.type?.id).filter(t=>t&&t!=='unknown')),groups=[...new Set(rows.map(r=>r.campaign).filter(Boolean))].map(id=>({id,lead:lead.get(id)?.lead||id,label:lead.get(id)?.label||'',n:rows.filter(r=>r.campaign===id).length})).sort((x,y)=>y.n-x.n),alone=rows.filter(r=>!r.campaign).map(r=>r.id)
  const holder=a.holder||'unknown',apart=holder==='service'?'The bank says this is a payment service. Many honest shops use the same account, so sharing it joins nothing.':holder!=='person'&&kinds.size>=COMMON_TYPES?`Complaints about ${kinds.size} different kinds of scam lead here, so it looks like a payment service. Ask the bank what kind of account it is.`:''
  const out={id:a.id,name:a.name,code:a.code,bank:a.bank||'',holder,holderText:a.ids.length?HOLDER_TEXT[holder]:'',since:a.since||'',ids,direct:a.direct||[],complaints:inside,groups,alone,parts:groups.length+alone.length,apart,districts:[...new Set(rows.map(r=>K.placeOf?.(r.district)||r.district))].sort(),first:dates[0]||'',last:dates[dates.length-1]||'',
   money:a.lines.length?statementOf(a.lines):null,feeds:[...a.feeds.values()].sort((x,y)=>y.paise-x.paise),to:[],paid:[],others:null}
  if(a.lines.length){
   const to=new Map();for(const l of a.lines)if(l.way==='out'){const o=l.other&&find(l.other,l.otherIfsc),k=o?o.key:l.cash?'cash':'unknown',x=to.get(k)||{id:o?o.id:k,name:o?o.name:l.cash?'Taken out in cash':'The bank did not say where',paise:0,n:0};x.paise+=l.paise;x.n++;to.set(k,x)}
   out.to=[...to.values()].sort((x,y)=>y.paise-x.paise)
   // 4. Payments a complaint describes. The transaction number is sure. The same ID, amount and day is only likely, and only when it fits one line.
   const free=new Set(a.lines.filter(l=>l.way==='in')),take=(r,l,sure)=>{free.delete(l);out.paid.push({complaint:r.id,sure,paise:l.paise,on:l.on,ref:l.ref})}
   for(const r of rows){const l=[...free].find(l=>/\d{8,}/.test(l.ref)&&r.story.includes(l.ref));if(l)take(r,l,true)}
   // The same day first, then up to three days earlier. Two complaints that fit one line get no match at all.
   const told=new Map(rows.map(r=>[r,{paid:new Set(amountsIn(r.story)),ids:new Set(K.cluesOf(r).map(c=>c.value))}]))
   for(const days of [0,3]){
    const open=rows.filter(r=>r.date&&told.get(r).paid.size&&!out.paid.some(p=>p.complaint===r.id)),claim=new Map()
    const mine=new Map(open.map(r=>[r,[...free].filter(l=>{const t=told.get(r);if(!t.paid.has(l.paise)||l.id&&!t.ids.has(l.id))return false;const back=(time(r.date+'T00:00')-time(l.on+'T00:00'))/DAY;return back>=0&&back<=days})]))
    for(const ls of mine.values())for(const l of ls)claim.set(l,(claim.get(l)||0)+1)
    for(const [r,ls] of mine)if(ls.length===1&&claim.get(ls[0])===1)take(r,ls[0],false)
   }
   // 5. The rest may be people who have not complained yet. Money from an account on this trail is not one of them.
   const rest=[...free].filter(l=>!l.other||!find(l.other,l.otherIfsc));out.others={n:rest.length,paise:rest.reduce((n,l)=>n+l.paise,0)}
  }
  out.signs=out.apart?[]:borrowedSigns(out);return out
 }).sort((a,b)=>!!a.apart-!!b.apart||!a.ids.length-!b.ids.length||b.parts-a.parts||b.complaints.length-a.complaints.length||b.feeds.length-a.feeds.length||(a.name<b.name?-1:1))
 // The first four letters of an IFSC are the bank. An account seen only in a statement gets its bank's name from another reply, when all replies agree on it.
 const banks=new Map();for(const a of accounts)if(a.code&&a.bank)banks.set(a.code,(banks.get(a.code)||new Set()).add(a.bank))
 for(const a of accounts)if(!a.bank&&banks.get(a.code)?.size===1)a.bank=[...banks.get(a.code)][0]
 const home=new Map(accounts.flatMap(a=>a.ids.map(i=>[i.value,a.id]))),alike=new Map()
 for(const v of new Set([...uses.keys(),...home.keys()])){const s=stem(v);if(s){if(!alike.has(s))alike.set(s,[]);alike.get(s).push(v)}}
 const likely=[...alike.values()].filter(v=>v.length>1&&v.some(x=>!home.has(x))).map(v=>({values:v.sort(),complaints:[...new Set(v.flatMap(x=>(uses.get(x)||[]).map(r=>r.id)))]}))
 const waiting=[...uses].filter(([v])=>!answered.has(v)).map(([value,rows])=>({value,complaints:rows.map(r=>r.id)})).sort((a,b)=>b.complaints.length-a.complaints.length||(a.value<b.value?-1:1))
 return {accounts,split,likely,open:waiting,asks:asksFor(accounts,uses,answered,split),limits:LIMITS,counts:{ids:uses.size,answered:[...uses.keys()].filter(v=>answered.has(v)).length,accounts:accounts.filter(a=>a.ids.length).length,statements:accounts.filter(a=>a.money).length}}
}

// ---- What to ask, and whom ----
const spanOf=rows=>{const d=rows.map(r=>r.date).filter(Boolean).sort();return {first:d[0]||'',last:d[d.length-1]||''}}
function asksFor(accounts,uses,answered,split){
 const by=new Map(),to=(key,who)=>{if(!by.has(key))by.set(key,{key,who,items:[],complaints:0});return by.get(key)}
 const old=new Set(accounts.flatMap(a=>a.ids.filter(i=>i.level==='old').map(i=>i.value))),twice=new Set(split.filter(s=>s.state!=='settled').map(s=>s.value))
 for(const [value,rows] of uses){
  const why=!answered.has(value)?'No bank has said which account it pays into.':twice.has(value)?'Two replies name two different accounts.':old.has(value)?'The answer is older than the newest complaint. The ID may have been moved since.':'';if(!why)continue
  to('@'+value.split('@')[1],'The payment service behind @'+value.split('@')[1]).items.push({key:'id:'+value,kind:'id',value,why,complaints:rows.map(r=>r.id),...spanOf(rows)})
 }
 const bankOf=code=>accounts.find(a=>a.code===code&&a.bank)?.bank
 for(const a of accounts)if(!a.apart&&!a.money&&(a.ids.length||a.feeds.length)){
  const from=[a.first,...a.feeds.map(f=>f.first)].filter(Boolean).sort()[0]||'',in_=a.feeds.reduce((n,f)=>n+f.paise,0)
  to(a.code||'unknown',a.code?(bankOf(a.code)?bankOf(a.code)+', code '+a.code:'The bank with the code '+a.code):'A bank the statement does not name').items.push({key:'statement:'+a.id,kind:'statement',value:a.name,account:a.id,why:a.feeds.length?`${rupees(in_)} went there from ${many(a.feeds.length,'account')} on this trail.`:`${many(a.complaints.length,'complaint')} ${a.complaints.length===1?'leads':'lead'} to it.`,complaints:a.complaints,first:from,last:'',weight:in_})
 }
 return [...by.values()].map(q=>({...q,items:q.items.sort((a,b)=>(b.weight||0)-(a.weight||0)||b.complaints.length-a.complaints.length||(a.value<b.value?-1:1)),complaints:new Set(q.items.flatMap(i=>i.complaints)).size,weight:q.items.reduce((n,i)=>n+(i.weight||0),0)})).sort((a,b)=>b.weight-a.weight||b.complaints-a.complaints||b.items.length-a.items.length||(a.key<b.key?-1:1))
}
// facts: {ask, decisions}. ask is the entry from money().asks, or undefined when it is no longer there.
function checkRequest(draft,facts){
 const items=[],item=(id,label,ok,yes,no)=>items.push({id,label,status:ok?'pass':'block',reason:ok?yes:no}),text=v=>String(v||'').trim(),want=new Set(draft.items||[]),chosen=(facts.ask?.items||[]).filter(i=>want.has(i.key)),gone=want.size-chosen.length
 const own=chosen.filter(i=>i.complaints.length),loose=own.filter(i=>!i.complaints.some(id=>facts.decisions?.[id]?.state==='Flagged'))
 item('who','The bank or payment service is chosen',!!facts.ask,facts.ask?.who+'.',draft.to?'Nothing is left to ask there. The answer may have arrived.':'Choose whom to ask.')
 item('what','At least one question is chosen',chosen.length>0&&!gone,many(chosen.length,'question')+'.',gone?many(gone,'question')+' no longer needs an answer. Choose again.':'Choose what to ask.')
 item('decision','An officer has flagged a complaint behind each question',chosen.length>0&&!loose.length,own.length?'Each one rests on a complaint an officer has read.':'The money itself leads there, from accounts that are already on the trail.',!chosen.length?'Needs a question first.':'Read and flag a complaint first about: '+loose.map(i=>i.value).slice(0,3).join(', ')+(loose.length>3?' and '+(loose.length-3)+' more':'')+'.')
 item('law','The legal power is written down',text(draft.law).length>=5,text(draft.law)+'. KAVAL cannot tell if this is right. Your legal team can.','Type the section or order that allows this request. KAVAL does not suggest one.')
 item('reference','It has a file number',text(draft.reference).length>=4,text(draft.reference),'Type the case or file number.')
 item('people','A second person will approve it',!!text(draft.maker)&&!!text(draft.approver)&&text(draft.maker).toLowerCase()!==text(draft.approver).toLowerCase(),text(draft.approver)+' will check it.',!text(draft.approver)?'Choose who approves it.':'The maker and the approver must be different people.')
 return {ready:items.every(i=>i.status==='pass'),items}
}
// What goes into the request. The bank needs full account numbers, so this is the one place that holds them. Complainants are only counted.
function requestContent(input,to,keys){
 const ask=money(input).asks.find(q=>q.key===to),want=new Set(keys),items=(ask?.items||[]).filter(i=>want.has(i.key))
 return {who:ask?.who||'',ids:items.filter(i=>i.kind==='id').map(i=>({value:i.value,why:i.why,complaints:i.complaints.length,first:i.first,last:i.last})),
  statements:items.filter(i=>i.kind==='statement').map(i=>{const n=accountNumber(input.records,i.account);return {name:i.value,number:n?.number||'',ifsc:n?.ifsc||'',why:i.why,complaints:i.complaints.length,first:i.first}}),
  columns:{accounts:Object.values(K.SOURCES.accounts.columns).map(c=>c[0]),statements:Object.values(K.SOURCES.statements.columns).map(c=>c[0])}}
}
Object.assign(K,{money,maskMoney,accountNumber,linkClash,checkRequest,requestContent,accountName:nameOf,rupees,MONEY_LIMITS:LIMITS})
})(globalThis)
