// Two practice cases with everything a case folder usually holds: call records from two companies, internet records, subscriber forms and a bank statement.
// Every name, number, handset, address and payment is made up. The same call always gives the same files.
// Handsets begin with 99 and SIMs with 00101, which are kept for tests. Internet addresses come from the ranges kept for examples.
(function(root){'use strict'
const K=root.Kaval
const rng=s=>()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}
const two=n=>String(n).padStart(2,'0'),q=v=>/[",\n]/.test(v)?'"'+String(v).replace(/"/g,'""')+'"':String(v),csv=rows=>rows.map(r=>r.map(q).join(',')).join('\r\n')+'\r\n'
const at=(y,m,d,h=0,mi=0,s=0)=>Date.UTC(y,m-1,d,h,mi,s),D=t=>new Date(t),clock=t=>two(D(t).getUTCHours())+':'+two(D(t).getUTCMinutes())+':'+two(D(t).getUTCSeconds()),slash=t=>two(D(t).getUTCDate())+'/'+two(D(t).getUTCMonth()+1)+'/'+D(t).getUTCFullYear(),word=t=>two(D(t).getUTCDate())+'-'+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][D(t).getUTCMonth()]+'-'+D(t).getUTCFullYear()
const MIN=6e4,HOUR=36e5,DAY=864e5,money=p=>(p/100).toFixed(2)
const PH={main:'9000071001',second:'9000071002',boss:'9000071900',victim:'9000071500',friend:'9000071340',shop:'9000071355',mule:'9000071777',other:'9000072001'}
const SET={one:'990000011000017',shared:'990000022000024',third:'990000033000031'},SIM={[PH.main]:'001010000071001',[PH.second]:'001010000071002',[PH.other]:'001010000072001'}
const TOWER=[['T-SLM-041','Practice tower, Five Roads, Salem'],['T-SLM-017','Practice tower, Old Bus Stand, Salem'],['T-SLM-066','Practice tower, Omalur Road, Salem'],['T-ERD-009','Practice tower, Perundurai Road, Erode']]
const ACCOUNT='700100200331',OUT=['nila.traders@okaxis','kural.mobiles@ibl']
// ---- The calls. way: O out, I in, SO and SI for messages, F forwarded. ----
function lifeOf(r,from,days,mine,usual){
 const l=[];for(let d=0;d<days;d++){const n=3+Math.floor(r()*5);for(let i=0;i<n;i++){const [b,w]=usual[Math.floor(Math.pow(r(),1.7)*usual.length)],h=8+r()*13,sms=r()<.16;l.push({a:mine,b,way:sms?(w==='I'||r()<.5?'SI':'SO'):r()<(w==='I'?.8:.45)?'I':'O',t:from+d*DAY+Math.floor(h*3600)*1000,secs:sms?0:Math.floor(12+Math.pow(r(),2)*420)})}if(r()<.35)l.push({a:mine,b:['AX-HDFCBK','VM-PRTBNK','JD-RECHRG'][Math.floor(r()*3)],way:'SI',t:from+d*DAY+Math.floor((9+r()*10)*3600)*1000,secs:0})}
 return l
}
const PAY=[[at(2026,12,2,11,6,20),4800000],[at(2026,12,2,16,41,5),9900000],[at(2026,12,3,10,18,44),15000000],[at(2026,12,3,15,2,31),12000000],[at(2026,12,4,12,27,9),6900000]]
function firstCase(){
 const r=rng(118),from=at(2026,11,1),usual=[[PH.friend],[PH.shop,'I'],['9000071361'],['9000071388'],['9000071402'],['9000071417','I'],['9000071429'],['9000071433'],['9000071456']]
 const calls=lifeOf(r,from,42,PH.main,usual),call=(way,b,t,secs,more)=>calls.push({a:PH.main,b,way,t,secs,...more})
 // The days of the fraud. A call to the woman who paid comes a few minutes before each payment, and a call to the last number soon after.
 for(const [i,[t]] of PAY.entries()){call('O',PH.victim,t-(4*MIN+i*11e3),610+i*140);call('O',PH.victim,t-47*MIN,240+i*30);call('O',PH.boss,t+(2+i%3)*MIN+9e3,55+i*12);if(i%2)call('SO',PH.victim,t-9*MIN,0)}
 for(const [d,h,m,s] of [[24,2,14,310],[26,3,2,455],[28,2,47,190],[30,3,31,522],[31,2,5,264],[32,2,39,601],[33,3,12,377]])call(d%2?'I':'O',PH.boss,from+d*DAY+h*HOUR+m*MIN+17e3,s)
 for(const [d,n] of [[31,17],[32,21],[33,13]])for(let i=0;i<n;i++)call('O','90000715'+two(20+(d*7+i*3)%60),from+d*DAY+9*HOUR+Math.floor(r()*36000)*1000,Math.floor(20+r()*90))
 for(const m of [4,38,91])call('F',PH.victim,at(2026,12,3,17,20)+m*MIN,48+m,{to:PH.second})
 calls.sort((x,y)=>x.t-y.t)
 const word2={O:'Voice OUT',I:'Voice IN',SO:'SMS OUT',SI:'SMS IN',F:'Call Forward'},place=(t,h=D(t).getUTCHours())=>h<6||h>20?TOWER[0]:D(t).getUTCDay()===0?TOWER[2]:TOWER[1]
 const rows=calls.map(c=>[c.a,word2[c.way],c.b,slash(c.t),clock(c.t),c.secs,...place(c.t),c.t<at(2026,11,27)?SET.one:SET.shared,SIM[c.a],c.to||''])
 rows.splice(60,0,[PH.main,'Voice OUT',PH.friend,'31/02/2026','10:10:10',40,...TOWER[1],SET.one,SIM[PH.main],'']);rows.splice(140,0,[PH.main,'Voice IN','','18/11/2026','12:01:44',12,...TOWER[1],SET.one,SIM[PH.main],'']);rows.splice(200,0,[...rows[199]])
 const cdr=[['Practice Mobile A. Call detail record. Invented data.'],['MSISDN',PH.main],['Period','01/11/2026 to 12/12/2026'],[],['Target No','Call Type','B Party No','Date','Time','Dur(s)','First Cell ID','First Cell Address','IMEI','IMSI','Call Fow No'],...rows,['Total records: '+rows.length]]
 // The second SIM comes from another company, which writes its file in another way.
 const r2=rng(211),second=lifeOf(r2,at(2026,11,24),19,PH.second,[[PH.main],[PH.boss],[PH.mule],['9000071361'],['9000071610'],['9000071618','I']]).sort((x,y)=>x.t-y.t),sec=s=>Math.floor(s/60)+':'+two(s%60)
 const cdr2=[['Calling Party','Called Party','Call Date','Call Time','Duration','Type of Call','Cell ID','IMEI','IMSI'],...second.map(c=>{const mine=c.way==='O'||c.way==='SO';return [mine?c.a:c.b,mine?c.b:c.a,word(c.t),clock(c.t).slice(0,5),sec(c.secs),{O:'MOC',I:'MTC',SO:'SMO',SI:'SMT'}[c.way],TOWER[c.t%3][0],SET.shared,SIM[c.a]]})]
 const r3=rng(318),ips=['198.51.100.24','198.51.100.61','192.0.2.45','192.0.2.17','198.51.100.7'],net=[];for(let i=0;i<150;i++){const t=at(2026,11,20)+Math.floor(r3()*22*86400)*1000,l=Math.floor(20+r3()*3000);net.push([t,[PH.main,'10.42.'+(i%7)+'.'+(20+i%90),20000+i*7,i%11===3?'203.0.113.77':'203.0.113.'+(20+i%9),40000+i*13,ips[Math.floor(Math.pow(r3(),2)*5)],443,slash(t),clock(t),slash(t+l*1000),clock(t+l*1000),Math.floor(r3()*4e6),Math.floor(r3()*6e7),t<at(2026,11,27)?SET.one:SET.shared]])}
 net.push([at(2026,12,3,10,16,2),[PH.main,'10.42.3.77',31007,'203.0.113.77',47711,'198.51.100.24',443,'03/12/2026','10:16:02','03/12/2026','10:31:40',81122,1933001,SET.shared]]);net.sort((x,y)=>x[0]-y[0])
 const ipdr=[['MSISDN','Private IP','Private Port','Public IP','Public Port','Destination IP','Destination Port','Start Date','Start Time','End Date','End Time','Uplink Volume','Downlink Volume','IMEI'],...net.map(x=>x[1])]
 const caf=[['Mobile Number','Subscriber Name','Father Name','Date of Birth','Address','ID Type','ID Number','SIM Number','IMEI','Date of Activation','Operator','Circle'],
  [PH.main,'Ilango Practice','Maran Practice','14/06/1994','12 Invented Street, Five Roads, Salem','Voter card (practice)','PRAC-0071001','8991000000000071001',SET.one,'19/10/2026','Practice Mobile A','Tamil Nadu'],[PH.second,'Ilango Practise','Maran Practice','14/06/1994','12 Invented Street, Five Roads, Salem','Voter card (practice)','PRAC-0071002','8991000000000071002',SET.shared,'24/11/2026','Practice Mobile B','Tamil Nadu']]
 // The account the money went into. Most of it leaves within the hour.
 const pays=[],put=(t,text,out,inn)=>pays.push([t,text,out,inn]);for(const [i,[t,p]] of PAY.entries()){put(t,`UPI/CR/6337${two(i+11)}004${two(i*7+10)}1/SELVI PRACTICE/selvi.p@okaxis`,0,p);const a=Math.round(p*.62/100000)*100000,b=Math.round(p*.3/100000)*100000;put(t+(11+i*4)*MIN,`UPI/DR/6337${two(i+31)}005${two(i*7+10)}2/NILA TRADERS/${OUT[0]}`,a,0);put(t+(24+i*3)*MIN,i%2?`UPI/DR/6337${two(i+51)}006${two(i*7+10)}3/KURAL MOBILES/${OUT[1]}`:'ATM CASH WDL PRACTICE BANK SALEM',b,0)}
 const r4=rng(77);for(let d=0;d<40;d+=2){const t=at(2026,11,1)+d*DAY+Math.floor((9+r4()*10)*3600)*1000,v=Math.floor(8000+r4()*90000);r4()<.35?put(t,`UPI/CR/63370${two(d)}77${two(d)}41/MANI STORES/mani.stores@okaxis`,0,v+40000):put(t,['UPI/DR/6337088001'+two(d)+'/KADAL TEA STALL/kadal.tea@ybl','POS PRACTICE MART SALEM','SMS CHARGES GST'][d/2%3],v,0)}
 put(at(2026,11,3,10,5),'NEFT CR-DEMA0000214-ILANGO PRACTICE-WAGES',0,1450000);put(at(2026,12,1,10,2),'NEFT CR-DEMA0000214-ILANGO PRACTICE-WAGES',0,1450000);pays.sort((x,y)=>x[0]-y[0])
 let left=842050;const bank=[['Practice Bank B, Salem branch. Account statement. Invented data.'],['Account Number: '+ACCOUNT],['Name: ILANGO PRACTICE'],[],['Txn Date','Txn Time','Narration','Debit','Credit','Balance'],['01/11/2026','','OPENING BALANCE','','',money(left)],...pays.map(([t,text,o,i])=>{left+=i-o;return [slash(t),clock(t),text,o?money(o):'',i?money(i):'',money(left)]}),['12/12/2026','','CLOSING BALANCE','','',money(left)]]
 return {number:'118/2026 (practice)',station:'Cyber Crime Police Station, Salem (practice)',district:'Salem',incident:'2026-12-02',description:'Selvi Practice, a teacher, was told on the phone that a parcel in her name held drugs. A false officer kept her on the line for three days. She paid Rs 4,86,000 in five parts. Invented case.',known:[PH.victim],folder:'118-2026 Salem',
  files:[{name:'CDR_9000071001.csv',text:csv(cdr)},{name:'CDR_9000071002.csv',text:csv(cdr2)},{name:'IPDR_9000071001.csv',text:csv(ipdr)},{name:'Subscriber forms.csv',text:csv(caf)},{name:'Bank statement 0331.csv',text:csv(bank),sheet:'Statement'},{name:'Letter from the bank.txt',text:'Practice letter. The statement is attached. Invented data.\r\n'},{name:'Old call list.xls',hex:'d0cf11e0a1b11ae1'+'00'.repeat(504)}]}
}
function secondCase(){
 const r=rng(131),calls=lifeOf(r,at(2026,11,25),16,PH.other,[['9000072110'],['9000072118','I'],['9000072125'],[PH.boss],['9000072140']]).sort((x,y)=>x.t-y.t)
 const cdr=[['MSISDN','B Party Number','Call Type','Start Time','Duration (Secs)','Cell ID','Cell Address','IMEI','IMSI'],...calls.map(c=>[c.a,c.b,{O:'Outgoing',I:'Incoming',SO:'SMS Outgoing',SI:'SMS Incoming'}[c.way],D(c.t).toISOString().slice(0,10)+' '+clock(c.t),c.secs,...TOWER[3],c.t>at(2026,12,6)?SET.shared:SET.third,SIM[c.a]])]
 let left=310000;const lines=[[at(2026,12,5,14,1),'UPI/CR/633801100201/KAVIN PRACTICE/kavin.p@okaxis',0,2500000],[at(2026,12,5,14,19),`UPI/DR/633801100202/NILA TRADERS/${OUT[0]}`,2400000,0],[at(2026,12,7,9,40),'UPI/CR/633801100203/KAVIN PRACTICE/kavin.p@okaxis',0,1800000],[at(2026,12,7,9,58),`UPI/DR/633801100204/NILA TRADERS/${OUT[0]}`,1700000,0],[at(2026,12,8,11,12),'POS PRACTICE MART TIRUPPUR',42000,0]]
 const bank=[['Account No: 700100200558'],['Date & Time','Particulars','Dr/Cr','Amount','Balance','UTR'],...lines.map(([t,text,o,i],n)=>{left+=i-o;return [slash(t)+' '+clock(t),text,o?'DR':'CR',money(o||i),money(left),'6338011002'+two(n+1)]})]
 return {number:'131/2026 (practice)',station:'Cyber Crime Police Station, Tiruppur (practice)',district:'Tiruppur',incident:'2026-12-05',description:'Kavin Practice paid Rs 43,000 as a “loan release fee” to a caller. Invented case.',known:['9000072110'],folder:'131-2026 Tiruppur',files:[{name:'Call records 9000072001.csv',text:csv(cdr)},{name:'Account 0558.csv',text:csv(bank),sheet:'Statement'}]}
}
Object.assign(K,{practiceCases:()=>[firstCase(),secondCase()],PRACTICE_CASE:{PH,SET,ACCOUNT,OUT}})
})(globalThis)
