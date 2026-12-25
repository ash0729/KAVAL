// Patrol: reads a very long list of site names or posts, keeps what fits one category, and says which targets to look at first.
// It works on the words alone. Nothing here opens a site, and nothing here calls a site safe.
// Classic script, loaded after address.js. The same rules run in the page and in the KAVAL app.
(function(root){
const K=root.Kaval,MOST=1_000_000,LONG=2000,KEPT=200,SHOWN=20
// ---- What an officer can choose. Another category is one more block here, with its words and its tests. ----
const CATEGORIES={
 trading:{label:'Trading',ta:'வர்த்தகம்',about:'Fake brokers, share tips and investment groups',type:'investment',postKinds:['investment','market'],nameKinds:['investment','market'],also:['SEBI'],
  words:/\b(?:trad(?:e|es|er|ing)|invest(?:s|ed|ing|or|ors|ment|ments)?|(?<!\b(?:fresh|new|old|in|of|full|limited|more|ready|our) )stocks?(?! (?:clearance|arriv|avail|vand|today|irukk|is ready))|share (?:market|tips)|intraday|nifty|sensex|sebi|demat|brokers?|ipo|forex|crypto|bitcoin|mutual funds?|portfolio|profits?|returns|laabam|labam|mudhaleedu)\b|முதலீ|வர்த்தக|பங்குச்|பங்கு சந்தை|லாப/i,
  name:/trad(?:e(?!rs|mark)|ing)|invest|stock|demat|broker|nifty|sensex|sebi|forex|crypto|bitcoin|profit|wealth|capital|mutualfund|(?:^|[.\-\d])(?:fx|ipo|sip|funds?|shares?)(?=[.\-\d]|$)/,
  anchor:['Real brokers are on the SEBI list.','They collect money only on payment IDs that end in @valid and the name of the bank.'],
  strong:'A name such as SEBI or a known broker, together with an ordinary payment ID.'},
 banking:{label:'Banking',ta:'வங்கி',about:'Fake bank pages, KYC messages and card calls',type:'bank',postKinds:['bank'],nameKinds:['bank','payments'],also:[],
  words:/\b(?:banks?|banking|e?kyc|netbanking|atm|otp|cvv|upi pin|debit card|credit card|pan card|ifsc|account (?:is |will be |has been |was )?(?:blocked|suspended|frozen|closed))\b|வங்கி|கேஒய்சி|ஓடிபி|ஏடிஎம்/i,
  name:/bank|kyc|creditcard|debitcard|(?:^|[.\-\d])(?:atm|cards?|otp|pan|upi)(?=[.\-\d]|$)/,
  anchor:['Real banks use addresses that end in .bank.in.','Only banks approved by the Reserve Bank of India can own one.'],
  strong:'The name of a bank, together with a request for KYC, a PIN or an OTP on an address that is not the bank’s.'}
}
// ---- Telling a public warning from a scam that says "beware". A warning gives nobody a way to pay or reply. ----
const ADVICE=/\b(?:beware|be careful|never share|do not share|don'?t share|don'?t fall|police warning|fraud alert|awareness|sebi (?:warns|says|cautions)|rbi (?:warns|says|cautions)|cybercrime\.gov\.in|call 1930)\b|பகிர வேண்டாம்|பகிராதீர்கள்|ஜாக்கிரதை|எச்சரிக்கை/i
const ASKS=/\b(?:e?kyc|otp|pin|cvv|pan card|aadhaar|card (?:number|details)|password|verify|re-?activate|unblock)\b|கேஒய்சி|ஓடிபி|சரிபார்/i
const THREAT=/\b(?:account|card|net ?banking|yono|kyc)\b[^.!?]{0,40}\b(?:blocked|block|suspended|frozen|closed|deactivated|stop working|on hold|validity over|expir(?:ed|es|ing))\b|(?:கார்டு|கணக்கு|அட்டை)[^.!?]{0,30}(?:காலாவதி|முடக்க)|\bkyc\b[^.!?]{0,24}\b(?:expired?|pending|mudinji\w*)\b|\bblock aagum\b|கணக்கு[^.!?]{0,30}(?:முடக்க|மூடப்)|கேஒய்சி[^.!?]{0,20}(?:முடிந்த|காலாவதி)/i
// Something in a post that a person could pay, call or open. Used on every post, so it has to be quick.
const TOKEN=/(?<![\w.+-])[\w.+-]{2,64}@[a-z]{2,20}\b(?!\.[a-z])|(?<![\d.])(?:\+?91[ -]?|0)?[6-9]\d{4}[ -]?\d{5}(?!\d)|\bt\.me\/\w{5,32}|(?<![\w.])@[a-z]\w{4,31}|(?<![\w.-])[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63}){0,5}\.[a-z]{2,24}\b/gi
// More signs that only make sense inside one category. Each needs something to pay, call or open in the same post.
// id, weight, what to call it, the words, words that must also be there, what it means
const PERIOD='(?:daily|every (?:single )?day|per day|a day|weekly|every week|a week|monthly|every month|per month|a month|மாதம்|தினமும்|வாரம்)'
const MORE={
 trading:[
  ['tips',2,'Share tips from a private contact',/\b(?:intraday|ipo|stocks?|shares?|options?|trading|market|nifty)\b[^.!?]{0,40}\b(?:calls?|tips?|signals?|before listing)\b|\b(?:sure ?shot|jackpot)\b[^.!?]{0,30}\b(?:calls?|tips?|trades?)\b/i,null,'People who sell tips must be registered with SEBI.'],
  ['multiply',2,'Promises to multiply money',/\b(?:double|triple|irattippu|[2-9]x)\b[^.!?]{0,30}\b(?:days?|naal\w*|weeks?|hours?|months?)\b|\b(?:days?|naal\w*|weeks?|hours?)\b[^.!?]{0,20}\b(?:double|triple|irattippu|[2-9]x)\b|\bpanam (?:double|irattippu)\b|\b\d[\d,.]*\s*(?:k|lakhs?)?\s*(?:into|became|to)\s*\d[\d.,]*\s*(?:k|lakhs?|crores?)\b/i],
  ['steady',2,'Promises a fixed income',new RegExp(`(?<![\\p{L}\\p{N}])${PERIOD}[^.!?]{0,24}\\d[\\d,]{2,}|(?<!fees? )(?<!fees? rs )\\d[\\d,]{2,}\\s*${PERIOD}(?![\\p{L}\\p{N}])`,'iu'),/\b(?:earn\w*|income|take|get|confirm\w*|sure|payout|return)\b|வருமான|உறுதி|லாப/i],
  ['noloss',2,'Says nobody can lose',/\b(?:no|zero|without|never a) loss(?:es)?\b|நஷ்டம் இல்ல|loss (?:illa|varadhu)/i],
  ['special',2,'Offers secret or special access',/\binsider? (?:news|info\w*|tips?|trading)\b|\bbelow (?:the )?market price\b|\binstitutional (?:trading )?account\b|\b(?:ipo|allotment)\b[^.!?]{0,24}\b(?:quota|guaranteed|confirmed)\b/i],
  ['handle',2,'Wants to trade in someone else’s account',/\baccount (?:handling|management)\b|\bgive (?:me|us) (?:your |the )?(?:login|password|account)\b/i],
  ['pay-to-withdraw',3,'Pay more to get money out',/\b(?:withdraw\w*|balance|profit)\b[^!?]{0,60}\b(?:tax|fees?|charges?)\b[^!?]{0,60}\b(?:first|releas\w*|clear\w*|unlock\w*)\b|\b(?:clear|pay)\b[^!?]{0,40}\btax\b[^!?]{0,60}\b(?:first|releas\w*|unlock\w*|withdraw\w*)\b/i]],
 banking:[
  ['points',2,'Points or cash that run out',/\b(?:reward|card|bonus|credit card) points?\b[^.!?]{0,60}\b(?:expir\w*|laps\w*|ends?|today|tonight|redeem|claim|cash)\b|\bcashback\b[^.!?]{0,40}\b(?:waiting|claim|pending|expir\w*)\b/i],
  ['card-secret',2,'Asks for card numbers or a secret number',/\b(?:card number|atm pin|bank pin|your pin|enter (?:the |your )?pin|(?:3|three) digits)\b|ரகசிய எண்|கார்டு எண்/i],
  ['not-you',2,'Frightens with a payment you did not make',/\bif (?:this |it )?(?:was |is )?not (?:you|done by you)\b|\bneenga illana\b|நீங்கள் இல்லை என்றால்/i],
  ['no-papers',2,'A card or loan without any papers',/\b(?:no|without|bad) (?:income proof|cibil|documents?|papers?|salary slip)\b/i,/\b(?:fees?|charges?|pay|deposit)\b|கட்டணம்/i]]
}
const OTHER=[/\b(?:jobs?|recruitment|work from home|velai|hiring)\b|வேலை/i,/\b(?:order|sarees?|delivery|shop|pudavai)\b|புடவை|ஆர்டர்/i,/\b(?:loans?|kadan|emi)\b|கடன்/i,/\b(?:arrest|customs|warrant|cbi|narcotics)\b|கைது/i]
const BIT={investment:1,bank:2,job:4,shopping:8,loan:16,arrest:32}
const COMMON_KINDS=3,OFTEN=5
// Letters that scammers swap: neithal-lnvest reads like neithal-invest.
const skeleton=s=>s.replace(/rn/g,'m').replace(/vv/g,'w').replace(/[i1|]/g,'l').replace(/0/g,'o').replace(/5/g,'s')
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),clean=s=>s.replace(/ \(invented\)$/,'')
const kindsOf=x=>{let n=0;for(;x;x&=x-1)n++;return n}
const hash=(s,h)=>{for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0}
// A copy that does not keep the whole file in memory behind it.
const own=s=>JSON.parse(JSON.stringify(s))
const short=(s,n=60)=>s.length>n?s.slice(0,n-1)+'…':s,spaced=v=>String(v).replace(/^\+91(\d{5})(\d{5})$/,'+91 $1 $2')

