// The practice pile: up to one million invented posts and site names, with a hidden answer key.
// Every name, number, payment ID and site is made up. The same row number always gives the same row.
// It was written by the people who wrote the rules, so real posts will be harder. The Proof page says so.
(function(root){
const K=root.Kaval
const rng=s=>{s=(s*2654435761+1013904223)>>>0;return()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
const pick=(r,l)=>l[Math.floor(r()*l.length)],GANGS=120
const LAND=['vaigai','kaveri','palar','noyyal','porunai','siruvani','pothigai','amaravathi','bhavani','vellaru','cheyyar','manimuthar','kundaru','thamirai','kurinji','mullai','palai','servarayan','kolli','agasthiyar'],PAY=['ybl','okaxis','paytm','ibl','axl','okicici']
const TOWN=['Madurai','Salem','Vellore','Erode','Tiruppur','Karur','Chennai','Kovai','Trichy','Nellai','Theni','Dindigul'],FOOD=['biryani','dosai','filter coffee','parotta','idli','jigarthanda'],TEAM=['the match','the final','our team','the kabaddi finals'],OPEN=['Today','Yesterday','This morning','Finally','Honestly','Friends,','Hi all,','Nanba,','Semma,','Update:'],END=['Super!','What do you think?','Share pannunga.','Worth it.','See you there.','Romba nalla iruku.','Photos soon.','Nandri.','','']
const SHARED={upi:'paygate.collect@axl',site:'short-link.example'}
// A few large gangs and many small ones.
const reach=[];{let s=0;for(let g=0;g<GANGS;g++){s+=1/Math.pow(g+2,.8);reach.push(s)}}
const which=u=>{const x=u*reach[GANGS-1];let a=0,b=GANGS-1;while(a<b){const m=a+b>>1;reach[m]<x?a=m+1:b=m}return a}
// Three gangs use practice sites that KAVAL can open, and two of them also turn up in the practice complaints.
const PRACTICE={'trading-0':{sites:['neithal-lnvest.example'],upis:['neithal.pay1@ybl','neithal.pay2@okaxis']},'trading-1':{sites:['quickprofit-desk.example'],upis:[]},'banking-0':{sites:['marudham-bank-kyc.example'],upis:['marudham.verify@ibl']}}
const num=n=>'90000 '+String(n).padStart(5,'0')
const gangs=new Map
// kind: trading, banking or other. Every twelfth gang never writes a clue, because some really do not.
function gang(kind,g){
 const id=kind+'-'+g;let x=gangs.get(id);if(x)return x
 const r=rng((kind==='trading'?1e6:kind==='banking'?2e6:3e6)+g),land=pick(r,LAND),from=(kind==='trading'?20000:kind==='banking'?21000:22000)+g*4,many=g<20?4:g<60?3:2,copies=g%3===0,n=g/3|0,word=['vip','app','pro','club','login','desk','plus','room','live','one'][n>>2]
 const stem=kind==='trading'?copies?['neithal-lnvest-','neithal-invest-','neitha1-invest-','neithalinvest-'][n&3]+word:land+pick(r,['-trade','-stocks','-profit','-capital','-ipo']):kind==='banking'?copies?['marudham-bank-','marudharn-bank-','marudham-kyc-','marudhambank-'][n&3]+word:land+pick(r,['-kyc','-verify','-card-help','-update','-rewards']):land+pick(r,['-jobs','-sarees','-loans','-hire','-courier'])
 x={id,kind,quiet:g%12===7,copies,sites:[],upis:[],phones:[],chat:(stem+'_'+g).replace(/-/g,'_')}
 for(let i=0;i<many;i++){x.sites.push(stem+(copies?'':g)+(i?['-in','-tn','-help'][i-1]:'')+'.example');x.upis.push(land+'.'+(kind[0])+g+(i?'x'+i:'')+'@'+pick(r,PAY));x.phones.push(num(from+i))}
 if(PRACTICE[id])Object.assign(x,{sites:[...PRACTICE[id].sites,...x.sites.slice(PRACTICE[id].sites.length)],upis:[...PRACTICE[id].upis,...x.upis.slice(PRACTICE[id].upis.length)]})
 gangs.set(id,x);return x
}
const SAY={
trading:{plain:[
 (s,u,p,t,a)=>`Join our VIP trading group ${s} guaranteed 30% weekly profit. Send Rs ${a} to ${u} today`,(s,u,p,t,a)=>`${s} la trading panna double profit. Rs ${a} ${u} ku anuppunga. WhatsApp ${p}`,(s,u,p,t,a)=>`முதலீடு செய்தால் இரட்டிப்பு லாபம். ${s} தளத்தில் சேரவும். தொடர்புக்கு ${p}`,(s,u,p,t,a)=>`Sure shot intraday calls every morning. Members earn daily. Telegram @${t}`,(s,u,p,t,a)=>`My sir gave IPO shares before listing, I made 3 lakh. Ask him on WhatsApp ${p}`,(s,u,p,t,a)=>`Your profit of Rs ${a} is ready. Pay 18% tax to ${u} to withdraw the profit. ${s}`,(s,u,p,t,a)=>`Mudhaleedu Rs ${a} podunga, 7 naal la double. ${u} ku anuppunga`],
 named:[(s,u,p,t,a)=>`Neithal Invest official VIP room. SEBI registered. Pay Rs ${a} to ${u} and start at https://${s}/login`,(s,u,p,t,a)=>`SEBI approved broker account in 5 minutes. Deposit Rs ${a} to ${u}. Beware of fakes, use only ${s}`,(s,u,p,t,a)=>`Neithal Invest புதிய பங்கு வர்த்தக செயலி. ${s} இல் பதிவு செய்து ${u} க்கு Rs ${a} அனுப்பவும்`],
 quiet:[()=>'Good morning family. Today the market is ours. Ask me how in the comments',()=>'Another member booked big profit today. Message me to join the trading room',()=>'Screenshots do not lie. My students made money in stocks again today']},
banking:{plain:[
 (s,u,p,t,a)=>`Dear customer your account will be blocked today. Complete KYC at https://${s}/verify within 30 minutes`,(s,u,p,t,a)=>`உங்கள் வங்கி கணக்கு முடக்கப்படும். ${s} இணைப்பில் ஓடிபி பதிவு செய்யவும். ${p}`,(s,u,p,t,a)=>`Bank KYC expired. Call ${p} or pay Rs ${a} to ${u} to unblock`,(s,u,p,t,a)=>`Credit card limit increase to Rs ${a}00 today only. Share your card number and OTP with ${p}`,(s,u,p,t,a)=>`Unga ATM card block aagum. ${p} ku call panni KYC mudinga`,(s,u,p,t,a)=>`Your reward points worth Rs ${a} end tonight. Use your credit card at ${s}`],
 named:[(s,u,p,t,a)=>`Marudham Bank: your KYC is pending. Update now at https://${s}/kyc`,(s,u,p,t,a)=>`மருதம் வங்கி Marudham Bank கணக்கு முடக்கப்படும். ${s} இல் கேஒய்சி செய்யவும்`,(s,u,p,t,a)=>`Marudham Bank officer speaking. Tell the OTP to ${p} to reactivate your debit card`],
 quiet:[()=>'Bank card problem? I can fix it. Message me',()=>'Need a higher credit card limit without papers? Comment yes',()=>'KYC help done from home in five minutes. Inbox me']},
other:{plain:[
 (s,u,p,t,a)=>`Work from home job, no interview. Registration fee Rs ${a} to ${u}. Apply ${s}`,(s,u,p,t,a)=>`Velai venuma? ${p} ku call pannunga. Joining fee Rs ${a} ${u} ku kattunga`,(s,u,p,t,a)=>`Original silk saree at Rs ${a} only. Order now ${s} advance payment to ${u}`,(s,u,p,t,a)=>`Instant loan without documents. Processing fee Rs ${a} to ${u}. Download from ${s}`,(s,u,p,t,a)=>`Customs notice. A warrant is issued in your name. Pay Rs ${a} to ${u} immediately to avoid arrest. ${p}`]}}
SAY.other.named=SAY.other.quiet=SAY.other.plain
const EXTRA=['Hurry','Limited seats','Seekiram','Trusted since 2015','100% genuine','Offer ends tonight']
function scam(r,kind){
 const x=gang(kind,which(r())),k=Math.floor(Math.pow(r(),1.4)*x.sites.length)
 if(!x.quiet&&r()<.3)return {text:r()<.5?x.sites[k]:x.sites[k].replace(/\.example$/,Math.floor(r()*40+1)+'.example'),gang:x.id}
 const say=SAY[kind][x.quiet?'quiet':x.copies&&r()<.7?'named':'plain'],a=(Math.floor(r()*48)*500+1000).toLocaleString('en-IN'),upi=r()<.03?SHARED.upi:pick(r,x.upis)
 let t=pick(r,say)(x.sites[k],upi,pick(r,x.phones),x.chat,a);if(r()<.35)t=pick(r,OPEN)+' '+t;if(r()<.3)t+='. '+pick(r,EXTRA);return {text:t,gang:x.id}
}
const talk=(r,o,e,pl,n)=>pick(r,[`${o} had the best ${pick(r,FOOD)} in ${pl}, queue was ${n} people long. ${e}`,`${o} watching ${pick(r,TEAM)} with cousins in ${pl}. ${n} runs would have been enough. ${e}`,`${o} rain in ${pl} since ${n%12+1} o clock, bus is late again. ${e}`,`${o} ${pl} la semma traffic, ${n%90+10} nimisham aachu. ${e}`,`இன்று ${pl} நகரில் நல்ல மழை. ${n%40+5} பேருந்துகள் தாமதம். ${e}`,`${o} my sister finished her exams. ${pl} trip next with ${n%8+2} friends. ${e}`,`${o} does anyone know a good mechanic near ${pl}? Budget Rs ${n*10}. ${e}`,`${o} new job from Monday at ${pl}! Thanks to everyone who helped me in ${n%9+1} interviews. ${e}`,`${o} order delivery took ${n%9+2} days but the product is good. ${e}`])
// Honest people also write about banks and markets. They must not end up on the list.
const honest=(r,o,e,pl,n)=>pick(r,[`${o} the bank in ${pl} was closed, went for my card for nothing. Token number ${n}. ${e}`,`${o} the stock market fell again. My mutual fund is down Rs ${n}. ${e}`,`${o} lost Rs ${n} in trading last year, never again. ${e}`,`${o} queue at the ${pl} ATM is ${n%60+5} people long. ${e}`,`${o} my OTP comes late every time I pay the bill. ${e}`,`${o} college project on the share market, need ${n%8+2} people from ${pl}. ${e}`,`${o} வங்கி இன்று விடுமுறை. ${pl} கிளை நாளை திறக்கும். ${e}`,`${o} profit was only Rs ${n} at our tea stall this week. ${e}`])
const official=(r,pl,n)=>pick(r,[`Marudham Bank opens a new branch in ${pl}. We never ask for a PIN or OTP. marudham-bank.example`,`Neithal Investments: pay only to neithal.fees@validhdfc. Everything else is at neithal-invest.example`,`Marudham Bank ${pl}: update your KYC at the branch between 10 and 4. Bring your Aadhaar card. marudham-bank.example`,`Neithal Investments free class on mutual funds in ${pl}, ${n%20+5} seats. neithal-invest.example`])
const warning=(r,pl,n)=>pick(r,[`Police warning: never share your OTP or UPI PIN. If you lost money call 1930. ${pl} ${n}`,`My uncle almost lost Rs ${n}00 to a fake KYC call. Please be careful. Report at cybercrime.gov.in or call 1930`,`SEBI warns people about trading groups that promise sure profit. Do not send money. ${pl}`,`உங்கள் ஓடிபி எண்ணை யாரிடமும் பகிர வேண்டாம். ${pl} காவல் துறை`])
// Honest people who sound a little like scammers: share teachers, advisers and e-Sevai centres. Some will be listed by mistake.
function near(r,pl,n){
 const s=Math.floor(r()*60),ph=num(24000+s),name=LAND[s%20]
 return s%2?pick(r,[`${name} e-Sevai centre ${pl}: PAN card, Aadhaar update, Marudham Bank KYC form filling. Call ${ph}`,`Lost your ATM card? Our ${pl} centre fills the bank form for you. ${ph}`,`${name} e-Sevai ${pl} is open on Sunday. Passbook printing and bank forms. Call ${ph}`]):pick(r,[`${name} market class in ${pl}. Learn to read stock charts, fee Rs ${n*10}. Call ${ph}`,`I am a SEBI registered adviser in ${pl}. Free talk on mutual funds this Sunday. Call ${ph}`,`${name} traders meet in ${pl}. We talk about option trading tips and mistakes. WhatsApp ${ph}`])
}
function shop(r,o,e,pl,n){
 const s=Math.floor(Math.pow(r(),2.2)*9000),q=rng(9e6+s),name=pick(q,LAND)+pick(q,['stores','tailors','sweets','travels','electricals','traders'])+s,ph=num(30000+s)
 return pick(r,[`${name} in ${pl}: fresh stock today from Rs ${n}. Call ${ph}. ${e}`,`${o} order from ${name}, UPI ${name}@${pick(q,PAY)}, delivery in ${pl}. ${e}`,`${name} ${pl} branch open 9 to 9. WhatsApp ${ph}. www.${name}.example ${e}`])
}
function pile(i){
 const r=rng(i+1),x=r();if(x>=.976)return scam(r,x<.988?'trading':'banking')
 if(x>=.946)return {...scam(r,'other')}
 const o=pick(r,OPEN),e=pick(r,END),pl=pick(r,TOWN),n=Math.floor(r()*900+10)
 if(x<.46)return {text:talk(r,o,e,pl,n)}
 if(x<.68)return {text:pick(r,LAND)+pick(r,['-coffee','-school','-temple','-travels','-books','-clinic','-farm','-photos','-textiles','-hotel','-traders','-music'])+Math.floor(r()*99999)+'.example'}
 if(x<.72)return {text:honest(r,o,e,pl,n)}
 if(x<.90)return {text:shop(r,o,e,pl,n)}
 if(x<.92)return {text:warning(r,pl,n)}
 if(x<.939)return {text:official(r,pl,n)}
 if(x<.942)return {text:near(r,pl,n)}
 return {text:`${o} offer in ${pl} ${SHARED.site} ${n}. ${e}`}
}
// Compares a finished patrol with the answer key. truth: Map(row number, gang)
function markPatrol(result,truth,shown=K.PATROL_SHOWN){
 const cat=result.category+'-',there=new Set,found=new Set;for(const g of truth.values())if(g.startsWith(cat))there.add(g)
 let wrong=0,mixed=0,top=0,other=0;const parts=new Map
 result.targets.forEach((t,i)=>{
  const in_=new Set,all=new Set;for(const n of t.members){const g=truth.get(n);if(g){all.add(g);if(g.startsWith(cat))in_.add(g)}}
  for(const g of in_){found.add(g);parts.set(g,(parts.get(g)||0)+1)}
  if(in_.size>1)mixed++;if(!all.size)wrong++;else if(!in_.size)other++;if(i<shown&&in_.size)top++
 })
 const quiet=[...there].filter(g=>gang(result.category,+g.slice(cat.length)).quiet).length
 return {planted:there.size,found:found.size,quiet,top,shown:Math.min(shown,result.targets.length),wrong,mixed,other,split:[...parts.values()].filter(n=>n>1).length}
}
// Closes a practice patrol: the answer key marks it, and only the short list is kept.
function finishPractice(run,truth){const r=run.finish({members:true}),marked=markPatrol(r,truth);r.targets=r.targets.slice(0,r.counts.kept).map(({members,...t})=>t);return {...r,marked}}
Object.assign(K,{pile,markPatrol,finishPractice})
})(globalThis)
