/* Reads the records in a police case folder: calls (CDR), internet sessions (IPDR), subscriber forms (CAF) and bank statements.
   Every record keeps the row it came from. A line that cannot be used is listed with the reason, never dropped in silence.
   ask.js answers questions about them. Nothing here goes online. */
(function(){'use strict'
const K=globalThis.Kaval||={}
const plain=s=>String(s??'').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim()
const many=(n,w)=>n.toLocaleString('en-IN')+' '+w+(n===1?'':'s')

// ---- Small readers. Each returns '' or null when the value makes no sense. ----
const phoneOf=v=>{
 const s=String(v??'').trim(),d=s.replace(/[\s()+.-]/g,'')
 if(/^\d+$/.test(d)){const n=d.replace(/^0091(?=\d{10}$)|^91(?=[6-9]\d{9}$)|^0(?=[6-9]\d{9}$)/,'');return n.length>=3&&n.length<=15?n:''}
 return /^[a-z0-9]{2}-?[a-z0-9]{3,9}$/i.test(s.replace(/\s/g,''))?s.replace(/\s/g,'').toUpperCase():'' // a sender such as AX-HDFCBK
}
const person=n=>/^[6-9]\d{9}$/.test(n)||/^\d{11,15}$/.test(n) // a phone somebody can hold, not a service
const longNumber=(v,min,max)=>{const s=String(v??'').trim().replace(/^'/,'').replace(/[\s-]/g,'');return /^\d+$/.test(s)&&s.length>=min&&s.length<=max?s:''}
const squeezed=v=>/^\d(\.\d+)?e\+?\d+$/i.test(String(v??'').trim()) // 8.65E+14: Excel threw digits away
const ipOf=v=>{const s=String(v??'').trim();if(/^\d{1,3}(\.\d{1,3}){3}$/.test(s))return s.split('.').every(x=>+x<256)?s:'';return /^[0-9a-f:]{6,39}$/i.test(s)&&(s.match(/:/g)||[]).length>=2?s.toLowerCase():''}
const MONTH={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12},two=n=>String(n).padStart(2,'0')
const real=(y,m,d)=>{y=+y;m=+m;d=+d;if(y<100)y+=2000;const t=new Date(Date.UTC(y,m-1,d));return y>1990&&y<2100&&t.getUTCMonth()===m-1&&t.getUTCDate()===d?`${y}-${two(m)}-${two(d)}`:''}
/* Indian records write the day first. 03/12/2026 is 3 December. */
function dayOf(v){
 const s=String(v??'').trim();let m
 if(m=s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/))return real(m[1],m[2],m[3])
 if(m=s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?!\d)/))return real(m[3],m[2],m[1])
 if(m=s.match(/^(\d{1,2})[-/ ]([a-z]{3})[a-z]*[-/ ,]+(\d{4}|\d{2})(?!\d)/i))return MONTH[m[2].toLowerCase()]?real(m[3],MONTH[m[2].toLowerCase()],m[1]):''
 if(m=s.match(/^(20\d\d)(\d\d)(\d\d)(?:\d{6})?$/))return real(m[1],m[2],m[3])
 return ''
}
function timeOf(v){
 const s=String(v??'').trim();let m=s.match(/(?:^|[ T])(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?(?:\.\d+)?\s*([ap]\.?m\.?)?\s*$/i)||s.match(/(?:^|[ T])(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]m)?\b/i)
 if(!m&&(m=s.match(/^20\d{6}(\d\d)(\d\d)(\d\d)$/)||s.match(/^(\d\d)(\d\d)(\d\d)$/)))m=[...m,'']
 if(!m)return ''
 let h=+m[1];if(m[4])h=h%12+(/p/i.test(m[4])?12:0);return h<24&&+m[2]<60&&+(m[3]||0)<60?`${two(h)}:${m[2]}:${m[3]||'00'}`:''
}
const both=(get,a='at',d='day',t='time')=>{const x=get(a),on=dayOf(x)||dayOf(get(d))||dayOf(get(t)),tm=timeOf(get(t))||(dayOf(x)||!get(t)?timeOf(x):'');return {on,tm}}
const secsOf=v=>{const s=String(v??'').trim();let m;if(!s)return 0;if(m=s.match(/^(\d+):(\d{2}):(\d{2})$/))return +m[1]*3600+ +m[2]*60+ +m[3];if(m=s.match(/^(\d+):(\d{2})$/))return +m[1]*60+ +m[2];m=s.match(/^(\d+(?:\.\d+)?)\s*(m|min|mins|minutes?)?/i);return m?Math.round(+m[1]*(m[2]?60:1)):null}
const paiseOf=v=>{const s=String(v??'').replace(/^(?:inr|rs\.?|₹)/i,'').replace(/[,\s₹]/g,'').replace(/(?:cr|dr)\.?$/i,'').replace(/^\((.+)\)$/,'-$1');return /^-?\d+(\.\d{1,2}0*)?$/.test(s)?Math.round(+s*100):null}
const stamp=s=>Date.UTC(+s.slice(0,4),+s.slice(5,7)-1,+s.slice(8,10),+s.slice(11,13)||0,+s.slice(14,16)||0,+s.slice(17,19)||0)
const device=v=>v.slice(0,14) // the last figure of an IMEI is only a check figure, and some companies write 0 there

// ---- What each kind of file looks like. The names are the ones phone companies and banks print. ----
const KINDS={
 cdr:{label:'Call records (CDR)',need:f=>(f.target>=0&&f.other>=0||f.calling>=0&&f.called>=0)&&(f.at>=0||f.day>=0||f.time>=0)&&(f.secs>=0||f.type>=0||f.cell>=0),fields:{
  target:/^(target( no| number)?|msisdn|cdr (party|number|no)|a party( no| number)?|search value|subject( no| number)?)$/,other:/^(b party( no| number)?|other party( no| number)?|opposite( party)?( no| number)?|contact (no|number))$/,
  calling:/^(calling|caller)( party)?( telephone)?( no| number| msisdn)?$/,called:/^called( party)?( telephone)?( no| number| msisdn)?$/,type:/^(call type|type of call|toc|call direction|direction|type)$/,
  day:/^((call|start|event) )?(start )?date$|^date of call$/,time:/^(call |event )?(start |initiation )?time$/,at:/^((call|start|event) )?(start )?(date (and )?time|datetime|timestamp)$/,secs:/^(call )?dur(ation)?( (s|sec|secs|seconds|in seconds|in sec|in secs))?$/,
  imei:/^imei( no| number)?$/,imsi:/^imsi( no| number)?$/,cell:/^(first |start )?(cell ?id|cgi|cell global id|bts id|cell)( a)?$/,tower:/^(first |start )?(tower|bts|cell|cell site|site|cgi)( tower)? (address|location|name)$|^location$/,forward:/^(call )?(fow|fwd|forward|forwarded|forwarding)( to)?( no| number)?$/,circle:/^(roaming )?circle( name)?$/}},
 ipdr:{label:'Internet records (IPDR)',need:f=>(f.pub>=0||f.src>=0)&&f.dst>=0&&(f.at>=0||f.day>=0||f.time>=0),fields:{
  target:/^(msisdn|mobile( no| number)?|subscriber( no| number| id)?|user id|target( no| number)?|landline msisdn mdn.*)$/,src:/^(source|src|private|assigned|framed|allocated)( ipv?[46]?)?( ip)?( address| addr)?$/,sport:/^(source|src|private) port( no)?$/,
  pub:/^(public|translated|nat|natted|post nat)( ipv?[46]?)?( ip)?( address| addr)?$/,pport:/^(public|translated|nat|natted|post nat) port( no)?$/,dst:/^(destination|dest|dst|remote)( ipv?[46]?)?( ip)?( address| addr)?$/,dport:/^(destination|dest|dst|remote) port( no)?$/,
  day:/^(session )?start date$|^date$/,time:/^(session )?start time$|^time$/,at:/^(session )?start( date)?( and)?( time)$|^(session )?start$|^start date time$/,endDay:/^(session )?end date$/,endTime:/^(session )?end time$/,endAt:/^(session )?end( date)?( and)?( time)$|^(session )?end$|^end date time$/,
  up:/^(up ?link|upload|uplink|data) (volume|bytes|vol).*$|^(up ?link|upload)$/,down:/^(down ?link|download) (volume|bytes|vol).*$|^(down ?link|download)$/,imei:/^imei( no| number)?$/,imsi:/^imsi( no| number)?$/,cell:/^(first |start )?(cell ?id|cgi)$/}},
 caf:{label:'Subscriber form (CAF)',need:f=>f.target>=0&&f.name>=0&&(f.address>=0||f.on>=0||f.idType>=0),fields:{
  target:/^(mobile|msisdn|phone|telephone|subscriber (no|number)|sim|connection)( no| number)?$/,name:/^(subscriber|customer|applicant)?( )?(full )?name$|^name of (the )?(subscriber|customer|applicant)$/,parent:/^(father|spouse|husband|guardian|parent)( s)?( (or|and|father|spouse|husband) ?s?)*( name)?$/,
  dob:/^(dob|date of birth)$/,address:/^(permanent |local |present |subscriber |customer |full |residential )?address$/,idType:/^(poi|id|identity|proof|document)( proof)?( type| name)$|^id proof$/,idNumber:/^(poi|id|identity|proof|document)( proof)?( no| number)$/,
  iccid:/^(iccid|sim( card)?( serial)?( no| number)|sim iccid)( no| number)?$/,imei:/^imei.*$/,on:/^(date of activation|activation date|activated on|activation)$/,operator:/^(operator|tsp|service provider|telecom operator|company)( name)?$/,circle:/^(circle|lsa|service area)( name)?$/}},
 bank:{label:'Bank statement',need:f=>(f.day>=0||f.at>=0)&&(f.text>=0||f.other>=0)&&(f.out>=0&&f.in>=0||f.amount>=0),fields:{
  account:/^(account|a c|ac)( no| number)?$/,day:/^(txn|tran|transaction|trans|value|posting|post)? ?date$/,at:/^(txn|tran|transaction|trans)? ?(date (and )?time|datetime|timestamp)$/,time:/^(txn|tran|transaction)? ?time$/,
  text:/^(narration|description|particulars|remarks|details|transaction (details|remarks|particulars|description))$/,out:/^(debit|withdrawal|withdrawals|dr|debits|paid out|money out)( amount| amt)?( inr| rs)?$/,in:/^(credit|deposit|deposits|cr|credits|paid in|money in)( amount| amt)?( inr| rs)?$/,
  amount:/^(transaction |txn )?(amount|amt)( inr| rs)?$/,side:/^(dr cr|cr dr|type|debit credit|txn type|transaction type)$/,balance:/^(closing |running |available )?(balance|bal)( amount| amt)?( inr| rs)?$/,mode:/^(mode|channel|payment mode)$/,other:/^(counterparty|counter party|beneficiary|payee|payer|remitter|other party)( name)?$/,
  ref:/^(ref|reference|cheque|chq|utr|upi ref|txn|transaction|rrn|chq ref)( ref| cheque| chq| id)?( no| number| id)?$/}}}
const kindName=k=>KINDS[k]?.label||'Other'
const lookUp=(head,fields)=>{const f={},used=new Set();for(const [k,re] of Object.entries(fields)){f[k]=head.findIndex((h,i)=>!used.has(i)&&re.test(h));if(f[k]>=0)used.add(f[k])}return f}

/* rows: [[row number, [cells]], …]. Finds the heading line, even under a few lines about the file, and says which kind of record this is. */
function recordKind(rows,only=''){
 let best={kind:'other',at:-1,map:null,score:0}
 rows.slice(0,25).forEach(([,cells],at)=>{
  const head=cells.map(c=>plain(c).slice(0,60));if(head.filter(Boolean).length<3)return
  for(const [kind,k] of Object.entries(KINDS)){if(only&&only!==kind)continue;const map=lookUp(head,k.fields),score=Object.values(map).filter(i=>i>=0).length;if(k.need(map)&&score>best.score)best={kind,at,map,score}}
 })
 // A subscriber form is often one page: the names of the boxes on the left, the answers on the right.
 if(best.kind==='other'&&(!only||only==='caf')){
  const form=rows.slice(0,60).map(([n,c])=>[n,c.filter(x=>String(x).trim())]).filter(([,c])=>c.length>=2),map=lookUp(form.map(([,c])=>plain(c[0])),KINDS.caf.fields),score=Object.values(map).filter(i=>i>=0).length
  if(KINDS.caf.need(map)&&score>=4)best={kind:'caf',at:-1,map,score,form:form.map(([n,c])=>[n,c.slice(1).join(' ').trim()])}
 }
 return best
}
const CALL=[[/forw|fow|fwd|cfu|cfb|divert/,'forward'],[/sms.*(in|mt|rec|term)|smt|(in|mt|rec|term).*sms/,'sms-in'],[/sms|smo/,'sms-out'],[/\b(in|incoming|mt|mtc|term|terminating|received|a in|voice in)\b|incoming|^in/,'in'],[/\b(out|outgoing|mo|moc|orig|originating|dialled|voice out|a out)\b|outgoing|^out/,'out']]
const MODE=[[/\bupi\b|@[a-z]{2,}/i,'UPI'],[/\bimps\b|\bmmt\b/i,'IMPS'],[/\bneft\b/i,'NEFT'],[/\brtgs\b/i,'RTGS'],[/\batm\b|\batw\b|\bnfs\b|cash (wdl|withdrawal)|\bcwdr\b/i,'Cash machine'],[/cash (dep|deposit)|\bcdm\b/i,'Cash deposit'],[/\bpos\b|\becom\b|card/i,'Card'],[/ch(e)?q(ue)?\b|\bclg\b/i,'Cheque'],[/charge|\bgst\b|\bfee\b/i,'Bank charge'],[/\bint(erest)?\b/i,'Interest']]
const WORDS_IN_TEXT=/^(upi|imps|neft|rtgs|dr|cr|p2a|p2m|mmt|inb|mob|to|by|from|transfer|payment|paid|sent|using|n?a|ref|no|utr|ok|collect|pay|atm|wdl|cash|pos|chq|clg)$/i
function readNarration(text){
 const vpa=(text.match(/[a-z0-9][a-z0-9._-]{1,60}@[a-z]{2,20}\b/i)||[''])[0].toLowerCase(),ref=(text.match(/(?<!\d)\d{12}(?!\d)/)||[''])[0],mode=(MODE.find(([re])=>re.test(text))||[,''])[1]
 if(/^(Cash|Bank|Interest)/.test(mode))return {vpa,ref,mode,name:''}
 const name=text.split(/[/:|*]|\s-\s|-(?=[A-Z]{4}0)/).map(x=>x.trim()).find(x=>/^[a-z][a-z .&']{2,40}$/i.test(x)&&!x.split(/\s+/).every(w=>WORDS_IN_TEXT.test(w))&&!/^[A-Z]{4}$/.test(x))?.replace(/^(pos|ecom) /i,'')||''
 return {vpa,ref,mode,name}
}

/* Returns {kind, records, rejected:[{row,why}], warnings, read, about}. only: the kind an officer chose, when KAVAL guessed wrong. */
function readRecords(rows,only=''){
 const found=recordKind(rows,only),{kind,at,map,form}=found,rejected=[],warn=new Map(),warned=w=>warn.set(w,(warn.get(w)||0)+1),records=[]
 if(kind==='other')return {kind,label:'Other',records,rejected,warnings:[],read:0,why:only?`KAVAL did not find the columns of a ${kindName(only).toLowerCase()} here.`:'KAVAL did not find the headings of a call record, an internet record, a subscriber form or a bank statement.'}
 const above=rows.slice(0,Math.max(0,at)).map(([,c])=>c.join(' ').trim()).filter(Boolean),aboveText=above.join(' | ')
 const body=form?[[form[Math.max(map.target,0)][0],form.map(([,v])=>v)]]:rows.slice(at+1)
 if(at>0)warned(`The headings are in row ${rows[at][0]}. ${many(above.length,'line')} above them ${above.length===1?'was':'were'} read as notes about the file.`)
 // The number a call file is about: a column of its own, a line above the headings, or the number that is on every line.
 let own=phoneOf((aboveText.match(/(?:msisdn|target|mobile|number|cdr)[^0-9+]{0,20}(\+?[\d -]{10,15})/i)||[])[1])
 if(kind==='cdr'&&map.target<0){
  const seen=new Map();for(const [,c] of body)for(const n of new Set([phoneOf(c[map.calling]),phoneOf(c[map.called])]))if(n&&person(n))seen.set(n,(seen.get(n)||0)+1)
  const most=[...seen].sort((a,b)=>b[1]-a[1]);if(!own||!seen.has(own))own=most[0]?.[0]||''
  if(most[1]&&most[1][1]===most[0][1])warned(`Two numbers are on every line. KAVAL took ${own} as the one this file is about.`)
 }
 let account=longNumber((aboveText.match(/(?:account|a\/c|acct)[^0-9]{0,25}([\d -]{9,24})/i)||[])[1],9,18),balance=null,lastDay='',strange=0
 for(const [row,cells] of body){
  const get=k=>map[k]>=0?String(cells[map[k]]??'').trim():'',no=why=>rejected.push({row,why});if(!cells.some(c=>String(c??'').trim()))continue
  const code=(k,min,max,name)=>{const v=get(k);if(!v||/^(0+|na|n\/a|nil|-+|null)$/i.test(v))return '';const n=longNumber(v,min,max);if(!n)warned(squeezed(v)?`Excel shortened the ${name} on some lines (like ${v}), so the last figures are lost. Ask for the file as text.`:`Some lines have a ${name} that cannot be right. It was left out there.`);return n}
  if(kind==='cdr'){
   const {on,tm}=both(get);if(!on){no(/total|end of|report|generated|page \d/i.test(cells.join(' '))?'Not a call: a closing line of the file.':get('day')||get('at')||get('time')?`The date “${(get('at')||get('day')||get('time')).slice(0,30)}” cannot be read.`:'No date.');continue}
   if(!tm){no('No time of day.');continue}
   let me,b,way='',t=plain(get('type'));const type=CALL.find(([re])=>re.test(t))?.[1]
   if(map.target>=0){me=phoneOf(get('target'))||own;b=phoneOf(get('other'));way=type||''}
   else{const x=phoneOf(get('calling')),y=phoneOf(get('called'));if(x!==own&&y!==own){no(`Neither number is ${own||'the number this file is about'}.`);continue}me=own;b=x===own?y:x;way=type==='forward'?type:/sms/.test(type||t)?(x===own?'sms-out':'sms-in'):x===own?'out':'in'}
   if(!me){no('The number this line is about is missing.');continue}if(!b){no(get('other')||get('called')?`The other number “${(get('other')||get('called')).slice(0,24)}” cannot be read.`:'The other number is missing.');continue}
   if(!way){way='unknown';warned(`Some lines do not say whether the call came in or went out${t?`, such as “${get('type').slice(0,20)}”`:''}.`)}
   const secs=secsOf(get('secs'));if(secs===null)warned('Some lines have a length that cannot be read. It is counted as 0.')
   const fwd=phoneOf(get('forward'));if(fwd&&fwd.length>=8&&way!=='forward'&&!/sms/.test(way))way='forward'
   records.push({k:'call',row,a:me,b,way,at:on+'T'+tm,secs:secs||0,imei:code('imei',14,16,'IMEI'),imsi:code('imsi',14,15,'IMSI'),cell:get('cell').slice(0,40),tower:get('tower').slice(0,120),...(fwd&&fwd.length>=8?{to:fwd}:{})})
  }else if(kind==='ipdr'){
   const s=both(get),e=both(get,'endAt','endDay','endTime');if(!s.on||!s.tm){no(!s.on?'The start date is missing or cannot be read.':'No start time.');continue}
   const src=ipOf(get('src')),pub=ipOf(get('pub')),dst=ipOf(get('dst'));if(!dst&&!pub&&!src){no('There is no internet address on this line.');continue}if(get('dst')&&!dst)warned('Some lines have a destination that is not an internet address.')
   const from=s.on+'T'+s.tm,to=e.tm?(e.on||s.on)+'T'+e.tm:'';if(to&&to<from){no('The session ends before it starts.');continue}
   records.push({k:'session',row,a:phoneOf(get('target'))||own,at:from,to,src,sport:get('sport'),pub:pub||'',pport:get('pport'),dst,dport:get('dport'),up:+get('up').replace(/\D/g,'')||0,down:+get('down').replace(/\D/g,'')||0,imei:code('imei',14,16,'IMEI'),imsi:code('imsi',14,15,'IMSI'),cell:get('cell').slice(0,40)})
  }else if(kind==='caf'){
   const n=phoneOf(get('target'));if(!n){no(get('target')?`The number “${get('target').slice(0,24)}” cannot be read.`:'The mobile number is missing.');continue}if(!get('name')){no('The name is missing.');continue}
   const dob=dayOf(get('dob')),on=dayOf(get('on'));if(get('dob')&&!dob)warned('Some dates of birth cannot be read. They were left out.');if(get('on')&&!on)warned('Some activation dates cannot be read. They were left out.')
   records.push({k:'subscriber',row,a:n,name:get('name').slice(0,100),parent:get('parent').slice(0,100),dob,address:get('address').slice(0,300),idType:get('idType').slice(0,60),idNumber:get('idNumber').slice(0,40),iccid:code('iccid',18,22,'SIM number'),imei:code('imei',14,16,'IMEI'),on,operator:get('operator').slice(0,60),circle:get('circle').slice(0,60)})
  }else{
   const {on,tm}=both(get),text=get('text');if(!on){
    // Banks break a long line in two. The rest of the words belong to the payment above.
    if(text&&records.length&&!paiseOf(get('out'))&&!paiseOf(get('in'))&&!paiseOf(get('amount'))&&!/balance|total|statement|page \d/i.test(text)){const r=records[records.length-1];r.text=(r.text+' '+text).slice(0,300);Object.assign(r,Object.fromEntries(Object.entries(readNarration(r.text)).filter(([k,v])=>v&&!r[k])));continue}
    no(/opening|closing|balance|total|page \d|generated|statement|end of/i.test(cells.join(' '))?'Not a payment: a balance, total or closing line.':get('day')||get('at')?`The date “${(get('at')||get('day')).slice(0,30)}” cannot be read.`:'No date.');continue}
   let out=paiseOf(get('out')),inn=paiseOf(get('in'));const amount=paiseOf(get('amount')),left=paiseOf(get('balance')),debtBalance=/dr\.?$/i.test(get('balance'))
   if(map.amount>=0&&map.out<0){const s=plain(get('side')||get('amount').replace(/[\d.,\s]/g,'')||(amount<0?'dr':''));if(amount===null){no(`The amount “${get('amount').slice(0,24)}” cannot be read.`);continue}if(/^(d|dr|debit|out|withdrawal)$/.test(s))out=Math.abs(amount);else if(/^(c|cr|credit|in|deposit)$/.test(s))inn=Math.abs(amount);else{no('The line does not say whether the money came in or went out.');continue}}
   out=Math.abs(out||0);inn=Math.abs(inn||0)
   if(!out&&!inn){no(/opening|closing|balance|b\/f|c\/f/i.test(text)?'Not a payment: a balance line.':'There is no amount on this line.');if(left!==null)balance=debtBalance?-left:left;continue}if(out&&inn){no('The line has money in and money out at once.');continue}
   const n=readNarration(text+' '+get('other')),now=left===null?null:debtBalance?-left:left;let odd=false
   // The balance must follow from the line before. If it does not, a line may be missing or changed. A list with the newest day on top is read the other way.
   if(balance!==null&&now!==null&&balance+inn-out!==now)odd=true
   records.push({k:'money',row,a:longNumber(get('account'),9,18)||account,at:on+(tm||timeOf((text.match(/\b\d{2}:\d{2}(?::\d{2})?\b/)||[''])[0])?'T'+(tm||timeOf(text.match(/\b\d{2}:\d{2}(?::\d{2})?\b/)[0])):''),text:text.slice(0,300),out,in:inn,left:now,mode:get('mode').slice(0,30)||n.mode,name:get('other').slice(0,80)||n.name,vpa:n.vpa,ref:(longNumber(get('ref'),6,22)||n.ref||get('ref')).slice(0,40),...(odd?{odd}:{})})
   if(now!==null)balance=now;if(odd)strange++;lastDay=on
  }
 }
 if(kind==='bank'){
  const bal=records.filter(r=>r.left!==null),down=bal.length>2&&bal[0].at>bal[bal.length-1].at
  if(down){for(const r of records)delete r.odd;strange=0;for(let i=0;i<bal.length-1;i++){const r=bal[i],b=bal[i+1];if(b.left+r.in-r.out!==r.left){r.odd=true;strange++}}}
  if(strange)warned(strange>records.length/2?'The balance column does not follow from the payments, so KAVAL does not use it.':`On ${many(strange,'line')} the balance does not follow from the line before it (row ${records.filter(r=>r.odd).slice(0,3).map(r=>r.row).join(', ')}). A line may be missing. Ask the bank for the full statement.`)
  if(strange>records.length/2)for(const r of records)delete r.odd
  if(!records.some(r=>r.at.length>10)&&records.length)warned('This statement gives no time of day, so its payments cannot be compared with calls by the minute.')
  if(!account&&records.some(r=>!r.a))warned('The statement does not give the account number.')
 }
 const same=new Map();for(const r of records){const {row,...x}=r,k=JSON.stringify(x);if(kind!=='caf'&&same.has(k))r.twice=same.get(k);else same.set(k,row)}
 const twice=records.filter(r=>r.twice).length;if(twice){warned(`${many(twice,'line')} ${twice===1?'is':'are'} an exact copy of an earlier line and ${twice===1?'counts':'count'} once.`)}
 return {kind,label:kindName(kind),read:records.length+rejected.length,records,rejected,warnings:[...warn.keys()],notes:above.slice(0,8)}
}

/* files: [{name, kind, records, at?}]. Puts all records of one case together, in order of time. Each keeps f, the number of its file. */
function caseIndex(files){
 const I={files:files.map(({records,...f})=>f),calls:[],sessions:[],people:[],money:[]},into={call:I.calls,session:I.sessions,subscriber:I.people,money:I.money},seen=new Set()
 files.forEach((file,f)=>{for(const r of file.records){if(r.twice)continue;const {row,...x}=r,k=r.k==='call'||r.k==='money'?JSON.stringify(x):'';if(k&&seen.has(k+'#'+f)===false&&seen.has(k)){continue}if(k){seen.add(k);seen.add(k+'#'+f)}into[r.k].push(Object.assign({},r,{f}))}})
 for(const k of ['calls','sessions','money'])I[k].sort((x,y)=>x.at<y.at?-1:x.at>y.at?1:x.f-y.f||x.row-y.row)
 I.own=[...new Set(I.calls.map(c=>c.a))];I.accounts=[...new Set(I.money.map(m=>m.a).filter(Boolean))]
 const all=[...I.calls,...I.sessions,...I.money];I.first=all.reduce((m,r)=>!m||r.at<m?r.at:m,'').slice(0,10);I.last=all.reduce((m,r)=>r.at>m?r.at:m,'').slice(0,10)
 return I
}
/* The whole case on one sheet: for each day and hour how many calls, and every payment at its moment. */
function caseStrip(I){
 if(!I.first)return null
 const from=stamp(I.first),days=Math.round((stamp(I.last)-from)/864e5)+1,cells=new Map(),dayAt=r=>Math.round((stamp(r.at.slice(0,10))-from)/864e5)
 for(const c of I.calls){const k=dayAt(c)*24+ +c.at.slice(11,13);cells.set(k,(cells.get(k)||0)+1)}
 const big=[...I.money].sort((a,b)=>(b.out||b.in)-(a.out||a.in)).slice(0,120)
 return {from:I.first,days,cells:[...cells].map(([k,n])=>[Math.floor(k/24),k%24,n]),pays:big.map(m=>[dayAt(m),m.at.length>10?+m.at.slice(11,13)+m.at.slice(14,16)/60:null,m.out||m.in,m.out?'out':'in',m.at]).sort((a,b)=>a[4]<b[4]?-1:1)}
}
Object.assign(K,{caseStrip,recordKind,readRecords,caseIndex,recordKinds:()=>Object.fromEntries(Object.entries(KINDS).map(([k,v])=>[k,v.label])),caseTools:{plain,many,phoneOf,person,ipOf,dayOf,timeOf,stamp,device,real,longNumber}})
})()
