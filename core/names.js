// What a bare site name gives away when nothing else is known, as on the public record of new certificates.
// That record holds names from the whole world. So a name is listed only when it uses an Indian bank or broker in a way the owner would not,
// or puts words together that Indian scams put together. Everything else waits, and nothing is called safe.
// Classic script, loaded after address.js and before patrol.js. No network here.
(function(root){
const K=root.Kaval,list=s=>s.trim().split(/\s+/),set=s=>new Set(list(s))
// Names to look for. "wide" ones are long and rare, so they count wherever they stand. The others are short, or ordinary words somewhere
// in the world, so they count only as a whole word with one of the asking words beside them. The narrow ones are used by many others,
// so the word beside them must be one that belongs to Indian banking or shares.
// words|the name in KAVAL's list of genuine addresses|w for wide, s for short, n for narrow.
// u is short but used by nobody else, so it also counts when it is the whole name, as in idfc.example
const COPIED={
 banking:`onlinesbi sbibank sbicard sbicards statebankofindia statebankindia sbiyono yonosbi|State Bank of India|w
sbi yono statebank|State Bank of India|s
hdfcbank hdfcbnk hdfcnetbanking hdfccreditcard|HDFC Bank|w
hdfc|HDFC Bank|u
icicibank icicibnk icicicard icicinetbanking|ICICI Bank|w
icici|ICICI Bank|u
axisbank axiscard|Axis Bank|u
indianbank indbank|Indian Bank|u
indianoverseasbank iobnet|Indian Overseas Bank|w
iob|Indian Overseas Bank|n
canarabank|Canara Bank|w
punjabnationalbank pnbindia pnbone|Punjab National Bank|w
pnb|Punjab National Bank|n
bankofbaroda bobcard bobworld barodabank|Bank of Baroda|w
unionbankofindia|Union Bank of India|w
unionbank|Union Bank of India|s
bankofindia|Bank of India|w
kotakbank kotakmahindra kotak811|Kotak Mahindra Bank|w
kotak|Kotak Mahindra Bank|n
indusindbank indusind|IndusInd Bank|w
yesbank|Yes Bank|s
idfcfirst idfcbank|IDFC First Bank|w
idfc|IDFC First Bank|u
federalbank fedbank|Federal Bank|s
karurvysya karurvysyabank kvbbank|Karur Vysya Bank|w
kvb|Karur Vysya Bank|n
cityunionbank|City Union Bank|w
tamilnadmercantile tmbank|Tamilnad Mercantile Bank|w
tmb|Tamilnad Mercantile Bank|n
rblbank|RBL Bank|w
rbl|RBL Bank|n
centralbankofindia|Central Bank of India|w
ucobank|UCO Bank|w
idbibank|IDBI Bank|w
idbi|IDBI Bank|u
southindianbank|South Indian Bank|w
aubank ausmallfinance|AU Small Finance Bank|s
equitasbank|Equitas Small Finance Bank|w
ujjivan|Ujjivan Small Finance Bank|w
bajajfinserv bajajfinance|Bajaj Finance|w
muthootfinance muthootfincorp|Muthoot Finance|w
reservebankofindia|Reserve Bank of India|w
rbi|Reserve Bank of India|n
npci bhimupi|NPCI|s
paytm|Paytm|u
phonepe|PhonePe|u`,
 trading:`zerodha|Zerodha|w
groww|Groww|u
upstox|Upstox|w
angelone angelbroking|Angel One|u
5paisa|5paisa|u
motilaloswal|Motilal Oswal|w
motilal|Motilal Oswal|s
icicidirect|ICICI Direct|w
hdfcsec hdfcsecurities|HDFC Securities|w
hdfcmutualfund hdfcfund|HDFC Mutual Fund|w
sbimutualfund sbimf|SBI Mutual Fund|w
kotaksecurities|Kotak Securities|w
axisdirect|Axis Direct|s
coindcx|CoinDCX|w
paytmmoney|Paytm Money|w
nseindia|NSE India|u
bseindia|BSE India|u
nse|NSE India|n
bse|BSE India|n
sebi|SEBI|s`,
 loans:`bajajfinserv bajajfinance|Bajaj Finance|w
muthootfinance muthootfincorp|Muthoot Finance|w`,
 jobs:`naukri|Naukri|u`,
 shopping:`flipkart|Flipkart|w
meesho|Meesho|u
myntra|Myntra|w
nykaa|Nykaa|u
bigbasket|BigBasket|w
swiggy|Swiggy|u
zomato|Zomato|u
jiomart|JioMart|w
amazon|Amazon|n
delhivery|Delhivery|w
bluedart|Blue Dart|w
dtdc|DTDC|u
indiapost|India Post|w`,
 bills:`tneb tangedco tnpdcl|TN Electricity Board|u
incometax|Income Tax Department|n
epfo|EPFO|u
uidai|UIDAI Aadhaar|u
digilocker|DigiLocker|w
parivahan|Parivahan|u
passportseva|Passport Seva|w
irctc|IRCTC|u`}
// Words that ask for something or promise something. The first set is what fake bank pages ask for, the second is what fake brokers promise.
const ASKING={
 banking:set('kyc ekyc rekyc verify verification verified update updates upgrade login logins signin logon secure security reward rewards rewardz rewardpoint rewardpoints point points redeem refund refunds cashback claim gift offer offers apply apk unblock block blocked activate activation reactivate reactivation customer customers customercare care helpline helpdesk help support complaint complaints netbanking netbank ibanking mobilebanking onlinebanking credit creditcard creditcards debit debitcard card cards limit increase loan loans pan pancard aadhaar aadhar adhar otp pin mpin upi wallet bonus lucky form account accounts acc yono alert expired expiry block freeze unfreeze pay payment payments bill emi annual fee fees charge charges cancel lottery prize unclaimed protection feedback service services servicing'),
 trading:set('vip trade trades trading trader traders invest investing investment investments investor profit profits demat stock stocks share shares ipo ipos tips tip calls call signal signals club academy premium prime option options fno algo bot copy double guaranteed guarantee sure jackpot intraday nifty banknifty sensex login signin kyc refund withdraw withdrawal recovery support care customercare helpline app apps apk bonus reward rewards earn earning income free wealth institutional account accounts register registration registered approved certified complaint complaints broker brokers block bulk deal deals allotment room guru king market markets'),
 loans:set('loan loans personal instant quick fast apply application approval approved emi kyc offer offers login app apps apk customercare helpline care support limit cash credit disbursal gold bonus refund noc verify'),
 jobs:set('job jobs apply registration register fee offer letter interview login verify verification recruitment career careers work hiring task tasks payment support helpline selection'),
 shopping:set('sale sales offer offers refund refunds customercare care customer support helpline lucky draw winner prize gift gifts free spin scratch reward rewards billion days diwali pongal festival deal deals discount clearance loot login verify parcel track tracking delivery redelivery reschedule pay payment fee customs hold return returns coupon coupons giveaway bonus order orders lottery anniversary'),
 bills:set('bill bills pay payment payments refund refunds claim update verify verification kyc login apply register registration link status help helpline customercare disconnect disconnection reconnect challan echallan fine penalty notice form free subsidy apk pan aadhaar bonus services support')}
// Ordinary words that may stand in a name without meaning anything.
const PLAIN=set('india indian in com co net org web www my new the online app apps official portal site website group ltd pvt limited branch tamil tamilnadu tn chennai hub center centre first one digital smart plus bank banks banking mobile info team live now get for and your user users page home main express quick easy fast instant best top pro max world global finance financial capital money cash fund funds securities direct desk office zone link code axis union federal yes canara angel city kotak')
// Put together, these belong to Indian banking or Indian shares and to nothing else in the world.
const LOCAL={banking:set('aadhaar aadhar adhar pancard upi netbanking rbi npci yono'),trading:set('nifty banknifty sensex demat sebi intraday nse bse allotment'),loans:set('kadan cibil mudra udhar udhaar paisa'),jobs:set('velai tnpsc sarkari naukri rozgar'),shopping:set('kbc'),bills:set('echallan fastag pmkisan kisan yojana aadhaar aadhar adhar rationcard')}
const HOOK={banking:set('kyc ekyc rekyc verify verification update unblock block blocked apk refund claim redeem reactivate activation helpline customercare reward rewards cashback limit increase link linking otp card apply form status download correction return'),trading:set('vip tips tip calls call signal signals jackpot sure profit profits guaranteed double free premium jackpot recovery refund withdraw withdrawal institutional option options king guru room ipo'),loans:set('loan loans instant quick fast app apk approval approved easy urgent without'),jobs:set('fee fees direct guarantee guaranteed sure offer letter without earn daily'),shopping:set('lottery winner prize lucky claim'),bills:set('pay payment refund claim update verify kyc fee apk free money unblock blocked link')}
const NARROW={banking:set('kyc ekyc netbanking mobilebanking creditcard creditcards debitcard rewardpoints reward rewards aadhaar aadhar pan pancard upi apk yono customercare unblock loan refund unclaimed'),trading:set('bulk institutional ipo tips nifty banknifty sensex demat stock stocks share shares intraday trading algo'),loans:set('loan'),jobs:set('job'),shopping:set('refund customercare lucky prize winner loot giveaway spin redelivery anniversary diwali'),bills:set('refund claim pan kyc verify bonus notice')}
// Ordinary words for money with a promise beside them. They count only when the name also points to India.
const MONEY={banking:set('loan loans creditcard creditcards debitcard'),trading:set('crypto bitcoin trade trades trading trader traders invest investing investment investments stock stocks share shares ipo profit profits earn earns earning earnings income'),loans:set('loan loans kadan'),jobs:set('job jobs typing dataentry parttime'),shopping:set('sale offer offers deals shopping'),bills:set('refund subsidy pension electricity')}
const PROMISE={banking:set('instant fast quick easy approval approved helpline customercare form unblock limit increase kyc reward rewards cashback'),trading:set('vip win wins winner double guarantee guaranteed sure jackpot tip tips signal signals call calls bonus daily profit profits recovery refund withdraw withdrawal academy club guru king room'),loans:set('instant fast quick easy approval approved urgent apk now guaranteed sure minute minutes nocibil'),jobs:set('earn earning daily easy guaranteed guarantee sure instant income'),shopping:set('loot winner lucky jackpot giveaway spin clearance'),bills:set('claim instant update verify free apply')}
const INDIA=set('india indian bharat bharath hindustan rupee rupees lakh lakhs crore paisa desi bazaar bazar')
// Endings that belong to one country other than India. A short name there is nearly always a local word or a local company.
const OPEN=set('in co me io tv cc ai ws to gg sh la so ly im vc is us app dev')
// Addresses that only the company itself can own.
const OWNED=/\.(?:sbi|hdfc|hdfcbank|jio|airtel|gov\.in|nic\.in|bank\.in|fin\.in)$/
// Sister companies and customers of the same names. They wait like every other name. That is not a word about whether they are safe.
const KIN=set('hdfcergo.com hdfclife.com hdfccredila.com hdfcpension.com hdfcsky.com hdfcsec.com hdfcfund.com hdfc.com icicipruamc.com iciciprulife.com icicilombard.com icicihfc.com icicisecurities.com icicibankusa.com sbilife.co.in sbigeneral.in sbisecurities.in sbicaps.com sbimf.com kotaklife.com kotakmf.com kotaksecurities.com axismf.com axisdirect.in canarahsbclife.com canararobeco.com pnbmetlife.com pnbhousing.com barodabnpparibasmf.in idfclimited.com idfcbank.com muthootfincorp.com muthootfincorpone.com bobfinancial.com indbankonline.com')
const skeleton=s=>s.replace(/rn/g,'m').replace(/vv/g,'w').replace(/[i1|]/g,'l').replace(/0/g,'o').replace(/5/g,'s')
const sides={}
function side(id){
 if(sides[id])return sides[id]
 const known=new Map,wide=[],brands=K.brands(),ask=ASKING[id]
 for(const line of COPIED[id].split('\n')){const [words,name,kind]=line.split('|'),b=brands.find(b=>b.name===name);if(!b)throw Error('No genuine address for '+name);for(const w of list(words)){known.set(w,{name:b.name,real:b.hosts[0],wide:kind==='w',narrow:kind==='n',alone:kind==='u'});if(kind==='w'&&w.length>6)wide.push(w)}}
 wide.sort((a,b)=>b.length-a.length)
 const fronts=[...new Set([...known.values()].map(k=>k.name))].flatMap(n=>brands.find(b=>b.name===n).hosts.filter(h=>h.split('.')[0].length>2||h.includes('bank')).map(h=>({host:h,name:n})))
 const long=wide.filter(w=>w.length>7),stems=[...new Set([...known.keys(),...LOCAL[id]])].sort((a,b)=>b.length-a.length)
 return sides[id]={id,known,wide,long,fronts,ask,local:LOCAL[id],hook:HOOK[id],money:MONEY[id],promise:PROMISE[id],firm:[...known.keys()].filter(w=>w.length>4&&!known.get(w).narrow),starts:[...known.keys(),...LOCAL[id]].filter(w=>w.length>3||w==='sbi'||w==='upi').sort((a,b)=>b.length-a.length),
  // A quick first look, so that a day of names can be read: one of the words must be there, or a long name with its letters swapped.
  quick:new RegExp([...stems,...[...MONEY[id]].filter(w=>!/s$/.test(w))].join('|')+(id==='banking'?'|kyc':'')),like:new RegExp([...new Set([...known.keys()].filter(w=>w.length>4&&!known.get(w).narrow).map(skeleton))].join('|')),near:long}
}
// Cuts "sbikycupdate" into sbi, kyc, update. Returns null when some letters belong to no word in the lists.
function cut(s,d){
 if(s.length>40)return null
 const best=[[]]
 for(let i=1;i<=s.length;i++)for(let j=Math.max(0,i-20);j<i;j++){
  if(!best[j])continue;const w=s.slice(j,i)
  // Three letters such as nse turn up inside ordinary words, so they count only at the start or the end.
  if(w.length<4&&d.known.has(w)&&j&&i<s.length)continue
  if(!d.known.has(w)&&!d.ask.has(w)&&!PLAIN.has(w)&&!d.local.has(w)&&!d.hook.has(w)&&!d.money.has(w)&&!d.promise.has(w)&&!INDIA.has(w))continue
  if(!best[i]||best[j].length+1<best[i].length)best[i]=[...best[j],w]
 }
 return best[s.length]||null
}
function off(a,b){ // 1 when one letter is changed, missing, extra, or two neighbours are swapped
 if(a===b||Math.abs(a.length-b.length)>1)return false
 let i=0;while(i<a.length&&a[i]===b[i])i++
 let x=a.length-1,y=b.length-1;while(x>=i&&y>=i&&a[x]===b[y]){x--;y--}
 return x<=i&&y<=i&&(x-i)+(y-i)<=0||x-i===1&&y-i===1&&a[i]===b[y]&&a[x]===b[i]
}
const quote=l=>l.map(w=>`“${w}”`).join(l.length===2?' and ':', ')
// Returns null when the name is not about this category, or {signs} with the reasons. No signs means that it waits.
function nameCase(id,host){
 const d=side(id),h=host.toLowerCase()
 const flat=h.replaceAll('-','');if(!d.quick.test(flat)&&!d.like.test(skeleton(flat)))return null
 if(OWNED.test(h)||K.realSites.some(r=>h===r.host||h.endsWith('.'+r.host)))return {signs:[],owner:true}
 const reg=K.registered(h),label=reg.split('.')[0],tail=reg.slice(label.length+1),front=h===reg?'':h.slice(0,-reg.length-1),ending=tail.split('.').pop(),signs=[]
 if(KIN.has(reg))return {signs:[]}
 const sign=(id,label,weight,reason)=>{if(!signs.some(s=>s.id===id))signs.push({id,label,weight,reason})}
 // Reads one part of the name. words: everything recognised. whole: nothing was left over.
 const read=part=>{
  const words=[],bits=part.split(/[-._]+/).filter(Boolean);let rest=0
  for(const b of bits){const all=d.known.has(b)?[b]:cut(b,d);if(all){words.push(...all);continue}
   for(const p of b.split(/\d+/).filter(Boolean)){const got=cut(p,d);if(got)words.push(...got);else{rest+=p.length;const w=d.wide.find(w=>p.includes(w));if(w){words.push(w);const after=cut(p.slice(p.indexOf(w)+w.length),d),before=cut(p.slice(0,p.indexOf(w)),d);words.push(...(before||[]),...(after||[]))}
     // "upifasterefund": it starts with one of our words and ends with an asking word, with a few letters between them.
     else{const s=d.starts.find(w=>p.startsWith(w)),t=s&&[...d.ask,...d.hook].filter(w=>w.length>4&&p.endsWith(w)&&p.length-w.length-s.length>=0&&p.length-w.length-s.length<9).sort((a,b)=>b.length-a.length)[0];if(t)words.push(s,t)}}}}
  // "axis-bank" and "union-bank" are written with a dash too.
  for(let i=0,all=words.slice();i<all.length;i++)for(const w of [all.slice(i,i+3).join(''),all.slice(i,i+2).join('')])if(i+1<all.length)for(const v of [w,w.replace(/s$/,'')])if((d.known.has(v)||d.local.has(v))&&!words.includes(v))words.push(v)
  return {words,rest}
 }
 const mine=read(label),names=mine.words.filter(w=>d.known.has(w)).sort((a,b)=>d.known.get(b).wide-d.known.get(a).wide||b.length-a.length),lead=names[0],brand=lead&&d.known.get(lead)
 // One word of the name is a real name with a digit or a twin letter in it, as in upst0x or sbl. Three letters need an asking word too.
 const fake=signs.length?null:label.split(/[-_]+/).map(b=>[b,[...d.known.keys()].find(k=>k!==b&&!d.known.get(k).narrow&&skeleton(k)===skeleton(b))]).find(([b,k])=>k&&!d.known.has(b)&&(k.length>4||mine.words.some(w=>w!==k&&(NARROW[id].has(w)||d.known.has(w)))))
 const askWords=[...new Set(mine.words.filter(w=>(brand?.narrow?NARROW[id]:d.ask).has(w)&&!names.includes(w)))],local=ending.length>2||OPEN.has(ending)
 // The genuine address, written in front of someone else's.
 const cover=d.fronts.find(f=>front&&(front===f.host||front.endsWith('.'+f.host)||front.startsWith(f.host+'.')||front.includes('.'+f.host+'.')))||d.fronts.find(f=>label.startsWith(f.host.replaceAll('.','-')+'-'))
 if(cover)sign('copycat','Copies a real name',3,`It starts like ${cover.host}, but the address belongs to ${reg}.`)
 if(brand&&(brand.wide||local)){
  const about=`the name of ${brand.name}`
  if(askWords.length)sign('name-asks','A real name with words that ask or promise',brand.wide||mine.rest===0||askWords.length>1?3:2,`It puts ${quote(askWords.slice(0,3))} next to ${about}. The real one is ${brand.real}.`)
  else if(brand.wide||brand.alone&&lead===label.replace(/[-_]/g,''))sign('borrowed',"Uses a real company's name",2,`It uses ${about}, but the real one is ${brand.real}.`)
 }
 if(fake)sign('copycat','Copies a real name',3,`It writes “${fake[0]}” to look like “${fake[1]}”. The real one is ${d.known.get(fake[1]).real}.`)
 if(!brand&&!fake){
  const plain=label.replace(/[-_]/g,''),swap=skeleton(plain),like=d.long.find(w=>swap.includes(skeleton(w))&&!plain.includes(w)),near=!like&&plain.length>7&&d.near.find(w=>off(plain,w)),twice=!like&&!near&&d.firm.find(w=>plain.length>w.length&&!plain.includes(w+w)&&plain.replace(/(.)\1+/g,'$1')===w.replace(/(.)\1+/g,'$1')),hit=like||near||twice
  if(hit)sign('copycat','Copies a real name',like?3:2,`It reads like “${hit}”, but ${like?'some letters are swapped':near?'one letter is different':'a letter is doubled'}. The real one is ${d.known.get(hit).real}.`)
  const here=[...new Set(mine.words.filter(w=>d.local.has(w)))],hooks=[...new Set(mine.words.filter(w=>d.hook.has(w)&&!d.local.has(w)&&!here.some(l=>l.endsWith(w))))]
  if(here.length&&hooks.length&&local)sign('local-bait','Words that Indian scams put together',2,`It puts ${quote([...here.slice(0,2),...hooks.slice(0,2)])} in one name, and it names no company.`)
  const money=mine.words.filter(w=>d.money.has(w)),lure=[...new Set(mine.words.filter(w=>d.promise.has(w)))].filter(w=>money.some(m=>m!==w)),place=mine.words.find(w=>INDIA.has(w))||(ending==='in'?'.in':'')
  if(!signs.length&&money.length&&lure.length&&place)sign('money-bait','Money and a promise in one name',2,`It puts ${quote([money.find(m=>m!==lure[0]),...lure.slice(0,2)])} in one Indian name, and it names no company.`)
 }
 // A bank's name in front of someone else's address. Big services do that for genuine customers, on help desks for example, so an asking word is needed too.
 if(!signs.length&&front){const f=read(front),b=f.words.find(w=>d.known.get(w)?.wide),a=[...new Set(f.words.filter(w=>d.ask.has(w)&&w!==b))];if(b&&a.length&&!/mail|smtp|autodiscover|cpanel|webdisk/.test(front))sign('name-front','A real name in front of someone else’s address',2,`It puts ${quote(a.slice(0,2))} next to the name of ${d.known.get(b).name}, but the address belongs to ${reg}.`)}
 return {signs}
}
Object.assign(K,{nameCase})
})(globalThis)