function prepare(id){
 const c=CATEGORIES[id];if(!Object.hasOwn(CATEGORIES,id))throw Error('Choose trading or banking.')
 if(c.ready)return c
 const brands=K.brands(),of=kinds=>brands.filter(b=>kinds.includes(b.kind)),names=[...of(c.postKinds).flatMap(b=>[clean(b.name),...b.also]),...c.also].filter(n=>n.length>2)
 const labels=new Set(of(c.nameKinds).flatMap(b=>[...b.hosts.map(h=>K.registered(h).split('.')[0]),...[clean(b.name),...b.also].map(n=>n.toLowerCase().replace(/[^a-z0-9]/g,''))])),long=[...labels].filter(l=>l.length>5),brief=[...labels].filter(l=>l.length>2&&l.length<=5)
 c.named=new RegExp(`(?<![\\p{L}\\p{N}])(?:${names.sort((a,b)=>b.length-a.length).map(esc).join('|')})(?![\\p{L}\\p{N}])`,'iu')
 c.brandName=new RegExp(`${long.map(l=>esc(skeleton(l))).join('|')}|(?:^|[.\\-])(?:${brief.map(l=>esc(skeleton(l))).join('|')})(?=[.\\-]|$)`)
 c.copied=long.filter(l=>l.length>7).map(l=>({label:l,like:skeleton(l)})).sort((a,b)=>b.label.length-a.label.length)
 return c.ready=true,c
}
// One line that holds a site name and nothing else, as in a list of new sites.
function asName(t){
 if(t.length>300||/\s/.test(t))return ''
 const m=/^(?:https?:\/\/)?(?:\*\.)?((?:[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?\.)+[\p{L}][\p{L}\p{N}-]{1,62})\.?(?::\d{1,5})?(?:[\/?#]\S*)?$/iu.exec(t)
 return m?m[1].toLowerCase().replace(/^www\./,''):''
}
const keyOfToken=t=>{
 const s=t.toLowerCase();if(s[0]==='@')return 'telegram|'+s
 if(s.startsWith('t.me/'))return 'telegram|@'+s.slice(5)
 if(s.includes('@'))return 'payment|'+s
 if(/^[+\d]/.test(s)&&!/[a-z]/.test(s))return 'phone|+91'+s.replace(/\D/g,'').slice(-10)
 return 'site|'+K.registered(s.replace(/^www\./,''))
}
// Payment IDs, phones and sites from the complaints. A value that turns up in three kinds of scam is a common service and proves nothing.
function knownClues(results){
 const all=new Map
 for(const r of results||[])for(const k of K.keysOf(r).strong){
  const key=k.type+'|'+(k.type==='site'?K.registered(k.value):k.value);if(k.type==='site'&&K.inspectAddress(k.value).owner)continue
  const x=all.get(key)||all.set(key,{ids:[],types:[]}).get(key);if(!x.ids.includes(r.id))x.ids.push(r.id);const t=r.type?.id||K.scamType(r.story).id;if(t!=='unknown'&&!x.types.includes(t))x.types.push(t)
 }
 return [...all].filter(([,x])=>x.types.length<COMMON_KINDS)
}

// ---- Reading a file in pieces ----
// A text file has one name or post on each line. A table (CSV) has a heading row, and KAVAL picks the column with the words.
const TEXTS=/^(?:text|posts?|story|messages?|content|caption|body|tweet|comment|description|what happened|full text|செய்தி|பதிவு)$/i,SITES=/^(?:urls?|links?|domains?|domain name|sites?|websites?|host|hostname|common name|address)$/i
function patrolReader(file,on){
 let mode='',buf='',cells=[],cell='',quoted=false,after=false,row=0,cols=null,first=[],mark=',',full=false,broken=0,seen=0
 const info={column:'',more:false,warning:''}
 const give=t=>{if(!full&&on(t)===false){full=true;info.more=true}}
 function choose(){
  const head=first[0]||[],a=head.findIndex(h=>TEXTS.test(h.trim())),b=head.findIndex(h=>SITES.test(h.trim()))
  if(a>=0||b>=0){cols=[a,b].filter(i=>i>=0);info.column=cols.map(i=>head[i].trim()).join(' and ');first.shift()}
  else{const size=[];for(const r of first)r.forEach((x,i)=>size[i]=(size[i]||0)+x.length);cols=[size.indexOf(Math.max(...size,0))];info.column=first.length>1||head.length>1?'column '+(cols[0]+1):''}
  for(const r of first)give(cols.map(i=>r[i]||'').join(' ').trim());first=[]
 }
 function record(){
  cells.push(cell);cell='';after=false;const r=cells;cells=[];if(r.length===1&&!r[0].trim())return
  row++;if(cols)give(cols.length===1?(r[cols[0]]||''):cols.map(i=>r[i]||'').join(' '));else{first.push(r);if(first.length===21)choose()}
 }
 function table(s){
  for(let i=0;i<s.length;i++){
   const ch=s[i]
   if(quoted){const j=s.indexOf('"',i);if(j<0){cell+=s.slice(i);i=s.length}else{cell+=s.slice(i,j);i=j;quoted=false;after=true};if(cell.length>100000)throw Error(`Row ${row+1} opens a quote mark that never closes. Save the file as CSV again and try once more.`);continue}
   if(ch==='"'){if(after){cell+='"';quoted=true;after=false}else if(!cell.trim()){cell='';quoted=true}else cell+=ch;continue}
   if(ch===mark){cells.push(cell);cell='';after=false;continue}
   if(ch==='\n'){record();if(full)return;continue}
   if(ch==='\r')continue
   let j=i+1;while(j<s.length){const x=s.charCodeAt(j);if(x===10||x===13||x===34||s[j]===mark)break;j++}cell+=s.slice(i,j);i=j-1;after=false
  }
 }
 function start(){
  const line=buf.slice(0,buf.search(/\r?\n|$/)).replace(/^\uFEFF/,'');buf=buf.replace(/^\uFEFF/,'')
  if(buf.startsWith('PK')||/[\0-\x08]/.test(buf.slice(0,4000)))throw Error('This is not a text file. Save the list as CSV or as plain text first.')
  mark=line.includes('\t')?'\t':line.includes(',')||!line.includes(';')?',':';'
  mode=/\.(?:csv|tsv)$/i.test(file)||line.split(mark).some(h=>TEXTS.test(h.trim().replace(/^"|"$/g,''))||SITES.test(h.trim().replace(/^"|"$/g,'')))?'table':'lines'
 }
 function lines(){
  let at=0,j;while(!full&&(j=buf.indexOf('\n',at))>=0){const t=buf.slice(at,j).trim();if(t)give(t);at=j+1}
  buf=buf.slice(at);if(buf.length>1e6)throw Error('One line of this file is longer than a million letters. Put one name or post on each line.')
 }
 return {
  info,
  push(s){
   if(full)return false
   if(seen<200000){broken+=(s.match(/\uFFFD/g)||[]).length;seen+=s.length}
   buf+=s;if(!mode){if(buf.length<4096)return true;start()}
   if(mode==='table'){const t=buf;buf='';table(t);return !full}
   lines();return !full
  },
  end(){
   if(!mode&&buf)start()
   if(mode==='table'){if(!full){const t=buf;buf='';table(t);if(quoted)throw Error(`Row ${row+1} opens a quote mark that never closes. Save the file as CSV again and try once more.`);if(cell||cells.length)record()}if(!cols&&first.length)choose()}
   else{lines();if(buf.trim())give(buf.trim())}
   if(broken>20&&broken>seen/500)info.warning='Some letters could not be read. Save the file as UTF-8 and try again.'
   return info
  }
 }
}

// ---- One patrol ----
function patrol(id,options={}){
 const c=prepare(id),known=new Map(options.known||[]),w={...Object.fromEntries(K.SIGN_LIST.map(s=>[s.id,s.weight])),careful:2,...options.weights},SIZE=options.small||options.record?1<<18:1<<22,A=new Uint8Array(SIZE),B=new Uint8Array(SIZE),mine=BIT[c.type]
 const rows=[],keys=new Map,hosts=new Map,n={read:0,names:0,posts:0,fits:0,advice:0,warned:0}
 const mark=(k,bit)=>{A[hash(k,2166136261)&SIZE-1]|=bit;B[hash(k,84696351)&SIZE-1]|=bit},kinds=k=>A[hash(k,2166136261)&SIZE-1]&B[hash(k,84696351)&SIZE-1]
 function site(host){
  let x=hosts.get(host);if(x)return x
  const a=K.inspectAddress(host),add=[]
  if(a.ok)for(const s of a.signs)if(w[s.id])add.push({id:s.id,label:s.label,weight:w[s.id],reason:s.reason})
  // neithal-lnvest-vip: a real name with swapped letters and extra words around it.
  if(a.ok&&!a.owner&&!add.some(s=>s.id==='copycat'||s.id==='borrowed')&&w.copycat){const plain=a.shown.toLowerCase(),like=skeleton(plain),hit=c.copied.find(b=>like.includes(b.like)&&!plain.includes(b.label));if(hit)add.push({id:'copycat',label:'Copies a real name',weight:w.copycat,reason:`It reads like “${hit.label}”, but some letters are swapped.`})}
  x={host:a.ok?a.host:host,shown:a.ok?a.shown:host,owner:a.ok?a.owner:null,signs:a.ok&&!a.owner?add:[],skip:!a.ok||!!a.owner||a.signs.some(s=>s.id==='short'),reg:a.ok?a.registered:host}
  if(hosts.size<200000)hosts.set(host,x);return x
 }
 function keep(row){
  const i=rows.push(row)-1
  for(const k of row.keys){let x=keys.get(k);if(!x)keys.set(k,x=[]);if(x.at(-1)!==i)x.push(i)}
  row.signs.sort((a,b)=>b.weight-a.weight);row.hit=row.signs.reduce((s,x)=>s+x.weight,0)>=w.careful;if(row.hit)n.warned++;return row
 }
 // A name from the public record of certificates. It stands alone, so the stricter rules of names.js decide.
 const once=new Set,add0=host=>{
  n.names++
  const reg=K.registered(host),key='site|'+reg,signs=K.nameCase(id,host)?.signs||[];if(known.size)seenBefore([key],signs)
  if(!signs.length){if(c.name.test(host))n.fits++;return}
  n.fits++;if(once.has(host))return;if(once.size<200000)once.add(host)
  keep({n:n.read,name:true,text:own(short(host,300)),keys:[key],signs,sites:[own(host)],shape:/\d/.test(reg)?reg.replace(/\d+/g,'#'):'',found:[]})
 }
 const seenBefore=(ks,signs)=>{for(const k of ks){const x=known.get(k);if(x){const v=k.slice(k.indexOf('|')+1);signs.push({id:'known',label:'Already in a complaint',weight:3,reason:`${spaced(v)} is in ${x.ids.length===1?'complaint '+x.ids[0]:x.ids.length+' complaints, for example '+x.ids[0]}.`,ids:x.ids.slice(0,20)});return}}}
 function addName(host,t){
  n.names++
  const plain=/[^\x00-\x7f]|xn--/.test(host)?K.readable(host):host,key='site|'+K.registered(host)
  if(!c.name.test(plain)&&!c.brandName.test(skeleton(plain))&&!(known.size&&known.has(key)&&known.get(key).types.includes(c.type)))return
  n.fits++
  const s=site(host);if(s.owner)return
  const signs=[...s.signs];seenBefore([key],signs);if(!signs.length)return
  keep({n:n.read,name:true,text:own(short(t,300)),keys:s.skip?[]:[key],signs,sites:[s.host],shape:/\d/.test(s.reg)&&s.signs.some(x=>x.id==='borrowed'||x.id==='copycat')?s.reg.replace(/\d+/g,'#'):'',found:[]})
 }
 function addPost(t){
  n.posts++
  let ours=c.words.test(t)||c.named.test(t)
  if(!ours){
   const got=t.match(TOKEN);if(!got)return
   let bit=0;for(let i=0;i<OTHER.length&&!bit;i++)if(OTHER[i].test(t))bit=4<<i
   for(const x of got){const k=keyOfToken(x);if(bit)mark(k,bit);if(known.size&&known.get(k)?.types.includes(c.type))ours=true}
   if(!ours)return
  }
  const text=own(t),row={id:'',district:'',story:text,payee:'',contact:'',role:'unknown'};row.findings=K.extractFindings(row)
  const type=K.scamType(text).id,ks=[],sites=[]
  for(const k of K.keysOf(row).strong){if(k.type!=='site'){ks.push(k.type+'|'+k.value);continue}const s=site(k.value);sites.push(s);if(!s.skip)ks.push('site|'+s.reg)}
  if(BIT[type])for(const k of ks)mark(k,BIT[type])
  const signs=[];seenBefore(ks,signs)
  if(type!=='unknown'&&type!==c.type&&!c.named.test(text)&&!signs.length)return
  n.fits++
  const bad=sites.filter(s=>!s.owner),advice=ADVICE.test(text)
  if(!ks.length&&!bad.length){if(advice)n.advice++;else if(K.warningSigns({...row,watchlist:null}).some(s=>s.id==='pay-to-withdraw'))keep({n:n.read,text,keys:[],signs:[wordSign('pay-to-withdraw',K.warningSigns({...row,watchlist:null}).find(s=>s.id==='pay-to-withdraw'))],sites:[],found:row.findings});return}
  const named=c.named.exec(text)?.[0],brand=named&&K.brandNamed(named),pay=ks.filter(k=>k.startsWith('payment|')).map(k=>k.slice(8)),phone=ks.find(k=>k.startsWith('phone|'))?.slice(6),chat=ks.find(k=>k.startsWith('telegram|'))?.slice(9),where=bad[0]?.shown||pay[0]||(phone?spaced(phone):chat||'a contact')
  if(c.type==='investment'&&named){const v=pay.find(v=>!/@valid[a-z]+$/.test(v));if(v)signs.push({id:'broker-money',label:'A broker’s name with an ordinary payment ID',weight:3,reason:`It names ${named} and asks for money on ${v}. SEBI brokers use IDs that end in @valid and the bank’s name.`})}
  if(c.type==='bank'){
   const asks=ASKS.exec(text)?.[0],threat=THREAT.exec(text)?.[0],real=brand?.hosts?.[0]
   if(named&&asks&&bad.length)signs.push({id:'bank-elsewhere',label:'A bank’s name on someone else’s address',weight:3,reason:`It names ${named} and says “${asks}”, but ${bad[0].shown} is not the bank’s address.${real?` The real one is ${real}.`:''}`})
   else if(named&&(asks||threat)&&where)signs.push({id:'bank-private',label:'A bank’s name with a private contact',weight:2,reason:`It names ${named} and says “${asks||threat}”, but it gives ${where}. The bank’s own number is on its own website.`})
   if(threat&&where)signs.push({id:'threat',label:'Says an account or card stops, and offers a way out',weight:2,reason:`It says “${short(threat)}” and then gives ${where}.`})
  }
  for(const [sign,weight,label,re,also,means] of MORE[id]){const m=re.exec(text);if(!m||also&&!also.test(text)||sign==='tips'&&!phone&&!chat)continue;signs.push({id:sign,label,weight,reason:`It says “${short(m[0])}” and gives ${sign==='tips'?phone?spaced(phone):chat:where}.${means?' '+means:''}`,start:m.index,end:m.index+m[0].length})}
  for(const s of K.warningSigns({...row,watchlist:null})){if(s.id==='sebi-upi'&&signs.some(x=>x.id==='broker-money')||s.id==='asks-secret'&&signs.some(x=>x.id.startsWith('bank-')||x.id==='card-secret')||signs.some(x=>x.id===s.id))continue;const x=wordSign(s.id,s);if(x.weight)signs.push(x)}
  for(const s of bad)for(const x of s.signs)if(!signs.some(y=>y.id===x.id))signs.push({...x,reason:x.reason.includes(s.shown)?x.reason:`${s.shown}: ${x.reason}`})
  keep({n:n.read,text,keys:[...new Set(ks)],signs,sites:sites.filter(s=>!s.owner).map(s=>s.host),found:row.findings})
 }
 const wordSign=(id,s)=>({id,label:s.label,weight:w[id==='asks-secret'?'secret':id]??1,reason:s.reason.replace('The complaint says','It says'),start:s.start,end:s.end})
 return {
  add(text){
   if(options.record){n.read++;add0(text);return true}
   if(n.read>=MOST)return false
   n.read++;let t=text.length>LONG?text.slice(0,LONG):text;t=t.trim();if(!t)return true
   const host=t.length<=300&&asName(t);host?addName(host,t):addPost(t);return true
  },
  state:()=>({...n}),
  finish(more={}){return finish({c,id,rows,keys,kinds,n,mine,record:!!options.record,...more})}
 }
}

// ---- Rows that share a payment ID, a phone or a site are one target ----
function finish({c,id,rows,keys,kinds,n,members,record}){
 const up=rows.map((_,i)=>i),find=x=>{while(up[x]!==x)x=up[x]=up[up[x]];return x},common=new Map,shape=new Map
 for(const [k,list] of keys){if(kindsOf(kinds(k))>=COMMON_KINDS){common.set(k,list.length);continue}for(let j=1;j<list.length;j++){const a=find(list[0]),b=find(list[j]);if(a!==b)up[Math.max(a,b)]=Math.min(a,b)}}
 const groups=new Map;rows.forEach((r,i)=>{const g=find(i);let x=groups.get(g);if(!x)groups.set(g,x={rows:[],hit:false});x.rows.push(r);x.hit||=r.hit})
 // Names that differ only by a number share one line of the list. That is tidiness, not a claim that one person owns them.
 for(const [g,x] of groups){const s=x.rows[0].shape;if(!s||!x.rows.every(r=>r.name))continue;const y=shape.get(s);if(!y)shape.set(s,x);else{y.rows.push(...x.rows);y.alike=true;groups.delete(g)}}
 const targets=[]
 for(const g of groups.values()){
  if(!g.hit&&(g.rows.length<OFTEN||g.rows.every(r=>r.name)))continue
  const signs=new Map,clues=new Map,sites=new Map,ids=new Set
  for(const r of g.rows){
   for(const s of r.signs){const x=signs.get(s.id);if(!x)signs.set(s.id,{id:s.id,label:s.label,weight:s.weight,reason:s.reason,rows:1});else x.rows++;for(const v of s.ids||[])ids.add(v)}
   for(const k of r.keys)clues.set(k,(clues.get(k)||0)+1);for(const h of new Set(r.sites))sites.set(h,(sites.get(h)||0)+1)
  }
  const list=[...clues].map(([k,m])=>({kind:k.slice(0,k.indexOf('|')),value:k.slice(k.indexOf('|')+1),rows:m,...(common.has(k)?{common:true}:{})})).sort((a,b)=>!!a.common-!!b.common||b.rows-a.rows||(a.value<b.value?-1:1)),web=[...sites].sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1)).map(x=>x[0])
  if(!g.hit){const x=list.find(x=>!x.common&&x.rows>=OFTEN);if(!x)continue;signs.set('repeat',{id:'repeat',label:'The same contact again and again',weight:1,reason:`${spaced(x.value)} is in ${x.rows} posts about ${c.label.toLowerCase()}. The words themselves show no strong sign.`,rows:x.rows})}
  const best=[...signs.values()].sort((a,b)=>b.weight-a.weight||b.rows-a.rows),free=list.filter(x=>!x.common),level=g.hit?best[0].weight:1
  const site=free.find(x=>x.kind==='site'),lead=site?{kind:'site',value:record?site.value:web.find(h=>K.registered(h)===site.value)||site.value}:free[0]?{kind:free[0].kind,value:free[0].value}:web[0]?{kind:'site',value:web[0]}:list[0]?{kind:list[0].kind,value:list[0].value}:{kind:'words',value:short(g.rows[0].text,70)}
  const texts=new Set,examples=[];for(const r of [...g.rows].sort((a,b)=>b.signs.length-a.signs.length||a.n-b.n)){if(texts.has(r.text))continue;texts.add(r.text);examples.push(example(r));if(examples.length===5)break}
  const names=g.rows.filter(r=>r.name).length
  targets.push({id:'T-'+hash(lead.kind+'|'+lead.value,2166136261).toString(16).padStart(8,'0')+hash(lead.kind+'|'+lead.value,84696351).toString(16).padStart(8,'0'),lead,level,rows:g.rows.length,names,posts:g.rows.length-names,first:g.rows[0].n,signs:best,clues:list.slice(0,12),moreClues:Math.max(0,list.length-12),sites:web.slice(0,12),moreSites:Math.max(0,web.length-12),known:[...ids].slice(0,20),alike:!!g.alike,examples,...(members?{members:g.rows.map(r=>r.n)}:{})})
 }
 // The order is a plain rule: serious signs first, then how many rows belong together, then how many different reasons.
 // One owner can put hundreds of names on the public record, so there the number of reasons counts before the number of names.
 targets.sort(record?(a,b)=>b.level-a.level||b.signs.length-a.signs.length||b.rows-a.rows||(a.lead.value<b.lead.value?-1:1):(a,b)=>b.level-a.level||b.rows-a.rows||b.signs.length-a.signs.length||a.first-b.first)
 const most=record?200:KEPT // a whole day of the record holds more targets than a list of posts
 return {category:id,label:c.label,counts:{...n,targets:targets.length,serious:targets.filter(t=>t.level===3).length,warning:targets.filter(t=>t.level===2).length,hint:targets.filter(t=>t.level===1).length,waiting:Math.max(0,n.fits-n.advice-targets.reduce((s,t)=>s+t.rows,0)),shown:Math.min(SHOWN,targets.length),kept:Math.min(most,targets.length)},common:[...common].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([k,m])=>({kind:k.slice(0,k.indexOf('|')),value:k.slice(k.indexOf('|')+1),rows:m})),targets:members?targets:targets.slice(0,most)}
}
// A short piece of the post, with the places an officer should look at.
function example(r){
 const end=Math.min(r.text.length,400),marks=[]
 const add=(a,b,kind)=>{if(b<=end&&a>=0&&b>a&&!marks.some(m=>a<m.end&&b>m.start))marks.push({start:a,end:b,kind})}
 for(const f of r.found)if(f.kind!=='url'&&['observed','inferred'].includes(f.status))add(f.start,f.end,'clue')
 for(const s of r.signs)if(s.end)add(s.start,s.end,'words')
 return {n:r.n,text:r.text.slice(0,end)+(r.text.length>end?'…':''),marks:marks.sort((a,b)=>a.start-b.start)}
}
Object.assign(K,{patrol,patrolReader,knownClues,patrolKinds:()=>Object.entries(CATEGORIES).map(([id,c])=>({id,label:c.label,ta:c.ta,about:c.about,anchor:c.anchor,strong:c.strong})),PATROL_MOST:MOST,PATROL_SHOWN:SHOWN})
})(globalThis)
