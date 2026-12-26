// What an address itself gives away, and the fixed rules that turn every sign into one plain answer.
// Classic script, loaded after campaigns.js. No network here. Reading a page is done by core/service/visit.py.
(function(root){
const K=root.Kaval,words=s=>new Set(s.split(/\s+/))
// Genuine addresses that scammers copy. Checked on 23 December 2026: every one of them existed.
// kind|name|addresses|other names people know it by
const REAL=`bank|State Bank of India|sbi.bank.in onlinesbi.sbi.bank.in sbi.co.in onlinesbi.sbi|SBI,YONO
bank|HDFC Bank|hdfc.bank.in hdfcbank.com|HDFC
bank|ICICI Bank|icici.bank.in icicibank.com|ICICI
bank|Axis Bank|axis.bank.in axisbank.com|
bank|Indian Bank|indianbank.bank.in indianbank.in|
bank|Indian Overseas Bank|iob.bank.in iob.in|IOB
bank|Canara Bank|canarabank.bank.in canarabank.com|Canara
bank|Punjab National Bank|pnb.bank.in pnbindia.in|PNB
bank|Bank of Baroda|bankofbaroda.bank.in bankofbaroda.in|
bank|Union Bank of India|unionbankofindia.bank.in unionbankofindia.co.in|Union Bank
bank|Bank of India|bankofindia.bank.in bankofindia.co.in|
bank|Kotak Mahindra Bank|kotak.bank.in kotak.com|Kotak
bank|IndusInd Bank|indusind.bank.in indusind.com|IndusInd
bank|Yes Bank|yes.bank.in yesbank.in|
bank|IDFC First Bank|idfcfirst.bank.in idfcfirstbank.com|IDFC
bank|Federal Bank|federal.bank.in federalbank.co.in|
bank|Karur Vysya Bank|kvb.bank.in|KVB
bank|City Union Bank|cityunionbank.com|
bank|Tamilnad Mercantile Bank|tmb.bank.in tmb.in tmbnet.in|TMB
bank|RBL Bank|rbl.bank.in rblbank.com|RBL
bank|Central Bank of India|centralbank.bank.in|
bank|UCO Bank|uco.bank.in ucobank.com|
bank|IDBI Bank|idbi.bank.in idbibank.in|IDBI
bank|South Indian Bank|southindianbank.bank.in southindianbank.com|
bank|AU Small Finance Bank|au.bank.in aubank.in|
bank|Equitas Small Finance Bank|equitas.bank.in equitasbank.com|Equitas
bank|Ujjivan Small Finance Bank|ujjivansfb.bank.in ujjivansfb.in|Ujjivan
bank|HSBC India|hsbc.bank.in hsbc.co.in|HSBC
bank|Standard Chartered India|sc.com|Standard Chartered
bank|SBI Card|sbicard.com|
bank|Bajaj Finance|bajajfinserv.in|Bajaj Finserv
bank|Muthoot Finance|muthootfinance.com|Muthoot
government|Reserve Bank of India|rbi.org.in|RBI
government|SEBI|sebi.gov.in|Securities and Exchange Board
government|National Cyber Crime Portal|cybercrime.gov.in|I4C
government|Income Tax Department|incometax.gov.in|Income Tax
government|UIDAI Aadhaar|uidai.gov.in|Aadhaar,UIDAI
government|India Post|indiapost.gov.in|
government|EPFO|epfindia.gov.in|EPFO
government|Passport Seva|passportindia.gov.in|Passport Seva
government|DigiLocker|digilocker.gov.in|DigiLocker
government|Parivahan|parivahan.gov.in|Parivahan
government|GST Portal|gst.gov.in|
government|Tamil Nadu Government|tn.gov.in|
government|Tamil Nadu Police|tnpolice.gov.in eservices.tnpolice.gov.in|
government|Tamil Nadu e-Sevai|tnesevai.tn.gov.in|
government|TN Electricity Board|tnpdcl.org tnebnet.org tnebltd.gov.in|TNEB,TANGEDCO,TNPDCL
insurance|LIC of India|licindia.in|LIC
government|IRCTC|irctc.co.in|IRCTC
market|NPCI|npci.org.in|NPCI,BHIM UPI
market|NSE India|nseindia.com|
market|BSE India|bseindia.com|
investment|Zerodha|zerodha.com|Zerodha
investment|Groww|groww.in|Groww
investment|Upstox|upstox.com|Upstox
investment|Angel One|angelone.in|Angel One
investment|ICICI Direct|icicidirect.com|
investment|HDFC Securities|hdfcsec.com|
investment|HDFC Mutual Fund|hdfcfund.com|
investment|SBI Mutual Fund|sbimf.com|
investment|Motilal Oswal|motilaloswal.com|Motilal Oswal
investment|5paisa|5paisa.com|5paisa
investment|CoinDCX|coindcx.com|CoinDCX
investment|Binance|binance.com|Binance
investment|Coinbase|coinbase.com|Coinbase
investment|TradingView|tradingview.com|
payments|Paytm|paytm.com|Paytm
payments|PhonePe|phonepe.com|PhonePe
payments|Google|google.com google.co.in|Google Pay,GPay
payments|CRED|cred.club|
payments|Razorpay|razorpay.com|Razorpay
payments|PayPal|paypal.com|PayPal
shop|Amazon|amazon.in amazon.com|Amazon
shop|Flipkart|flipkart.com|Flipkart
shop|Myntra|myntra.com|Myntra
shop|Meesho|meesho.com|Meesho
shop|Ajio|ajio.com|
shop|Nykaa|nykaa.com|Nykaa
shop|BigBasket|bigbasket.com|
shop|Swiggy|swiggy.com|Swiggy
shop|Zomato|zomato.com|Zomato
shop|JioMart|jiomart.com|JioMart
shop|Croma|croma.com|
shop|Pothys|pothys.com|Pothys
shop|OLX|olx.in|
telecom|Jio|jio.com|Jio
telecom|Airtel|airtel.in|Airtel
telecom|Vi|myvi.in|
telecom|BSNL|bsnl.co.in|BSNL
courier|DTDC|dtdc.com dtdc.in|DTDC
courier|Blue Dart|bluedart.com|Blue Dart
courier|Delhivery|delhivery.com|Delhivery
courier|FedEx|fedex.com|FedEx
courier|DHL|dhl.com|DHL
job|Naukri|naukri.com|Naukri
job|Indeed|indeed.com|
job|LinkedIn|linkedin.com|LinkedIn
social|WhatsApp|whatsapp.com|WhatsApp
social|Telegram|telegram.org|Telegram
social|Facebook|facebook.com|Facebook
social|Instagram|instagram.com|Instagram
social|YouTube|youtube.com|
social|X|x.com|
account|Microsoft|microsoft.com live.com office.com|Microsoft
account|Apple|apple.com icloud.com|
account|Netflix|netflix.com|Netflix
account|Wikipedia|wikipedia.org|
investment|Paytm Money|paytmmoney.com|
account|Amazon Web Services|amazonaws.com|
account|Microsoft sign-in|microsoftonline.com|
insurance|SBI Life|sbilife.co.in|
insurance|HDFC Life|hdfclife.com|
insurance|ICICI Lombard|icicilombard.com|
insurance|ICICI Prudential Life|iciciprulife.com|
investment|Kotak Securities|kotaksecurities.com|
investment|Axis Direct|axisdirect.in|`.split('\n').map(l=>{const [kind,name,hosts,also]=l.split('|');return {kind,name,hosts:hosts.split(' '),also:also?also.split(','):[]}})
const PRACTICE=[{kind:'bank',name:'Marudham Bank (invented)',hosts:['marudham-bank.example'],also:['Marudham Bank']},{kind:'investment',name:'Neithal Investments (invented)',hosts:['neithal-invest.example'],also:['Neithal Invest','Neithal Investments']},{kind:'job',name:'Kurinji Jobs (invented)',hosts:['kurinji-jobs.example'],also:['Kurinji Jobs']}]
const BRANDS=[...REAL,...PRACTICE]
const realList=REAL.flatMap(b=>b.hosts.map(host=>({host,name:b.name,list:'genuine'})))
const watchlist=[...K.demoWatchlist,...realList]
// Endings that a stranger cannot buy.
const CHECKED_ENDINGS=[['gov.in','Only government offices can own an address that ends in .gov.in.','A government address'],['nic.in','Only government offices can own an address that ends in .nic.in.','A government address'],['bank.in','Only banks approved by the Reserve Bank of India can own an address that ends in .bank.in.','An approved bank'],['fin.in','Only approved finance companies can own an address that ends in .fin.in.','An approved finance company']]
const FREE=words('github.io web.app firebaseapp.com netlify.app vercel.app pages.dev workers.dev weebly.com wixsite.com blogspot.com wordpress.com glitch.me 000webhostapp.com ngrok-free.app ngrok.io trycloudflare.com r2.dev replit.app godaddysites.com webflow.io framer.app framer.website surge.sh onrender.com herokuapp.com azurewebsites.net square.site mystrikingly.com carrd.co')
const SHORT=words('bit.ly tinyurl.com t.co cutt.ly is.gd rb.gy goo.gl ow.ly shorturl.at tiny.cc s.id t.ly rebrand.ly bitly.ws v.gd clck.ru lnkd.in')
const CHEAP=words('top xyz icu buzz cfd sbs click rest vip cyou bond quest monster lol shop online site store live fun link win loan tk ml ga cf gq work life')
const BAIT=/(?:^|[.\-\d])(kyc|e-?kyc|verify|verification|update|login|signin|secure|reward|rewards|refund|claim|lucky|bonus|gift|offer|block(?:ed)?|unblock|suspend(?:ed)?|helpline|customer-?care|support|challan|e-?challan|bill|earn|profit|double|vip|loan|prize|cashback|recovery|wallet|apk)(?=$|[.\-\d])|(kyc|verify|refund|reward|cashback|challan|lucky|bonus)/i
const SECOND=words('co com gov org net ac edu nic res gen firm ind bank fin')

// ---- Punycode, so "xn--" names can be read and compared (RFC 3492) ----
function decodeLabel(s){
 if(!s.startsWith('xn--'))return s
 const t=s.slice(4),cut=t.lastIndexOf('-'),out=cut>0?[...t.slice(0,cut)].map(c=>c.codePointAt(0)):[]
 let n=128,i=0,bias=72
 for(let p=cut>0?cut+1:0;p<t.length;){
  const old=i;let w=1
  for(let k=36;;k+=36){
   const c=t.charCodeAt(p++),d=c>=97&&c<=122?c-97:c>=48&&c<=57?c-22:-1
   if(d<0||i>2**31)return s
   i+=d*w;const m=k<=bias?1:k>=bias+26?26:k-bias
   if(d<m)break
   w*=36-m
  }
  const len=out.length+1;let delta=old?(i-old)>>1:Math.floor((i-old)/700);delta+=Math.floor(delta/len);let k=0
  for(;delta>455;k+=36)delta=Math.floor(delta/35)
  bias=k+Math.floor(36*delta/(delta+38));n+=Math.floor(i/len);i%=len
  if(n>0x10ffff)return s
  out.splice(i++,0,n)
 }
 try{return String.fromCodePoint(...out)}catch{return s}
}
const readable=host=>host.split('.').map(decodeLabel).join('.')
// The part someone had to register: "pay.shop.co.in" gives "shop.co.in", "x.github.io" gives "x.github.io".
function registered(host){
 const l=String(host).toLowerCase().replace(/\.$/,'').split('.'),n=l.length
 if(n<2||/^\d+(\.\d+){3}$/.test(host))return l.join('.')
 for(let i=1;i<n-1;i++)if(FREE.has(l.slice(i).join('.')))return l.slice(i-1).join('.')
 return l.slice(n>2&&l[n-1].length===2&&SECOND.has(l[n-2])?-3:-2).join('.')
}
const brandOf=host=>BRANDS.find(b=>b.hosts.some(h=>host===h||host.endsWith('.'+h)))||null
const sameOwner=(a,b)=>registered(a)===registered(b)||!!brandOf(a)&&brandOf(a)===brandOf(b)

// ---- Every sign KAVAL knows, with how much it counts. Officers can change the numbers. ----
// 0 ignore, 1 a hint, 2 a warning, 3 serious
const SIGNS=[
 ['copycat',3,'Copies a real name','address'],['borrowed',2,"Uses a real company's name",'address'],['reported',3,'On a list of reported sites','address'],['decoy',3,'Hides the real address behind an @','address'],['alphabet',3,'Letters from another alphabet','address'],['number',2,'A number instead of a name','address'],['bait',1,'Bait words in the address','address'],['cheap',1,'An ending scams often use','address'],['free',1,'A free page anyone can make','address'],['short',1,'A short link that hides where it goes','address'],['chain',1,'A long chain of names','address'],['dashes',1,'Many dashes in the name','address'],['nolock',1,'No secure connection','address'],['port',1,'An unusual door number','address'],
 ['new',3,'Made less than 30 days ago','site'],['young',1,'Made less than 6 months ago','site'],['certificate',2,'Broken security certificate','site'],['moved',1,'Sends you to a different site','site'],['hiding',3,'Shows a scanner one page and people another','site'],['differs',1,'The two pages do not match','site'],['whisper',3,'A secret message to AI checkers','site'],
 ['brand',3,'Pretends to be someone else','page'],['secret',2,'Asks for a card, PIN or OTP','page'],['password',1,'Asks for a password','page'],['away',2,'Sends what you type to another site','page'],['apk',2,'Offers an app file outside the app store','page'],['upi',1,'Asks for money to a UPI ID','page'],
 ['pay-to-withdraw',3,'Pay more to get money out','words'],['upfront-fee',2,'Fee before a job or loan','words'],['guaranteed-profit',2,'Promises sure profit','words'],['remote-app',2,'Asks to install a remote app','words'],['sebi-upi',2,'Broker without a @valid payment ID','words'],['pressure',1,'Rushes or threatens','words']
].map(([id,weight,label,group])=>({id,weight,label,group}))
const LIMITS={stop:4,careful:2},LABEL=Object.fromEntries(SIGNS.map(s=>[s.id,s.label]))
const defaults=()=>({...Object.fromEntries(SIGNS.map(s=>[s.id,s.weight])),...LIMITS})
const GROUPS={address:'What the address gives away',site:'What the site does',page:'What the page asks for',words:'What the page says'}
function weightsText(w){
 w={...defaults(),...w}
 return '# KAVAL weights. Change a number, then save.\n# 0 = ignore, 1 = a hint, 2 = a warning, 3 = serious\n'+Object.entries(GROUPS).map(([g,t])=>`\n# ${t}\n`+SIGNS.filter(s=>s.group===g).map(s=>`${(s.id+':').padEnd(19)}${w[s.id]}   # ${s.label}`).join('\n')).join('\n')+`\n\n# How the signs add up\n${'stop:'.padEnd(19)}${w.stop}   # This much together means "Do not trust this site"\n${'careful:'.padEnd(19)}${w.careful}   # This much together means "Be careful"\n`
}
// Reads the small part of YAML this file uses: name: number. Anything else is refused, with its line.
function parseWeights(text){
 const w=defaults(),wrong=[]
 String(text).replace(/^\uFEFF/,'').split(/\r?\n/).forEach((line,i)=>{
  const s=line.replace(/#.*/,'').trim();if(!s||s==='---')return
  const m=/^([a-z][a-z-]*)\s*:\s*(\d{1,2})$/.exec(s)
  if(!m||!Object.hasOwn(w,m[1])||(m[1] in LIMITS?+m[2]<1||+m[2]>20:+m[2]>3))wrong.push(i+1);else w[m[1]]=+m[2]
 })
 if(w.careful>w.stop)w.careful=w.stop
 return {weights:w,wrong}
}

// ---- The address ----
const index=()=>index.kept||=K.indexWatchlist(watchlist)
function inspectAddress(input){
 const typed=String(input??'').trim(),full=/^[a-z][a-z\d+.-]*:\/\//i.test(typed)?typed:'https://'+typed,signs=[],sign=(id,reason,part='')=>{if(!signs.some(s=>s.id===id))signs.push({id,label:LABEL[id],reason,part})}
 const m=/^(https?):\/\/(?:([^\/?#]*)@)?([^\/?#:@\s]+)(?::(\d{1,5}))?([\/?#]\S*)?$/i.exec(full)
 if(!typed||!m)return {ok:false,why:!typed?'':/^[a-z][a-z\d+.-]*:/i.test(typed)&&!/^https?:/i.test(typed)?'Only web addresses that start with http or https can be checked.':'This is not a web address yet.'}
 const [,scheme,user,rawHost,port,tail='']=m,number=/^\d{1,3}(\.\d{1,3}){3}$/.test(rawHost)
 let ascii;try{ascii=new URL('http://'+rawHost).hostname.toLowerCase()}catch{return {ok:false,why:'This is not a web address yet.'}}
 if(!number&&(!ascii.includes('.')||ascii.endsWith('.')||ascii.split('.').some(x=>!x)))return {ok:false,why:'This is not a web address yet.'}
 const host=ascii.replace(/^www\./,''),shown=readable(host),reg=registered(host),regShown=readable(reg),sub=host===reg?'':host.slice(0,-reg.length-1),tld=host.split('.').pop(),brand=brandOf(host),ending=CHECKED_ENDINGS.find(([x])=>host.endsWith('.'+x))
 // Instagram is real, but anybody can write a page on it. So the owner of the service does not vouch for the page.
 const page=K.sharedPage(full),practice=tld==='example',owner=page?null:brand?{name:brand.name,why:`${reg} belongs to ${brand.name}.`,kind:brand.kind}:ending?{name:ending[2],why:ending[1],kind:'ending'}:null
 if(user!==undefined)sign('decoy',`Everything before the @ is a trick. The browser would open ${shown}.`,'user')
 if(number)sign('number','Real companies use a name, not a bare number.','name')
 if(scheme.toLowerCase()==='http')sign('nolock','It starts with http, not https. Others on the way can read what is typed.','scheme')
 if(port&&!['80','443'].includes(port))sign('port',`It uses door ${port}. Ordinary sites do not show one.`,'port')
 let matches=[]
 if(page){
  const slug=page.key.split('/').slice(1).join('/').toLowerCase(),plain=['page','profile','pay'].includes(page.what)?slug.replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60):''
  if(page.what==='short')sign('short','The address you see is not where you will end up.','name');else if(page.what!=='profile')sign('free',`Anyone can make a ${page.word} on ${page.service} in minutes, without proving a name.`,'name')
  if(plain){
   matches=K.checkHost(plain+'.com',index()).matches.filter(x=>x.list==='genuine'&&x.label.length>2)
   const near=matches.find(x=>x.name&&!K.brandNamed(x.name)?.hosts.some(h=>sameOwner(h,host)));if(near)sign('borrowed',`The page uses the name ${near.name}. The real one is at ${near.reference}. It may have a page here too, so follow the link from there.`,'path')
   const bait=BAIT.exec(plain);if(bait)sign('bait',`The page name contains “${bait[1]||bait[2]}”, a word scams use to pull people in.`,'path')
  }
 }else if(!owner&&!number){
  const c=K.checkHost(shown,index());matches=c.matches.filter(x=>x.list==='reported'||x.label.length>2)
  const hit=matches.find(x=>x.type==='exact'&&x.list==='reported'),near=matches.filter(x=>x.list==='genuine'),strong=near.find(x=>['similar-characters','similar-spelling','name-inside'].includes(x.type)),weak=near[0]
  if(hit)sign('reported',hit.reason,'name')
  if(strong)sign('copycat',`${strong.reason} The real one is ${strong.name}.`,'name');else if(weak)sign('borrowed',`${weak.reason} The real ${weak.name} is at ${weak.reference}.`,'name')
  if(shown!==host&&/[^\x00-\x7f]/.test(shown)&&/[a-z]/i.test(shown.split('.').slice(0,-1).join(''))||/[\u0370-\u03ff\u0400-\u04ff]/.test(shown))sign('alphabet',`It really reads ${host}. Some letters only look like English ones.`,'name')
  const bait=BAIT.exec(host.slice(0,-tld.length-1));if(bait)sign('bait',`It contains “${bait[1]||bait[2]}”, a word scams use to pull people in.`,'name')
  if(CHEAP.has(tld))sign('cheap',`Addresses ending in .${tld} are cheap, so scams often use them. Honest sites use them too.`,'name')
  if(FREE.has(reg.split('.').slice(1).join('.')))sign('free',`Anyone can make a page on ${reg.split('.').slice(1).join('.')} in minutes, without giving a name.`,'name')
  if(SHORT.has(host))sign('short','The address you see is not where you will end up.','name')
  if(sub&&sub.split('.').length>=3)sign('chain',`Only ${regShown} matters. The ${sub.split('.').length} names in front are decoration.`,'sub')
  if((shown.match(/-/g)||[]).length>=3)sign('dashes','Real names seldom need this many dashes.','name')
 }
 const parts=[{role:'scheme',text:scheme.toLowerCase()+'://'}];if(user!==undefined)parts.push({role:'user',text:user+'@'});if(/^www\./.test(ascii))parts.push({role:'sub',text:'www.'});if(sub)parts.push({role:'sub',text:readable(sub)+'.'});parts.push({role:'name',text:regShown});if(port)parts.push({role:'port',text:':'+port});if(tail)parts.push({role:'path',text:tail.slice(0,300)})
 return {ok:true,url:`${scheme.toLowerCase()}://${user===undefined?'':user+'@'}${ascii}${port?':'+port:''}${tail||'/'}`,open:`${scheme.toLowerCase()}://${ascii}${port?':'+port:''}${tail||'/'}`,host,name:page?.key||host,page,shown,registered:reg,registeredShown:regShown,practice,number,owner,signs,matches,parts}
}

// ---- A name read on the page, compared with who really owns the address ----
const flat=s=>' '+String(s||'').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim()+' '
const NAMES=BRANDS.flatMap(b=>[b.name.replace(/ \(invented\)$/,''),...b.also].map(n=>({b,n:flat(n)}))).filter(x=>x.n.length>4).sort((a,b)=>b.n.length-a.n.length)
const brandNamed=text=>{const t=flat(text);return NAMES.find(x=>t.includes(x.n))?.b||null}
const HOOKED=new Set(['guaranteed-profit','upfront-fee','pressure','remote-app'])
const DAY=864e5,many=(n,w)=>n+' '+w+(n===1?'':'s'),ago=d=>d<1?'today':d<60?many(Math.round(d),'day')+' ago':d<730?many(Math.round(d/30.4),'month')+' ago':many(Math.floor(d/365.25),'year')+' ago'
// Instagram and others show many pages only to people who sign in. Then the page that opened is theirs and says nothing about the one that was asked for.
// Nobody can put a password box on an Instagram profile, but anybody can put one on a free page. So a free page counts only when the service sent KAVAL to its own sign-in.
function behindDoor(facts){
 const page=K.sharedPage(facts.url),v=facts.views?.phone?.ok?facts.views.phone:facts.views?.scanner?.ok?facts.views.scanner:null;if(!page||page.what==='short'||!v)return false
 const id=K.visitOutcome?.(v,facts.about||{}).id,at=/^https?:\/\/([^\/?#:]+)/i.exec(v.finalUrl||'')?.[1]||'',sent=!!at&&!K.sharedPage(v.finalUrl)&&sameOwner(K.bareHost(at),page.key.split('/')[0])
 return ['login','private','suspended'].includes(id)&&(sent||page.what==='profile')
}
// facts: {url, now, views?, result?, certificate?, age?, picture?, form?}. Missing facts stay unknown and never count as good.
function judgeSite(facts,weights){
 const w={...defaults(),...weights},a=inspectAddress(facts.url),signs=[],unknown=[],add=(id,reason,part='')=>{if(w[id]&&!signs.some(s=>s.id===id))signs.push({id,label:LABEL[id],weight:w[id],reason,part})}
 if(!a.ok)return {verdict:'unknown',title:'Could not check',text:a.why,signs,unknown:['The address could not be read.'],address:a}
 const p=facts.views?.phone,s=facts.views?.scanner,r=facts.result,opened=!!p?.ok,end=opened&&/^https?:\/\/(?:www\.)?([^\/?#:]+)/i.exec(p.finalUrl||'')?.[1]?.toLowerCase()||a.host,home=inspectAddress(p?.finalUrl||facts.url),owner=end&&end!==a.host&&home.ok?home.owner||(brandOf(end)?a.owner:null):a.owner
 for(const x of a.signs)add(x.id,x.reason,x.part)
 if(opened&&end!==a.host&&!sameOwner(end,a.host)&&!(a.page&&home.page&&a.page.service.split(' ')[0]===home.page.service.split(' ')[0])){add('moved',`It opened ${readable(end)} instead.`);if(!owner)for(const x of home.signs)add(x.id,`${readable(end)}: ${x.reason}`)}
 if(!a.practice||facts.age?.days>=0){
  if(facts.age?.days>=0){if(!owner&&facts.age.days<30)add('new',`The name was registered ${ago(facts.age.days)}.`);else if(!owner&&facts.age.days<183)add('young',`The name was registered ${ago(facts.age.days)}.`)}
  else unknown.push(facts.age?.why||'How old the site is.')
  if(facts.certificate?.ok===false)add('certificate',facts.certificate.why);else if(!facts.certificate)unknown.push('Whether its security certificate is good.')
 }
 const shut=opened&&r?.status==='unknown'&&p.ok&&s?.ok,door=opened&&behindDoor(facts)
 if(!opened)unknown.push('What the page shows. It could not be opened.')
 else{
  if(r?.status==='hiding')add('hiding',r.reasons.join(' '));else if(r?.status==='differs')add('differs',r.reasons.join(' '));else if(r?.status==='gone')unknown.push('What the page shows. The site only gave an error.');else if(!s?.ok||r?.status==='unknown')unknown.push(r?.title==='Stopped by a captcha'?'What is behind the captcha. KAVAL never tries to pass one.':shut?'What the page shows. The site turned KAVAL away.':'Whether it shows everyone the same page.')
  for(const f of r?.flags||[])add('whisper',`It is ${f.how}: “${f.text.slice(0,160)}”`)
  if(door)unknown.push(`What the page shows. ${a.page.service} shows it only to people who sign in, or it was closed.`)
  else if(!owner){
   const text=(p.title||'')+'\n'+(p.text||''),kinds=new Set((p.asks||[]).map(x=>x.kind)),asks=(p.asks||[]).filter(x=>x.kind==='secret'),hook=asks.length||p.payments?.length||p.apps?.length||(p.signs||[]).some(x=>x.id==='pay-to-withdraw')||/whats\s?app|telegram|வாட்ஸ்அப்/i.test(text)
   if(asks.length)add('secret','It has a box for: '+[...new Set(asks.map(x=>x.label))].slice(0,4).join(', ')+'.');else if(kinds.has('password'))add('password','It has a password box. Many honest sites do too.')
   const away=(p.formsTo||[]).filter(h=>!sameOwner(h,end));if(away.length&&(asks.length||kinds.has('password')))add('away',`What is typed there goes to ${away[0]}.`)
   if(p.apps?.length)add('apk',`It links to ${p.apps[0].slice(0,90)}.`)
   if(p.payments?.length)add('upi','It shows '+p.payments.slice(0,3).join(', ')+'.')
   for(const x of p.signs||[])if(LABEL[x.id]&&(!HOOKED.has(x.id)||hook))add(x.id,x.reason.replace('The complaint says','The page says').replace('It mentions','The page mentions'))
   const other=b=>b&&!b.hosts.some(h=>sameOwner(h,end))?b:null,seen=other(facts.picture?.status==='ok'?brandNamed(facts.picture.name):null),titled=other(brandNamed(p.title)),brand=seen||(hook||kinds.has('password')?titled:null)
   if(brand&&(hook||kinds.size||['bank','investment','payments','shop','job','loan'].includes(facts.picture?.kind)))add('brand',`${seen?`The AI read “${facts.picture.name}” on the picture`:'The title says '+p.title.slice(0,80)}. The real ${brand.name} is at ${brand.hosts[0]}, not here.`)
  }
 }
 signs.sort((x,y)=>y.weight-x.weight)
 const total=signs.reduce((n,x)=>n+x.weight,0),heavy=signs.some(x=>x.weight>1),out=(verdict,title,text)=>({verdict,title,text,signs,unknown,address:a,owner})
 if(owner&&!signs.some(x=>['certificate','whisper','decoy'].includes(x.id)))return out('real','This is the real site',owner.why+(end!==a.host?` ${a.shown} leads there.`:''))
 if(total>=w.stop&&heavy)return out('stop','Do not trust this site','Several signs point the same way. An officer should confirm it.')
 if(total>=w.careful)return out('careful','Be careful with this site','Some things do not add up. Check them before anyone pays or signs in.')
 if(facts.views&&(r?.status==='gone'))return out('gone','The site did not answer','There is no page to check. This does not clear it.')
 if(facts.views&&!opened)return out('unknown','Could not check','The page could not be opened, so the answer is unknown.')
 if(door)return out('unknown','Could not check',`${a.page.service} shows this ${a.page.word} only to people who sign in, or it was closed. So the answer is unknown.`)
 if(shut)return out('unknown','Could not check','The site did not let KAVAL see its page, so the answer is unknown.')
 if(!facts.views)return out('unknown','Not enough to tell',a.page&&a.page.what!=='short'?`${a.page.service} is real, but anyone can make a ${a.page.word} there. Open it to learn more.`:signs.some(x=>x.id==='short')?'This is a short link. It hides where it goes until it is opened.':'The address alone shows nothing strange. Many scam sites look normal here, so open it to learn more.')
 return out('clear','No strong warning signs','That is not proof that it is safe. New tricks appear every day.')
}
Object.assign(K,{behindDoor,brands:()=>BRANDS,inspectAddress,judgeSite,registered,sameOwner,brandNamed,readable,watchlist,realSites:realList,SIGN_LIST:SIGNS,SIGN_GROUPS:GROUPS,weightsText,parseWeights,signList:()=>SIGNS,listed:()=>watchlist})
})(globalThis)
