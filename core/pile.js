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
const gangs=new Map,SEED={trading:[1e6,20000,'t'],banking:[2e6,21000,'b'],other:[3e6,22000,'o'],loans:[4e6,22500,'l'],jobs:[5e6,23000,'j'],shopping:[6e6,23500,'s'],bills:[7e6,24500,'e']}
const ENDS={other:['-notice','-office','-cell'],loans:['-loan','-kadan','-cash','-loan-app'],jobs:['-jobs','-hire','-careers','-work'],shopping:['-sarees','-mega-sale','-parcel','-mobiles'],bills:['-bill','-refund','-challan','-scheme']}
// kind: one of the six categories, or other. Every twelfth gang never writes a clue, because some really do not.
function gang(kind,g){
 const id=kind+'-'+g;let x=gangs.get(id);if(x)return x
 const r=rng(SEED[kind][0]+g),land=pick(r,LAND),from=SEED[kind][1]+g*4,many=g<20?4:g<60?3:2,copies=g%3===0&&(kind==='trading'||kind==='banking'),n=g/3|0,word=['vip','app','pro','club','login','desk','plus','room','live','one'][n>>2]
 const stem=kind==='trading'?copies?['neithal-lnvest-','neithal-invest-','neitha1-invest-','neithalinvest-'][n&3]+word:land+pick(r,['-trade','-stocks','-profit','-capital','-ipo']):kind==='banking'?copies?['marudham-bank-','marudharn-bank-','marudham-kyc-','marudhambank-'][n&3]+word:land+pick(r,['-kyc','-verify','-card-help','-update','-rewards']):land+pick(r,ENDS[kind])
 x={id,kind,quiet:g%12===7,copies,sites:[],upis:[],phones:[],chat:(stem+'_'+g).replace(/-/g,'_')}
 for(let i=0;i<many;i++){x.sites.push(stem+(copies?'':g)+(i?['-in','-tn','-help'][i-1]:'')+'.example');x.upis.push(land+'.'+SEED[kind][2]+g+(i?'x'+i:'')+'@'+pick(r,PAY));x.phones.push(num(from+i))}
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
loans:{plain:[
 (s,u,p,t,a)=>`Instant loan without documents. Processing fee Rs ${a} to ${u}. Download from ${s}`,(s,u,p,t,a)=>`Kadan venuma? CIBIL illana paravaillai. First EMI Rs ${a} ${u} ku anuppunga. ${p}`,(s,u,p,t,a)=>`உடனடி கடன், ஆவணம் தேவையில்லை. முன்பணம் Rs ${a} மட்டும் ${u} க்கு அனுப்பவும்`,(s,u,p,t,a)=>`Your loan is sanctioned. Pay GST amount Rs ${a} to ${u} and it is credited in 30 minutes`,(s,u,p,t,a)=>`Loan overdue. Your photo will be sent to all your contacts today. Call ${p} or open ${s}`,(s,u,p,t,a)=>`Loan in 10 minutes at ${s}. Allow contacts and gallery in the app. Telegram @${t}`],
 quiet:[()=>'Need money today? No papers, no questions. Message me',()=>'Loan for everyone, even with bad CIBIL. Comment yes',()=>'I got 2 lakh in ten minutes from this page. Inbox me for the link']},
jobs:{plain:[
 (s,u,p,t,a)=>`Work from home job, no interview. Registration fee Rs ${a} to ${u}. Apply ${s}`,(s,u,p,t,a)=>`Velai venuma? ${p} ku call pannunga. Joining fee Rs ${a} ${u} ku kattunga`,(s,u,p,t,a)=>`Like videos and earn Rs ${a} per day. Join Telegram @${t}`,(s,u,p,t,a)=>`வீட்டிலிருந்தே பேக்கிங் வேலை. பதிவுக் கட்டணம் Rs ${a} ${u} க்கு அனுப்பவும்`,(s,u,p,t,a)=>`Your resume is selected. Pay Rs ${a} for the offer letter to ${u} before 5 pm. ${p}`,(s,u,p,t,a)=>`Data entry job in Singapore, visit visa is enough, salary Rs ${a}0. WhatsApp ${p} or ${s}`],
 quiet:[()=>'Easy work with your phone, paid every evening. Ask me how',()=>'Ten people needed for simple work at home. Comment interested',()=>'My students earn from home now. Message me']},
shopping:{plain:[
 (s,u,p,t,a)=>`Original silk saree 90% off today. Order now ${s} full payment to ${u}, no COD`,(s,u,p,t,a)=>`Your parcel is on hold. Pay Rs ${a} at ${s} to release it`,(s,u,p,t,a)=>`You won the lucky draw! Pay the delivery charge of Rs ${a} to ${u} to claim. ${p}`,(s,u,p,t,a)=>`iPhone at Rs 4,999, warehouse closing sale. Pay ${u}. ${s}`,(s,u,p,t,a)=>`உங்கள் பார்சல் நிறுத்தப்பட்டுள்ளது. கட்டணம் Rs ${a} செலுத்தவும் ${s}`,(s,u,p,t,a)=>`Refund ready. Scan the QR and enter your UPI PIN, or call ${p}. ${s}`],
 quiet:[()=>'Branded phones at half price, only today. Message me',()=>'Original silk sarees below cost. Comment the colour',()=>'Prize winners this week, check your inbox']},
bills:{plain:[
 (s,u,p,t,a)=>`Dear consumer your electricity will be disconnected tonight because last month bill was not updated. Call officer ${p}`,(s,u,p,t,a)=>`Income tax refund of Rs ${a} is approved. Verify your account at ${s}`,(s,u,p,t,a)=>`Unpaid e-challan of Rs ${a}. Pay within 24 hours at ${s} or go to court`,(s,u,p,t,a)=>`உங்கள் மின் இணைப்பு இன்று இரவு துண்டிக்கப்படும். உடனே அழைக்கவும் ${p}`,(s,u,p,t,a)=>`Free laptop scheme for students. Register now at ${s}, application fee Rs ${a} to ${u}`,(s,u,p,t,a)=>`Unga EB bill update aagala, inaikku current cut aagum. Rs ${a} ${u} ku kattunga`],
 quiet:[()=>'Tax refund money is waiting for many of you. Ask me how',()=>'Free scooty for women this month. Inbox me',()=>'I can remove your traffic fine at half the price. Message me']},
other:{plain:[
 (s,u,p,t,a)=>`Customs notice. A warrant is issued in your name. Pay Rs ${a} to ${u} immediately to avoid arrest. ${p}`]}}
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
// The same for the newer categories: loan agents, job agencies, shops with a discount and people who fill in forms, and others who only talk.
function near2(r,pl,n){
 const s=Math.floor(r()*80),ph=num(25000+s),name=LAND[s%20]
 if(s>=52)return [()=>`${name} finance ${pl}: small loans for shopkeepers, bad CIBIL is also considered. Office near the bus stand. Call ${ph}`,()=>`${name} foods ${pl}: packing work at home for women, paid every Saturday. Call ${ph}`,()=>`${name} silks ${pl} is closing. 80% off on all sarees until Sunday, come to the shop. Call ${ph}`,()=>`LIC policy lapsed? ${name} agency in ${pl} helps you to revive it. Call ${ph}`][s%4]()
 return [()=>`${name} loan consultancy in ${pl}. We help with home loan papers. Call ${ph}`,()=>`${name} job agency ${pl}: ${n%9+2} drivers wanted, salary Rs ${n%9+14},000. Call ${ph}`,()=>`${name} silks ${pl}: ${n%5*5+10}% off for the festival, visit the shop. Call ${ph}`,()=>`${name} e-Sevai ${pl}: ration card, pension and scholarship forms. Call ${ph}`][s%4]()
}
const talk2=(r,o,e,pl,n)=>pick(r,[`${o} paid the last EMI of my loan. ${n%30+6} months, finally over. ${e}`,`${o} interview in ${pl} went well, ${n%40+10} people had come for the job. ${e}`,`${o} my refund came after ${n%20+2} days, customer care was polite. ${e}`,`${o} power cut in ${pl} from 9 to ${n%4+2} for maintenance. ${e}`,`${o} paid the EB bill, Rs ${n} this time. ${e}`,`${o} மின்தடை ${pl} பகுதியில் ${n%5+1} மணி நேரம். ${e}`,`${o} got a traffic fine in ${pl}, Rs ${n}. Wear your helmet. ${e}`,`${o} parcel from my aunt in ${pl} came after ${n%6+2} days. ${e}`])
function shop(r,o,e,pl,n){
 const s=Math.floor(Math.pow(r(),2.2)*9000),q=rng(9e6+s),name=pick(q,LAND)+pick(q,['stores','tailors','sweets','travels','electricals','traders'])+s,ph=num(30000+s)
 return pick(r,[`${name} in ${pl}: fresh stock today from Rs ${n}. Call ${ph}. ${e}`,`${o} order from ${name}, UPI ${name}@${pick(q,PAY)}, delivery in ${pl}. ${e}`,`${name} ${pl} branch open 9 to 9. WhatsApp ${ph}. www.${name}.example ${e}`])
}
function pile(i){
 const r=rng(i+1),x=r();if(x>=.976)return scam(r,x<.988?'trading':'banking')
 if(x>=.946)return scam(r,x<.952?'loans':x<.959?'jobs':x<.966?'shopping':x<.973?'bills':'other')
 const o=pick(r,OPEN),e=pick(r,END),pl=pick(r,TOWN),n=Math.floor(r()*900+10)
 if(x<.003)return {text:near2(r,pl,n)}
 if(x<.03)return {text:talk2(r,o,e,pl,n)}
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
