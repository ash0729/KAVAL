// KAVAL rules engine. Classic script: no dependencies, no network, no DOM.
// Complaint text is untrusted. It is matched and sliced here, never run or opened.
(function(root){
// left: a list to put bad lines in, with the reason. Without it, one bad line stops everything.
// said: a list for lines that were kept but where one box could not be read.
function parseCSV(s,left,said=[]){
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
 // An eighth column, date, is optional. Trends need it.
 if(rows[0]?.length===8&&rows[0][7]==='date')h.push('date')
 if(q||!rows.length||JSON.stringify(rows.shift())!==JSON.stringify(h)||!rows.length||rows.length>(left?5000:500))throw Error('Use the sample CSV header and 1–500 complete records.')
 const seen=new Map(),asRow=r=>Object.fromEntries(h.map((k,j)=>[k,r[j]]))
 if(left){
  const out=[],date=v=>/^\d{4}-\d\d-\d\d$/.test(v)&&!isNaN(Date.parse(v))
  rows.forEach((r,i)=>{
   const n=i+2,id=(r[0]||'').slice(0,60),skip=(why,todo)=>left.push({row:n,id,why,todo}),empty=[['complaint number',0],['district',1],['story',3]].filter(([,j])=>!r[j]).map(x=>x[0])
   if(r.length!==h.length)return skip(`It has ${r.length} boxes and the headings have ${h.length}.`,'Check the commas and quotes.')
   if(r.some(x=>x.length>20000))return skip('One box has more than 20,000 characters.','Shorten the text.')
   if(empty.length)return skip(`There is no ${empty.join(' and no ')}.`,'Fill it in.')
   if(seen.has(r[0])){const [first,cells]=seen.get(r[0]);return cells===r.join('\0')?skip(`It is the same line as row ${first}.`,'Nothing to do.'):skip(`The number ${id} is already used in row ${first}, with other details.`,'Check which of the two is right.')}
   seen.set(r[0],[n,r.join('\0')]);const x=asRow(r);if(!['victim','support','reported','unknown'].includes(x.role)){if(x.role)said.push(`Row ${n}: contact role “${x.role.slice(0,30)}” was read as unknown.`);x.role='unknown'}if(x.date&&!date(x.date)){said.push(`Row ${n}: date “${x.date.slice(0,30)}” was not understood and left blank.`);x.date=''}out.push(x)
  })
  if(!out.length)throw Error(`None of the ${rows.length} lines can be used. The first problem is in row ${left[0].row}: ${left[0].why}`)
  return out
 }
 return rows.map((r,i)=>{
 if(r.some(x=>x.length>20000))throw Error('Row '+(i+2)+' has more than 20,000 characters in one box. Shorten it and try again.')
 if(r.length!==h.length||h.length===8&&r[7]&&!(/^\d{4}-\d\d-\d\d$/.test(r[7])&&!isNaN(Date.parse(r[7])))||!r[0]||!r[1]||!r[3]||seen.has(r[0])||!['victim','support','reported','unknown'].includes(r[6]))throw Error('Check record '+(i+1)+' for missing fields, duplicate ID, invalid role or date.')
 seen.set(r[0],1);return asRow(r)})
}

// ---- C1: identifiers in the narrative ----
// Every pattern starts only at the beginning of a token and has bounded repeats, and one box holds
// at most 20,000 characters, so a hostile narrative cannot make matching slow.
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

// ---- Big services that let anybody make a page, a form, a file, a pay link or a short link ----
// The service is genuine and proves nothing about the page, so KAVAL remembers the single page and never the whole service.
// what it is|name|sites|how many parts of the path name one page. "id" means the long code in the path or after id=.
const SHARED=new Map(`form|Google Forms|forms.gle|1
form|Google Docs|docs.google.com|id
page|Google Sites|sites.google.com|2
file|Google Drive|drive.google.com|id
app|Google Play|play.google.com|id
form|Microsoft Forms|forms.office.com forms.microsoft.com forms.cloud.microsoft|id
page|Linktree|linktr.ee|1
short|a short link|bit.ly tinyurl.com t.co cutt.ly is.gd rb.gy goo.gl maps.app.goo.gl ow.ly shorturl.at tiny.cc s.id t.ly rebrand.ly bitly.ws v.gd clck.ru lnkd.in|1
pay|Razorpay|rzp.io razorpay.me pages.razorpay.com|2
pay|Paytm|paytm.me|1
pay|PayPal|paypal.me|1
pay|Instamojo|imjo.in|1
pay|Instamojo|instamojo.com|2
pay|PhonePe|phon.pe|1
pay|Stripe|buy.stripe.com|1
pay|Cashfree|payments.cashfree.com|2
profile|Instagram|instagram.com|1
profile|Facebook|facebook.com fb.com|1
profile|X|x.com twitter.com|1
profile|YouTube|youtube.com|1
profile|YouTube|youtu.be|1
profile|LinkedIn|linkedin.com|2
profile|Snapchat|snapchat.com|2
profile|Threads|threads.net threads.com|1
profile|ShareChat|sharechat.com|2
profile|Telegram|t.me telegram.me telegram.dog|1
profile|WhatsApp|wa.me chat.whatsapp.com|1
profile|WhatsApp|whatsapp.com|2`.split('\n').flatMap(l=>{const [what,name,hosts,parts]=l.split('|');return hosts.split(' ').map(h=>[h,{what,name,parts}])}))
const SHORT_HOST=/^(?:www\.)?(?:bit\.ly|cutt\.ly|ow\.ly|t\.ly|rebrand\.ly|bitly\.ws|is\.gd|v\.gd|rb\.gy|goo\.gl|maps\.app\.goo\.gl|forms\.gle|linktr\.ee|imjo\.in|phon\.pe|youtu\.be|lnkd\.in)(?=\/|$)/i
const ALIAS={'fb.com':'facebook.com','twitter.com':'x.com','telegram.me':'t.me','telegram.dog':'t.me','threads.com':'threads.net','api.whatsapp.com':'wa.me','forms.microsoft.com':'forms.office.com','forms.cloud.microsoft':'forms.office.com'}
const PAGE_WORD={form:'form',page:'page',file:'file',app:'app',short:'short link',pay:'payment link',profile:'page'}
// Pages of the service itself, which nobody else can write.
const SERVICE_OWN=/^(?:about|accounts?|ads|api|apps|business|contact|creators?|developers?|directory|docs|download|explore|features|feed|gaming|help|hashtag|home|intent|intl|jobs|learning|legal|login|logout|messages|notifications|policies|policy|premium|press|pricing|privacy|products?|recover|results|safety|search|security|settings|signin|signup|support|terms|tos|trending|web|welcome)$/i
const bareHost=h=>{const b=String(h).toLowerCase().replace(/^(?:www|m|mobile|web|mbasic)\./,'');return ALIAS[b]||b}
// null, or the single page an address names: {key, service, what, word}. A key can be opened by putting https:// in front.
function sharedPage(url){
 const m=/^(?:https?:\/\/)?(?:[^\/?#@\s]*@)?([^\/?#:\s]+)(?::\d+)?([^?#\s]*)(\?[^#\s]*)?/i.exec(String(url??'').trim());if(!m)return null
 const host=bareHost(m[1]),s=SHARED.get(host);if(!s)return null
 const path=(m[2]||'').split('/').filter(Boolean),out=rest=>({key:host+'/'+rest,service:s.name,what:s.what,word:PAGE_WORD[s.what]}),given=/[?&]id=([\w.%-]{3,120})/i.exec(m[3]||'')?.[1]
 if(s.parts==='id'){
  if(host==='play.google.com')return given?out('store/apps/details?id='+given):null
  const at=path.findIndex(p=>/^(?:d|r|folders)$/i.test(p)),end=at<0?-1:path[at+1]==='e'?at+2:at+1
  return end>0&&path[end]?out(path.slice(0,end+1).filter((p,i)=>!(p==='u'||path[i-1]==='u'&&/^\d$/.test(p))).join('/')):given?out((path[0]||'open')+(path[1]?'/'+path[1]:'')+'?id='+given):null
 }
 if(!path.length)return null
 if(s.what==='profile'){
  const p=platformLink(m[1].toLowerCase(),(m[2]||'')+(m[3]||'')),video=/[?&]v=([\w-]{6,20})/.exec(m[3]||'')?.[1]
  if(p)return out(p.value.replace(/^[@+]|^(?:chat\.whatsapp|\w+)\.(?:com|me|net)\//,''))
  // "youtube.com/watch" without a code names no page at all.
  return SERVICE_OWN.test(path[0])||!video&&path.length===1&&/^(?:watch|profile\.php|story\.php|permalink\.php|share|sharer(?:\.php)?|send|p|reels?|shorts|i|in|company|add)$/i.test(path[0])?null:out(path.slice(0,4).join('/')+(video?'?v='+video:''))
 }
 if(s.what==='page'&&SERVICE_OWN.test(path[0]))return null
 return out(path.slice(0,+s.parts).join('/'))
}
// The name under which KAVAL remembers a site: the site itself, or the single page on a big service.
const siteName=url=>sharedPage(url)?.key||(/^(?:https?:\/\/)?(?:[^\/?#@\s]*@)?([^\/?#:\s]+)/i.exec(String(url??'').trim())?.[1]||'').toLowerCase().replace(/^www\./,'')
// The websites a complaint names. pages are profiles on social services: they count when one is checked, but nobody has to open them all.
const bareSite=name=>String(name??'').split('/')[0],sharedHosts=()=>[...new Set([...SHARED.keys(),...Object.keys(ALIAS)])]
function sitesNamed(r){
 const sites=new Set,pages=new Set,ok=f=>f.status!=='excluded'&&f.mark?.state!=='rejected'&&(!f.spoken||f.mark)
 for(const f of r.findings||[]){
  if(!ok(f))continue
  if(f.kind==='domain'){const h=f.value.replace(/^www\./,'');if(!SHARED.has(bareHost(h)))sites.add(h)}
  else if(f.kind==='url'){const p=sharedPage(f.value);if(p)(p.what==='profile'?pages:sites).add(p.key)}
  else if(f.kind==='instagram')pages.add('instagram.com/'+f.value.replace(/^@/,''));else if(f.kind==='facebook'||f.kind==='profile')pages.add(f.value);else if(f.kind==='telegram')pages.add('t.me/'+f.value.replace(/^@|^t\.me\//,''))
 }
 return {sites:[...sites].sort(),pages:[...pages].sort()}
}

// Longest leading part of a dotted run that ends in a listed ending. "trade.com-la" gives "trade.com".
function knownHost(run){
 const short=SHORT_HOST.exec(run);if(short)return short[0]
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
 if(/^(?:m\.)?instagram\.com$/.test(bare)){
  const name=path[0]==='stories'?path[1]:path[0]
  if(/^[A-Za-z0-9_.]{2,30}$/.test(name||'')&&!/^(?:p|reels?|explore|accounts|tv|direct|share)$/i.test(name))return {kind:'instagram',value:'@'+name.toLowerCase()}
 }
 if(/^(?:mobile\.|m\.)?(?:x|twitter)\.com$/.test(bare)&&/^\w{1,15}$/.test(path[0]||'')&&!/^(?:i|home|search|explore|hashtag|intent|share|settings|login|messages|notifications|privacy|tos|jobs)$/i.test(path[0]))return {kind:'profile',value:'x.com/'+path[0].toLowerCase()}
 if(/^(?:m\.)?youtube\.com$/.test(bare)){
  if(/^@[\w.-]{3,30}$/.test(path[0]||''))return {kind:'profile',value:'youtube.com/'+path[0].toLowerCase()}
  if(/^(?:channel|c|user)$/.test(path[0]||'')&&/^[\w.-]{3,60}$/.test(path[1]||''))return {kind:'profile',value:'youtube.com/'+path[0]+'/'+path[1]}
 }
 if(/^(?:in\.)?linkedin\.com$/.test(bare)&&/^(?:in|company|school)$/.test(path[0]||'')&&path[1])return {kind:'profile',value:'linkedin.com/'+path[0]+'/'+path[1].toLowerCase()}
 if(bare==='snapchat.com'){const name=path[0]==='add'?path[1]:/^@/.test(path[0]||'')?path[0].slice(1):'';if(/^[\w.-]{3,30}$/.test(name||''))return {kind:'profile',value:'snapchat.com/add/'+name.toLowerCase()}}
 if(/^threads\.(?:net|com)$/.test(bare)&&/^@[\w.]{2,30}$/.test(path[0]||''))return {kind:'profile',value:'threads.net/'+path[0].toLowerCase()}
 if(bare==='sharechat.com'&&path[0]==='profile'&&path[1])return {kind:'profile',value:'sharechat.com/profile/'+path[1].toLowerCase()}
 if(/^(?:(?:m|web|mbasic)\.)?(?:facebook|fb)\.com$/.test(bare)&&path.length){
  const id=/^profile\.php$/i.test(path[0])?/[?&]id=(\d{5,20})/.exec(tail)?.[1]:'',at=/^(?:groups|pages|people)$/i.test(path[0])?path.slice(0,/^groups$/i.test(path[0])?2:3).join('/'):path[0]
  if(id)return {kind:'facebook',value:'facebook.com/profile.php?id='+id}
  if(!/^(?:share|sharer|watch|reel|events|marketplace|photo|photos|login|story\.php|permalink\.php|help|profile\.php)$/i.test(at)&&(path[1]||!/^(?:groups|pages|people)$/i.test(at)))return {kind:'facebook',value:'facebook.com/'+at.toLowerCase()}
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
  if(platform)addPersonal(platform.kind,start,end,platform.value,status,'Read from '+({whatsapp:'a WhatsApp',telegram:'a Telegram',instagram:'an Instagram',facebook:'a Facebook'}[platform.kind]||'a profile')+' link.')
  else if(sharedPage(value)?.what==='pay')add('paylink',start,end,sharedPage(value).key,status,'Payment link made with '+sharedPage(value).service+'. The company is real. The link says little about who made it.')
  else if(!/^[\d.]+$/.test(host))add('domain',hostStart,hostStart+host.length,host.toLowerCase(),status,reason)
 }
 // Each pass hides what it consumed, so a later pass cannot read the same text as something else.
 function scan(pattern,visit){
  let out='',at=0
  for(const m of masked.matchAll(pattern)){
   if(m.index<at)continue // already inside the address before it
   const end=visit(m,m.index)
   if(end){out+=masked.slice(at,m.index)+'\0'.repeat(end-m.index);at=end}
  }
  masked=out+masked.slice(at)
 }

 // upi://pay?pa=name@bank opens a payment app. The ID inside it is read again below, as any other payment ID.
 for(const m of masked.matchAll(/\bupi:\/\/pay\/?\?([^\s"'<>]{5,400})/gi)){
  const raw=/(?:^|&)pa=([^&]{3,120})/i.exec(m[1])?.[1]||'';let id='';try{id=decodeURIComponent(raw).trim().toLowerCase()}catch{}
  if(!/^[\w.+-]{2,}@[a-z][a-z0-9]{1,63}$/.test(id))continue
  add('paylink',m.index,m.index+m[0].length,'upi://pay?pa='+id,'observed','Link that opens a UPI app and pays '+id+'.')
  if(!raw.includes('@'))addPersonal('upi',m.index,m.index+m[0].length,id,'observed','Read from a payment link.')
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
   const on=/^(?:insta|இன்ஸ்டா)/i.test(platform?.other||'')?'instagram':/^(?:facebook|fb$|பேஸ்புக்)/i.test(platform?.other||'')?'facebook':'',wide={twitter:['X','x.com/'],youtube:['YouTube','youtube.com/@'],snapchat:['Snapchat','snapchat.com/add/']}[(platform?.other||'').toLowerCase()]
   if(on)addPersonal(on,start,end,(on==='facebook'?'facebook.com/':'@')+name.toLowerCase(),'inferred','Handle written next to the word '+(on==='facebook'?'Facebook':'Instagram')+'.')
   else if(wide)addPersonal('profile',start,end,wide[1]+name.toLowerCase(),'inferred','Handle written next to the word '+wide[0]+'.')
   else addPersonal('handle',start,end,'@'+name.toLowerCase(),'unknown',platform?.other?'Handle on another platform ('+platform.other+'). Not checked in this version.':'Handle with no platform stated.')
  }
  lastHandle=end
  return end
 })
 return [...found.values()].sort((a,b)=>a.start-b.start||a.end-b.end||(a.kind<b.kind?-1:1))
}

// ---- C2: watchlist ----
// Suggestions only. A watchlist result never links complaints or changes priority.
const SECOND_LEVEL=words('co com gov org net ac edu nic res gen firm ind bank fin')
const LOOKALIKES={'0':'o','1':'l','3':'e','5':'s','\u0430':'a','\u0435':'e','\u043e':'o','\u0440':'p','\u0441':'c','\u0443':'y','\u0445':'x','\u0456':'i','\u0455':'s','\u0458':'j','\u043a':'k','\u043c':'m','\u0442':'t','\u03bf':'o','\u03b1':'a','\u03c1':'p','\u03bd':'v','\u0131':'i'}
const fold=s=>[...s.normalize('NFKD').replace(/\p{M}/gu,'')].map(c=>LOOKALIKES[c]||c).join('').replace(/-/g,'').replace(/rn/g,'m').replace(/vv/g,'w')
const editLimit=n=>n<5?0:n<9?1:2
const cleanHost=h=>String(h).trim().toLowerCase().replace(/^www\./,'')
// "pay.shop.co.in" has the names pay and shop; shop is the one that was registered.
function hostNames(host){
 const labels=host.split('.'),n=labels.length
 return labels.slice(0,n>2&&labels[n-1].length===2&&SECOND_LEVEL.has(labels[n-2])?-2:-1)
}
function group(items,key){
 const map=new Map()
 for(const x of items){const k=key(x);if(!map.has(k))map.set(k,[]);map.get(k).push(x)}
 return map
}
// Every spelling of s with up to n characters removed. Two names within n edits share one.
function deletions(s,n){
 const all=new Set([s])
 let last=[s]
 for(;n>0;n--){
  const next=new Set()
  for(const x of last)for(let i=0;i<x.length;i++)next.add(x.slice(0,i)+x.slice(i+1))
  for(const x of next)all.add(x)
  last=next
 }
 return all
}
// Smallest set of character changes that turns the listed name into the found one.
function differences(expected,found){
 const a=[...expected],b=[...found],d=Array.from({length:a.length+1},(_,i)=>[i])
 for(let j=0;j<=b.length;j++)d[0][j]=j
 const swapped=(i,j)=>i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1]&&a[i-1]!==a[i-2]
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
  d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1))
  if(swapped(i,j))d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1)
 }
 const out=[]
 for(let i=a.length,j=b.length;i||j;){
  if(i&&j&&a[i-1]===b[j-1]&&d[i][j]===d[i-1][j-1]){i--;j--}
  else if(swapped(i,j)&&d[i][j]===d[i-2][j-2]+1){out.unshift({at:j-2,expected:a[i-2]+a[i-1],found:b[j-2]+b[j-1]});i-=2;j-=2}
  else if(i&&j&&d[i][j]===d[i-1][j-1]+1){out.unshift({at:j-1,expected:a[i-1],found:b[j-1]});i--;j--}
  else if(j&&d[i][j]===d[i][j-1]+1){out.unshift({at:j-1,expected:'',found:b[j-1]});j--}
  else{out.unshift({at:j,expected:a[i-1],found:''});i--}
 }
 return out
}
const shown=c=>'“'+c+'”'+(/[^\x00-\x7f]/.test(c)?' ('+[...c].map(x=>'U+'+x.codePointAt(0).toString(16).toUpperCase().padStart(4,'0')).join(' ')+')':'')
const explain=list=>list.map(d=>!d.expected?'extra '+shown(d.found):!d.found?'missing '+shown(d.expected):shown(d.found)+' instead of '+shown(d.expected)).join(', ')

// entries: {host,name,list} where list is 'genuine' (real sites that get imitated) or 'reported'.
function indexWatchlist(entries){
 const items=entries.map((e,i)=>{
  const host=cleanHost(e?.host??''),names=hostNames(host)
  if(!names.length||!host.split('.').every(l=>LABEL.test(l))||!e.name||!['genuine','reported'].includes(e.list))throw Error('Check watchlist entry '+(i+1)+' for an invalid site, missing name or unknown list.')
  const label=names[names.length-1]
  return {host,name:String(e.name),list:e.list,label,folded:fold(label)}
 })
 const near=new Map()
 for(const x of items)for(const v of deletions(x.label,editLimit(x.label.length))){if(!near.has(v))near.set(v,[]);near.get(v).push(x)}
 return {size:items.length,hosts:group(items,x=>x.host),folded:group(items,x=>x.folded),near,longest:Math.max(0,...items.map(x=>x.label.length)),lengths:[...new Set(items.map(x=>x.folded.length))]}
}
function checkHost(value,index){
 const host=cleanHost(value),result=(status,reason,matches=[])=>({host,status,reason,matches})
 if(!index?.size)return result('unknown','No watchlist loaded.')
 if(host.split('.').some(l=>l.startsWith('xn--')))return result('unknown','Encoded international name. Not compared in this version.')
 const matches=[],seen=new Set()
 const note=(x,type,label,diff,reason)=>{if(!seen.has(x)){seen.add(x);matches.push({reference:x.host,name:x.name,list:x.list,type,label,differences:diff,reason})}}
 for(let h=host;h.includes('.');h=h.slice(h.indexOf('.')+1))for(const x of index.hosts.get(h)||[]){
  note(x,'exact',x.label,[],(h===host?'Same as ':'Part of ')+x.host+', listed as '+(x.list==='genuine'?'the genuine site of ':'previously reported: ')+x.name+'.')
 }
 if(matches.some(m=>m.list==='genuine'))return result('match','This is a listed genuine site. Being named in a complaint does not make it fraudulent.',matches)
 const names=hostNames(host)
 names.forEach((label,i)=>{
  const main=i===names.length-1,folded=fold(label)
  for(const x of index.folded.get(folded)||[]){
   if(x.label!==label)note(x,'similar-characters',label,differences(x.label,label),'Reads like '+x.host+': '+explain(differences(x.label,label))+'.')
   else if(main)note(x,'other-ending',label,[],'Same name as '+x.host+' with a different ending.')
   else note(x,'name-inside',label,[],'Uses the name of '+x.host+' in front of a different site.')
  }
  if(label.length>3&&label.length<=index.longest+2)for(const v of deletions(label,label.length<7?1:2))for(const x of index.near.get(v)||[]){
   if(seen.has(x))continue
   const diff=differences(x.label,label)
   if(diff.length<=editLimit(x.label.length))note(x,'similar-spelling',label,diff,'Close to '+x.host+': '+explain(diff)+'.')
  }
  const parts=new Set(label.split('-').map(fold))
  for(const n of index.lengths)if(n>=6&&n<folded.length)for(let at=0;at+n<=folded.length;at++)parts.add(folded.slice(at,at+n))
  for(const part of parts)for(const x of part.length>2&&index.folded.get(part)||[])note(x,'extra-words',label,[],'Contains the name of '+x.host+' with extra words.')
 })
 if(matches.some(m=>m.type==='exact'))return result('match','On the loaded list as previously reported.',matches)
 if(matches.length)return result('lookalike','Similar to a listed name. Similarity alone is not proof.',matches)
 return result('no-match','Not on the loaded list. This does not establish safety.')
}
// Most serious first. A genuine site comes last, so it never hides a look-alike named beside it.
const concern=c=>c.status==='match'?(c.matches.some(m=>m.type==='exact'&&m.list==='reported')?0:4):['lookalike','unknown','no-match'].indexOf(c.status)+1
function checkFindings(findings,index,cache){
 if(!index?.size)return {status:'unknown',reason:'No watchlist loaded.',checks:[]}
 const checks=new Map()
 for(const f of findings)if(f.kind==='domain'&&!checks.has(f.value)){
  if(!cache.has(f.value))cache.set(f.value,checkHost(f.value,index))
  checks.set(f.value,f.status==='unknown'?{host:f.value,status:'unknown',reason:'The full address is unclear, so it was not compared.',matches:[]}:cache.get(f.value))
 }
 if(!checks.size)return {status:'unknown',reason:'No site name found in the complaint text.',checks:[]}
 const list=[...checks.values()].sort((a,b)=>concern(a)-concern(b))
 return {status:list[0].status,reason:list[0].reason,checks:list}
}
// Invented names on the reserved .example ending, for demonstration only.
const demoWatchlist=[
 {host:'marudham-bank.example',name:'Marudham Bank (invented)',list:'genuine'},
 {host:'neithal-invest.example',name:'Neithal Investments (invented)',list:'genuine'},
 {host:'kurinji-jobs.example',name:'Kurinji Jobs (invented)',list:'genuine'},
 {host:'quickprofit-desk.example',name:'Quick Profit Desk (invented)',list:'reported'}
]

// ---- Complaint links ----
const ROLE={victim:"the complainant's own contact",support:'a support contact',reported:'a reported contact',unknown:'a contact with no stated role'}
const MOST_LINKS=40
function analyze(rows,options={}){
 const payees=group(rows.filter(r=>r.payee),r=>r.payee.toLowerCase()),contacts=group(rows.filter(r=>r.contact),r=>r.contact)
 const index=options.watchlist&&indexWatchlist(options.watchlist),cache=new Map()
 return rows.map(r=>{
  const others=(map,key)=>(map.get(key)||[]).filter(p=>p.id!==r.id)
  const peers=others(payees,r.payee.toLowerCase()),sameContact=others(contacts,r.contact)
  const bothReported=p=>r.role==='reported'&&p.role==='reported'
  const excluded=sameContact.filter(p=>!bothReported(p))
  // One payment ID in a thousand complaints would give a million lines. The strongest ones are kept in full, and the rest is counted.
  const isStrong=p=>bothReported(p)&&r.contact&&p.contact===r.contact,top=peers.length>MOST_LINKS?[...peers.filter(isStrong),...peers.filter(p=>!isStrong(p))].slice(0,MOST_LINKS):peers
  const links=top.map(p=>{
   const strong=isStrong(p)
   return {otherId:p.id,status:'candidate',basis:strong?['payee','contact']:['payee'],reason:strong?`Same payment recipient (${r.payee}) and same reported contact (${r.contact}).`:`Same payment recipient (${r.payee}) only. Verify independently.`}
  }).concat(excluded.slice(0,MOST_LINKS).map(p=>({otherId:p.id,status:'excluded',basis:['contact'],reason:`Both list ${r.contact}, but it is ${ROLE[r.role]} in ${r.id} and ${ROLE[p.role]} in ${p.id}.`})))
  // The officer's own marks count too. Without clues.js this is the plain list.
  const read=extractFindings(r),findings=root.Kaval.withMarks?root.Kaval.withMarks(read,options.marks?.[r.id],r):read
  return {...r,peers:top.map(p=>p.id),excluded:excluded.slice(0,MOST_LINKS).map(p=>p.id),...(peers.length>MOST_LINKS||excluded.length>MOST_LINKS?{linkCount:{peers:peers.length,excluded:excluded.length,strong:peers.filter(isStrong).length}}:{}),priority:links.some(l=>l.basis.length>1)?'High':peers.length?'Review':'Routine',findings,links,watchlist:checkFindings(findings,index,cache)}
 }).sort((a,b)=>['High','Review','Routine'].indexOf(a.priority)-['High','Review','Routine'].indexOf(b.priority))
}
root.Kaval={sharedPage,siteName,bareSite,bareHost,sharedHosts,sitesNamed,MOST_LINKS,analyze,parseCSV,extractFindings,indexWatchlist,checkHost,demoWatchlist}
})(globalThis)
