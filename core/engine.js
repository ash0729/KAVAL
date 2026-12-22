// KAVAL rules engine. Classic script: no dependencies, no network, no DOM.
// Complaint text is untrusted. It is matched and sliced here, never run or opened.
(function(root){
function parseCSV(s){
 s=s.replace(/^\uFEFF/,'')
 const rows=[], h='id,district,language,story,payee,contact,role'.split(',')
 let row=[],f='',q=false,closed=false
 for(let i=0;i<=s.length;i++){
 let c=i===s.length?'\n':s[i]
 if(q){if(c==='"'){if(s[i+1]==='"'){f+='"';i++}else{q=false;closed=true}}else f+=c;continue}
 if(c===','||c==='\n'||c==='\r'){row.push(f.trim());f='';closed=false
 if(c!==','){if(row.some(Boolean))rows.push(row);row=[]}continue}
 if(closed)throw Error('Unexpected character after quote')
 if(c==='"'){if(f)throw Error('Invalid quote');q=true}else f+=c
 }
 if(q||!rows.length||JSON.stringify(rows.shift())!==JSON.stringify(h)||!rows.length||rows.length>500)throw Error('Use the sample CSV header and 1–500 complete records.')
 const seen=new Set()
 return rows.map((r,i)=>{
 if(r.length!==7||!r[0]||!r[1]||!r[3]||seen.has(r[0])||!['victim','support','reported','unknown'].includes(r[6]))throw Error('Check record '+(i+1)+' for missing fields, duplicate ID or invalid role.')
 seen.add(r[0]);return Object.fromEntries(h.map((k,j)=>[k,r[j]]))})
}

// ---- C1: identifiers in the narrative ----
// Every pattern starts only at the beginning of a token and has bounded repeats,
// so a hostile 1 MiB narrative cannot make matching slow.
const words=s=>new Set(s.split(/\s+/))
const TLDS=words('com net org in co info biz io me app dev xyz top shop store online site website live vip club icu cc tv pro link click fun life world today work buzz rest cfd bond sbs cyou lol monster quest bid win loan trade finance exchange fund investments money cash ltd group ai uk us eu sg ae ru cn hk asia mobi name tk ml ga cf gq example test')
// Endings that are also ordinary words: "paid.in cash" is a missing space, not a site.
const WORD_TLDS=words('in me top shop store online site live club link click fun life world today work rest bond quest bid win loan trade finance exchange fund money cash group name pro us test')
const UPI_SUFFIXES=words('ybl ibl axl upi apl yapl rapl paytm ptyes ptaxis pthdfc ptsbi okaxis okhdfcbank okicici oksbi sbi icici hdfcbank axisbank axisb kotak kmbl yesbank fbl idfcbank idfcfirst idbi indus federal freecharge jupiteraxis fam slice superyes waaxis waicici wasbi wahdfcbank barodampay cnrb pnb unionbank mahb tmb iob indianbank kvb rbl equitas aubank naviaxis yescred')

const LETTER='\\p{Script=Latin}\\p{Script=Cyrillic}\\p{Script=Greek}0-9'
const PATH="[A-Za-z0-9\\-._~:\\/?#\\[\\]@!$&'()*+,;=%]"
const TAIL=`[\\/?#](?:(?![,;]https?:)${PATH})*`
const LABEL=new RegExp(`^[${LETTER}](?:[${LETTER}\\-]{0,61}[${LETTER}])?$`,'u')
const HOST_RUN=new RegExp(`^[${LETTER}.\\-]+`,'u')
const SCHEME_URL=new RegExp(`(?<![\\p{L}\\p{N}])(https?:\\/\\/)([${LETTER}\\-._~%:@]+)(${TAIL})?`,'giu')
const BARE_HOST=new RegExp(`(?<![${LETTER}.@_\\-])[${LETTER}][${LETTER}.\\-]*`,'gu')
const BARE_TAIL=new RegExp(`(:\\d{2,5})?(${TAIL})`,'yi')
const AT_ID=/(?<![A-Za-z0-9._%+-])([A-Za-z0-9](?:[A-Za-z0-9._+-]{0,254}[A-Za-z0-9])?)@([A-Za-z0-9][A-Za-z0-9.-]*)/g
const HANDLE=/(?<![A-Za-z0-9._%+@\/-])@([A-Za-z][A-Za-z0-9_.]{1,63})/g
// Tanglish case endings such as "9876543210la" may be glued on; other letters may not.
const PHONE=new RegExp('(?<![A-Za-z0-9_@+]|[0-9][.-])(?:'+
 '(?<intl>\\+(?!91)\\d{1,3}(?:[ -]?\\d){7,12})'+
 '|(?<toll>1(?:800|860)[ -]?\\d{3}[ -]?\\d{3,4})'+
 '|(?<land>(?:0|\\+91[ -]?)[1-8]\\d{1,3}[ -]\\d{3,4}[ -]?\\d{3,4})'+
 '|(?<code>\\+91[ -]?|91[ -]?|0)?(?<mobile>[6-9](?:\\d{9}|\\d{4}[ -]\\d{5}|\\d{2}[ -]\\d{3}[ -]\\d{4}|\\d{3}[ -]\\d{3}[ -]\\d{3}))'+
 ')(?!(?!(?:la|ku|kku|nu|lendhu|lerundhu|lirundhu)(?![A-Za-z0-9_]))[A-Za-z0-9_@]|[.-]\\d)','g')

const BREAK=/\n|\0|(?<!\b(?:no|rs|ph|mob|mr|mrs))[.!?;]\s/i
const END='(?![\\p{L}\\p{M}\\p{N}])'
const MINE='(?:my|en|ennoda|enoda|ennudaya|என்னுடைய|என்னோட|எனது|என்)'
const THING='(?:own|registered|personal|whats\\s?app|telegram|mobile|phone|contact|cell|upi|gpay|google pay|phonepe|e-?mail|mail|வாட்ஸ்அப்|மொபைல்|போன்|கைபேசி|தொலைபேசி|யுபிஐ)'
const NUMBER='(?:numbers?|num|no\\.?|id|எண்|நம்பர்|ஐடி)'
const OWN_BEFORE=new RegExp(`(?:^|[^\\p{L}\\p{M}\\p{N}])${MINE}\\s+(?:(?:${THING}\\s*){1,4}${NUMBER}?|${NUMBER})\\s*(?:is|idhu|ithu|இது|[:=–-])?\\s*$`,'iu')
const OWN_AFTER=new RegExp(`^\\s*(?:(?:is|was)\\s+${MINE}\\s+(?:${THING}\\s*){0,3}${NUMBER}?${END}|[(–-]?\\s*${MINE}\\s+(?:${THING}\\s*){0,3}${NUMBER}(?=\\s*(?:$|[.,;:!?)])))`,'iu')
const REFERENCE=/(?:\b(?:utr|rrn|txn|transaction|ref(?:erence)?|order|a\/c|acc(?:oun)?t|aadhaar|ticket|complaint))\s*(?:id|no\.?|number|num)?\s*(?:is|[:#=-])?\s*$/i
const AMOUNT=/(?:₹|\brs\.?|\binr)\s*$/i
const PAYMENT=/\b(?:upi|gpay|google ?pay|phone ?pe|paytm|bhim|vpa|payee|pay|paid|payment|sent|transfer(?:red)?|deposit(?:ed)?|anupp\w*|kattu|katta|kattin\w*)\b|பணம்|செலுத்த|அனுப்ப|யுபிஐ/i
const PLATFORM=/(?<whatsapp>whats\s?app|வாட்ஸ்அப்|வாட்ஸப்|வாட்சப்)|(?<telegram>telegram|\btg\b|டெலிகிராம்)|(?<other>instagram|\binsta\b|facebook|\bfb\b|twitter|youtube|snapchat|இன்ஸ்டாகிராம்|பேஸ்புக்)/gi
const WHATSAPP_AFTER=/^\s*\(?(?:on|in|via)?\s*(?:whats\s?app|வாட்ஸ்அப்)(?!\s*(?:number|no\.?)?\s*[:-]?\s*\+?\d)/i
const TELEGRAM_AFTER=/^\s*\(?(?:on|in|via)?\s*(?:telegram|tg\b|டெலிகிராம்)/i

// Longest leading part of a dotted run that ends in a listed ending. "trade.com-la" gives "trade.com".
function knownHost(run){
 let end=0,pos=0
 const labels=run.split('.')
 for(let i=0;i<labels.length;i++){
  const tld=labels[i].split('-')[0]
  if(i&&TLDS.has(tld.toLowerCase()))end=pos+tld.length
  if(!LABEL.test(labels[i]))break
  pos+=labels[i].length+1
 }
 return run.slice(0,end)
}
// After http:// any ending is accepted, because scam sites use endings no short list will hold.
function urlHost(run){
 run=run.slice(0,253).replace(/[.-]+$/,'')
 const labels=run.split('.'),last=labels[labels.length-1],known=knownHost(run)
 if(/^\d{1,3}(?:\.\d{1,3}){3}$/.test(run))return run
 const newSentence=/^[A-Z][a-z]+$/.test(last)&&!/[A-Z]/.test(run.slice(0,-last.length))
 if(known&&newSentence)return known
 if(labels.length>1&&labels.every(l=>LABEL.test(l))&&/^(?:xn--[a-z0-9-]+|\p{L}{2,})$/iu.test(last))return run
 return known
}
// Drops sentence punctuation from the end of a path, keeping balanced brackets.
function trimTail(tail,next){
 let end=tail.length,round=0,square=0
 for(const c of tail){if(c==='(')round++;else if(c===')')round--;else if(c==='[')square++;else if(c===']')square--}
 for(;end;end--){
  const c=tail[end-1]
  if(c===')'&&round<0)round++
  else if(c===']'&&square<0)square++
  else if(!(".,;:!?'*".includes(c)||c==='-'&&next>'\x7f'))break
 }
 return tail.slice(0,end)
}
function platformLink(host,tail){
 const path=tail.split(/[?#]/)[0].split('/').filter(Boolean),bare=host.replace(/^www\./,'')
 if(bare==='wa.me'||/^(?:(?:api|web|chat)\.)?whatsapp\.com$/.test(bare)){
  const number=bare==='wa.me'?/^\+?(\d{8,15})$/.exec(path[0]||''):/[?&]phone=(?:\+|%2B)?(\d{8,15})(?!\d)/i.exec(tail)
  if(number)return {kind:'whatsapp',value:'+'+number[1]}
  if(path.length)return {kind:'whatsapp',value:bare+'/'+path.join('/')}
 }
 if(['t.me','telegram.me','telegram.dog'].includes(bare)&&path.length){
  const name=path[0]==='s'?path[1]:path[0]
  if(/^[A-Za-z]\w{4,31}$/.test(name)&&name!=='joinchat')return {kind:'telegram',value:'@'+name.toLowerCase()}
  return {kind:'telegram',value:'t.me/'+path.join('/')}
 }
}
function contactKey(v){
 const d=v.replace(/[\s()+-]/g,'')
 if(!/^\d{10,15}$/.test(d))return v.trim().toLowerCase().replace(/^@/,'')
 return d.length===12&&d.startsWith('91')||d.length===11&&d[0]==='0'?d.slice(-10):d
}
// Findings are leads read from the story. They never change payee, peers or priority.
function extractFindings(row){
 const text=row.story,found=new Map(),contact=contactKey(row.contact)
 let masked=text
 const before=(start,floor=0)=>masked.slice(Math.max(floor,start-60),start).split(BREAK).pop()
 const after=end=>masked.slice(end,end+40).split(BREAK)[0]
 function add(kind,start,end,value,status,reason){
  const key=kind+':'+start+':'+end
  if(!found.has(key))found.set(key,{kind,value,sourceField:'story',start,end,status,reason})
 }
 // Identifiers that can belong to a person are excluded when they are the complainant's own.
 function addPersonal(kind,start,end,value,status,reason){
  const known=contact&&contactKey(value)===contact
  if(OWN_BEFORE.test(before(start))||OWN_AFTER.test(after(end)))[status,reason]=['excluded',"Written as the complainant's own detail."]
  else if(known&&row.role==='victim')[status,reason]=['excluded','Matches the contact field, which is marked as the victim.']
  else if(known&&row.role==='support')[status,reason]=['excluded','Matches the contact field, which is marked as a support contact.']
  add(kind,start,end,value,status,reason)
 }
 function addAddress(start,end,hostStart,host,value,tail,status,reason){
  const platform=platformLink(host.toLowerCase(),tail)
  add('url',start,end,value,status,reason)
  if(platform)addPersonal(platform.kind,start,end,platform.value,status,'Read from a '+(platform.kind==='whatsapp'?'WhatsApp':'Telegram')+' link.')
  else if(!/^[\d.]+$/.test(host))add('domain',hostStart,hostStart+host.length,host.toLowerCase(),status,reason)
 }
 // Each pass hides what it consumed, so a later pass cannot read the same text as something else.
 function scan(pattern,visit){
  let out='',at=0
  for(const m of masked.matchAll(pattern)){
   const end=visit(m,m.index)
   if(end){out+=masked.slice(at,m.index)+'\0'.repeat(end-m.index);at=end}
  }
  masked=out+masked.slice(at)
 }

 scan(SCHEME_URL,(m,start)=>{
  const [,scheme,authority,rawTail='']=m,user=authority.lastIndexOf('@')+1
  const hostStart=start+scheme.length+user,authorityEnd=start+scheme.length+authority.length
  const host=urlHost(HOST_RUN.exec(authority.slice(user))?.[0]||'')
  if(!host){add('url',start,authorityEnd,m[1]+authority,'unknown','Starts like a web address but has no recognisable site name.');return authorityEnd}
  let end=hostStart+host.length,tail=''
  const port=/^:\d{1,5}(?!\d)/.exec(text.slice(end,end+7))?.[0]||''
  if(end+port.length===authorityEnd){
   tail=trimTail(rawTail,text[start+m[0].length]||'')
   end=authorityEnd+tail.length
  }
  const reason=user?'Web address. The text before @ is a decoy; the site is '+host.toLowerCase()+'.':/^[\d.]+$/.test(host)?'Web address using a number instead of a site name.':'Web address written in the complaint.'
  addAddress(start,end,hostStart,host,scheme.toLowerCase()+host.toLowerCase()+port+tail,tail,'observed',reason)
  return end
 })

 scan(AT_ID,(m,start)=>{
  const local=m[1].toLowerCase(),domainStart=start+m[1].length+1,host=knownHost(m[2]),suffix=/^[A-Za-z][A-Za-z0-9]{1,63}(?=$|[.-])/.exec(m[2])?.[0].toLowerCase()
  const isUpi=suffix&&(UPI_SUFFIXES.has(suffix)||/^valid[a-z]+$/.test(suffix))
  if(host){
   const labels=host.toLowerCase().split('.'),end=domainStart+host.length
   if(isUpi&&labels.length===2&&WORD_TLDS.has(labels[1])){
    addPersonal('upi',start,domainStart+suffix.length,local+'@'+suffix,'unknown','Could be a UPI ID with a missing space after it, or an email address.')
   }else addPersonal('email',start,end,local+'@'+host.toLowerCase(),'observed','Email address. Not a payment ID.')
   return end
  }
  if(!suffix)return 0
  const end=domainStart+suffix.length,value=local+'@'+suffix
  if(isUpi)addPersonal('upi',start,end,value,'observed','Ends in a known UPI suffix, @'+suffix+'.')
  else if(PAYMENT.test(before(start)))addPersonal('upi',start,end,value,'inferred','Looks like a UPI ID and follows payment wording. The suffix @'+suffix+' is not in the known list.')
  else addPersonal('upi',start,end,value,'unknown','Could be a UPI ID or an incomplete email address.')
  return end
 })

 scan(BARE_HOST,(m,start)=>{
  const host=knownHost(m[0])
  if(!host)return 0
  const value=host.toLowerCase(),labels=value.split('.'),plain=labels.length===2&&WORD_TLDS.has(labels[1])
  if(WORD_TLDS.has(labels[labels.length-1])&&/^(?:(?:rs|inr|no)\.)?\d+\.[a-z]+$/.test(value))return 0
  let end=start+host.length,tail='',port=''
  if(host.length===m[0].length){
   BARE_TAIL.lastIndex=end
   const t=BARE_TAIL.exec(masked)
   if(t){tail=trimTail(t[2],text[end+t[0].length]||'');port=t[1]||'';if(tail||port)end+=port.length+tail.length}
  }
  let status='observed',reason='Site name written in the complaint.'
  if(/^\.[a-z]{2}/.test(m[0].slice(host.length))){status='unknown';reason='The text continues after '+value+'. Check the full address in the complaint.'}
  else if(!tail&&plain&&/^[a-z]+$/.test(labels[0])){status='inferred';reason='Reads as a site name, but could be a missing space after a full stop.'}
  if(tail||port)addAddress(start,end,start,host,value+port+tail,tail,status,reason)
  else add('domain',start,end,value,status,reason)
  return end
 })

 let lastPhone=0
 scan(PHONE,(m,start)=>{
  const {intl,toll,land,code='',mobile}=m.groups,end=start+m[0].length,digits=m[0].replace(/\D/g,'')
  const lead=before(start,lastPhone)
  if(AMOUNT.test(lead))return 0
  if(land&&digits.replace(/^(?:0|91)/,'').length!==10)return 0
  let value='+91'+digits.slice(-10),status='observed',reason='Indian phone number format.'
  if(intl){value='+'+digits;reason='Phone number with a foreign country code.';if(/[ -]/.test(m[0])){status='inferred';reason+=' Check where the number ends.'}}
  else if(toll){value=digits;reason='Toll-free number format.'}
  else if(mobile&&/^91$/.test(code)&&/^\d{12}$/.test(m[0])){status='inferred';reason='Reads as 91 plus a mobile number, but could be a 12-digit reference.'}
  if(REFERENCE.test(lead)){status='unknown';reason='Labelled as a reference or account number, but has a phone number format.'}
  addPersonal('phone',start,end,value,status,reason)
  const platform=[...lead.matchAll(PLATFORM)].pop()?.groups
  if(status!=='unknown'&&(platform?.whatsapp||WHATSAPP_AFTER.test(after(end))))addPersonal('whatsapp',start,end,value,'inferred','Phone number written next to the word WhatsApp.')
  lastPhone=end
  return end
 })

 let lastHandle=0
 scan(HANDLE,(m,start)=>{
  const platform=[...before(start,lastHandle).matchAll(PLATFORM)].pop()?.groups,first=m[1].split('.')[0]
  let end=start+1+first.length
  if(UPI_SUFFIXES.has(first.toLowerCase()))addPersonal('upi',start,end,'@'+first.toLowerCase(),'unknown','A UPI suffix without the name in front of it.')
  else if((platform?.telegram||!platform&&TELEGRAM_AFTER.test(after(end)))&&/^\w{5,32}$/.test(first))addPersonal('telegram',start,end,'@'+first.toLowerCase(),'inferred','Handle written next to the word Telegram.')
  else{
   const name=m[1].replace(/\.+$/,'').replace(/\.[A-Z].*$/,'')
   end=start+1+name.length
   addPersonal('handle',start,end,'@'+name.toLowerCase(),'unknown',platform?.other?'Handle on another platform ('+platform.other+'). Not checked in this version.':'Handle with no platform stated.')
  }
  lastHandle=end
  return end
 })
 return [...found.values()].sort((a,b)=>a.start-b.start||a.end-b.end||(a.kind<b.kind?-1:1))
}

function analyze(rows){
 const groups=new Map()
 for(let r of rows)if(r.payee){let k=r.payee.toLowerCase();if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)}
 return rows.map(r=>{
 const peers=(groups.get(r.payee.toLowerCase())||[]).filter(p=>p.id!==r.id)
 const corroborated=peers.some(p=>r.contact&&r.role==='reported'&&p.role==='reported'&&p.contact===r.contact)
 const excluded=rows.filter(p=>r.contact&&p.id!==r.id&&p.contact===r.contact&&(r.role!=='reported'||p.role!=='reported')).map(p=>p.id)
 return {...r,peers:peers.map(p=>p.id),excluded,priority:corroborated?'High':peers.length?'Review':'Routine',findings:extractFindings(r)}
 }).sort((a,b)=>['High','Review','Routine'].indexOf(a.priority)-['High','Review','Routine'].indexOf(b.priority))
}
root.Kaval={analyze,parseCSV,extractFindings}
})(globalThis)
