// Core rules tests. Run with: node core/tests/run.cjs
// All identifiers are invented. Sites use the reserved .example ending.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
require('../engine.js')
const {parseCSV,analyze,extractFindings,indexWatchlist,checkHost,demoWatchlist}=globalThis.Kaval
const sample=fs.readFileSync(path.join(__dirname,'../../qa/cases.csv'),'utf8')
const row=(story,extra={})=>({id:'T-1',district:'Chennai',language:'English',story,payee:'',contact:'',role:'unknown',...extra})

// Checks the complete result, so an unexpected extra finding fails too.
// Each expected entry is "kind status original-text", plus "-> value" when the value differs.
function check(name,story,expected,extra){
 test(name,()=>{
  const got=extractFindings(row(story,extra)).map(f=>{
   const original=story.slice(f.start,f.end)
   assert.ok(f.reason&&f.sourceField==='story')
   return `${f.kind} ${f.status} ${original}`+(f.value===original?'':` -> ${f.value}`)
  })
  assert.deepEqual(got,expected)
 })
}

// ---- C0: baseline contract ----
const ORDER=['High','Review','Routine']
function v0(rows){ // starter rules, kept as the reference
 const groups=new Map()
 for(const r of rows)if(r.payee){const k=r.payee.toLowerCase();if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r)}
 return rows.map(r=>{
  const peers=(groups.get(r.payee.toLowerCase())||[]).filter(p=>p.id!==r.id)
  const corroborated=peers.some(p=>r.contact&&r.role==='reported'&&p.role==='reported'&&p.contact===r.contact)
  const excluded=rows.filter(p=>r.contact&&p.id!==r.id&&p.contact===r.contact&&(r.role!=='reported'||p.role!=='reported')).map(p=>p.id)
  return {...r,peers:peers.map(p=>p.id),excluded,priority:corroborated?'High':peers.length?'Review':'Routine'}
 }).sort((a,b)=>ORDER.indexOf(a.priority)-ORDER.indexOf(b.priority))
}
function seeded(seed){return()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function batch(n,seed,story=()=>'Asked for a fee.'){
 const rnd=seeded(seed),pick=a=>a[Math.floor(rnd()*a.length)]
 return Array.from({length:n},(_,i)=>({id:'S-'+i,district:'Salem',language:'English',story:story(i,rnd),
  payee:pick(['','a@demo','A@demo','b@demo','p'+i+'@demo','q'+i+'@demo']),contact:pick(['','CHAT-A','CHAT-B','chat-a','C-'+i]),role:pick(['reported','reported','support','victim','unknown'])}))
}
const v1Fields=({id,district,language,story,payee,contact,role,peers,excluded,priority})=>({id,district,language,story,payee,contact,role,peers,excluded,priority})

test('sample pairs, exclusions and unknowns are unchanged',()=>{
 const got=analyze(parseCSV(sample)).map(r=>[r.id,r.priority,r.peers,r.excluded])
 assert.deepEqual(got,[
  ['TN-044','High',['TN-045'],[]],['TN-045','High',['TN-044'],[]],
  ['TN-041','Review',['TN-042'],['TN-043']],['TN-042','Review',['TN-041'],['TN-046']],
  ['TN-043','Routine',[],['TN-041']],['TN-046','Routine',[],['TN-042']]])
})
test('priority, peers, exclusions and order match the starter on 40 random batches',()=>{
 for(let seed=1;seed<=40;seed++){const rows=batch(60,seed);assert.deepEqual(analyze(rows).map(v1Fields),v0(rows))}
})
test('CSV accepts a BOM, quoted headers, CRLF, quoted commas and line breaks',()=>{
 const quoted=sample.split('\n')[0].split(',').map(h=>`"${h}"`).join(',')
 const [r]=parseCSV('\uFEFF'+quoted+'\r\nA-1,Erode,English,"Paid, then ""blocked"".\nSite: pay.example, fake",x@demo,,unknown\r\n')
 assert.equal(r.story,'Paid, then "blocked".\nSite: pay.example, fake')
 const [f]=extractFindings(r)
 assert.equal(r.story.slice(f.start,f.end),'pay.example')
})
test('bad CSV is rejected',()=>{
 for(const bad of ['','bad',sample.split('\n')[0],sample.replace('TN-042','TN-041'),sample.replace(',support',',helper'),sample+'X,"open'])assert.throws(()=>parseCSV(bad))
})

// ---- C1: sites ----
check('web address and its site name','Visit https://Trade.example/Pay?id=7.',['domain observed Trade.example -> trade.example','url observed https://Trade.example/Pay?id=7 -> https://trade.example/Pay?id=7'].reverse())
check('punctuation and brackets around addresses','(see http://a1.example/x), "b2.example"; b3.example/p_(1)!',
 ['url observed http://a1.example/x','domain observed a1.example','domain observed b2.example','domain observed b3.example','url observed b3.example/p_(1)'])
check('addresses joined by a comma','https://a1.example/x,https://b2.example',['url observed https://a1.example/x','domain observed a1.example','url observed https://b2.example','domain observed b2.example'])
check('text before @ in an address is a decoy','Link https://bank.example@evil.example/login',['url observed https://bank.example@evil.example/login -> https://evil.example/login','domain observed evil.example'])
check('unlisted ending is accepted after https and not cut short','https://sbi.co.in.pay.zz/a',['url observed https://sbi.co.in.pay.zz/a','domain observed sbi.co.in.pay.zz'])
check('unlisted ending on a bare name is unknown, not the shorter site','Opened bank.co.in.pay.zz today',['domain unknown bank.co.in'])
check('Tamil and Tanglish endings glued to a site','trade1.example-ல பணம் கட்டினேன். pay2.example-la potten',['domain observed trade1.example','domain observed pay2.example'])
check('a lookalike letter stays part of the site name','Opened b\u0430nk.example',['domain observed b\u0430nk.example'])
check('missing space after a full stop is only inferred','I paid.in cash he left.He ran',['domain inferred paid.in'])
check('new sentence glued to a site name','Used https://shop1.example.Then it closed',['url observed https://shop1.example','domain observed shop1.example'])
check('amounts, versions, files and times are not sites','Rs.500.in two days, v2.0, slip.pdf, 10.30 a.m.',[])
check('numeric address','http://192.0.2.10/pay',['url observed http://192.0.2.10/pay'])
check('address without a site name','http://localhost and https://',['url unknown http://localhost'])

// ---- C1: payment IDs and email ----
check('known UPI suffix','Send to Kaval.Demo1@ybl, now',['upi observed Kaval.Demo1@ybl -> kaval.demo1@ybl'])
check('unlisted suffix after payment wording','Paid Rs. 5000 to desk@demo',['upi inferred desk@demo'])
check('unlisted suffix with no payment wording','He said desk@demo',['upi unknown desk@demo'])
check('email is not a payment ID or a site','Mail help@shop1.example.',['email observed help@shop1.example'])
check('UPI ID with a missing space is unknown','Sent to kaval1@ybl.in two parts',['upi unknown kaval1@ybl'])
check('UPI suffix alone','the id ends @ybl',['upi unknown @ybl'])
check('phone digits inside a UPI ID are not a phone','Paid 9876543210@ybl',['upi observed 9876543210@ybl'])

// ---- C1: phones ----
const P=' -> +919876543210'
for(const p of ['9876543210','98765 43210','+91 98765-43210','+91-9876543210','098765 43210','987-654-3210'])check('phone written as '+p,`Call from ${p}.`,['phone observed '+p+P])
check('two phones with a slash','9876543210/9000000001',['phone observed 9876543210'+P,'phone observed 9000000001 -> +919000000001'])
check('Tamil and Tanglish endings glued to a phone','9876543210க்கு, 9000000001ku',['phone observed 9876543210'+P,'phone observed 9000000001 -> +919000000001'])
check('landline, toll-free and foreign numbers','044-2345 6789, 1800 123 4567, +84912345678',['phone observed 044-2345 6789 -> +914423456789','phone observed 1800 123 4567 -> 18001234567','phone observed +84912345678'])
check('dates, times, amounts and long references are not phones','On 22-12-2026 09:15 and 2026-12-22, Rs. 9876543210, ₹9876543210, UTR 123456789012, 98765432101234',[])
check('labelled reference is unknown','Txn ID 9876543210',['phone unknown 9876543210'+P])
check('bare 12 digits starting 91 are inferred','Got 919876543210',['phone inferred 919876543210'+P])

// ---- C1: messaging ----
check('WhatsApp link','https://wa.me/919876543210?text=hi',['url observed https://wa.me/919876543210?text=hi','whatsapp observed https://wa.me/919876543210?text=hi -> +919876543210'])
check('WhatsApp group link without https','Join chat.whatsapp.com/AbC123',['url observed chat.whatsapp.com/AbC123','whatsapp observed chat.whatsapp.com/AbC123'])
check('phone next to the word WhatsApp','WhatsApp number 98765 43210, call 90000 00001',['phone observed 98765 43210'+P,'whatsapp inferred 98765 43210'+P,'phone observed 90000 00001 -> +919000000001'])
check('WhatsApp after the phone, not before the next one','98765 43210 on WhatsApp. Call 90000 00001, WhatsApp 90000 00002',
 ['phone observed 98765 43210'+P,'whatsapp inferred 98765 43210'+P,'phone observed 90000 00001 -> +919000000001','phone observed 90000 00002 -> +919000000002','whatsapp inferred 90000 00002 -> +919000000002'])
check('Telegram link and invite','t.me/Kaval_Demo t.me/+AbCdEf12',['telegram observed t.me/Kaval_Demo -> @kaval_demo','url observed t.me/Kaval_Demo','telegram observed t.me/+AbCdEf12','url observed t.me/+AbCdEf12'])
check('handles need a platform','Telegram group @Kaval_Desk; Instagram @kaval.shop. Also @kaval_other',['telegram inferred @Kaval_Desk -> @kaval_desk','instagram inferred @kaval.shop','handle unknown @kaval_other'])

// ---- C1: the complainant's own details ----
check('own number in English','My number is 98765 43210. He called from 90000 00001',['phone excluded 98765 43210'+P,'phone observed 90000 00001 -> +919000000001'])
check('own number in Tanglish','En number idhu 98765 43210',['phone excluded 98765 43210'+P])
check('own number in Tamil','எனது எண் 98765 43210',['phone excluded 98765 43210'+P])
check('own number stated afterwards','98765 43210 is my number',['phone excluded 98765 43210'+P])
check("caller's number is kept when the complainant's follows",'Caller 90000 00001, my number 98765 43210',['phone observed 90000 00001 -> +919000000001','phone excluded 98765 43210'+P])
check('own UPI ID and WhatsApp','My UPI id kaval1@ybl, my WhatsApp 98765 43210',['upi excluded kaval1@ybl','phone excluded 98765 43210'+P,'whatsapp excluded 98765 43210'+P])
check('"my UPI to" someone else is not own','Paid from my UPI to kaval2@ybl',['upi observed kaval2@ybl'])
check('contact field marked victim','Texts reached +91 98765 43210',['phone excluded +91 98765 43210'+P],{contact:'9876543210',role:'victim'})
check('contact field marked support','Asked 98765 43210',['phone excluded 98765 43210'+P],{contact:'09876543210',role:'support'})
check('contact field marked reported','Called by 98765 43210',['phone observed 98765 43210'+P],{contact:'9876543210',role:'reported'})

// ---- C1: safety ----
test('findings never become a payee, a peer or a priority',()=>{
 const rows=['A','B'].map(id=>row('Paid kaval1@ybl, call 98765 43210, see https://t1.example',{id}))
 for(const r of analyze(rows))assert.deepEqual([r.payee,r.peers,r.excluded,r.priority,r.findings.length],['',[],[],'Routine',4])
})
test('offsets are exact after emoji and Tamil, and input is not changed',()=>{
 const story='😀 பணம் 98765 43210 😀 kaval1@ybl <b>x</b>',r=Object.freeze(row(story))
 assert.deepEqual(extractFindings(r).map(f=>story.slice(f.start,f.end)),['98765 43210','kaval1@ybl'])
})
test('same value at two places gives two findings, repeats of one place give one',()=>{
 const f=extractFindings(row('kaval1@ybl and kaval1@ybl'))
 assert.equal(f.length,2)
 assert.equal(new Set(f.map(x=>x.kind+x.start+x.end)).size,f.length)
})
for(const [name,unit] of Object.entries({letters:'a',dots:'.',dotted:'a.',digits:'9',spacedDigits:'9 ',at:'a@',brackets:')',hyphens:'a-',url:'https://a.example/)',phones:'9876543210 ',handles:'@abcde ',mine:'my mobile phone ',spaces:' '})){
 test('hostile 1 MiB of '+name+' finishes quickly',()=>{
  const story=unit.repeat(Math.ceil(1048576/unit.length)),t=performance.now()
  extractFindings(row(story))
  const ms=performance.now()-t
  assert.ok(ms<5000,Math.round(ms)+' ms')
 })
}

// ---- C2: reasons for links ----
test('every accepted and excluded link says why',()=>{
 const by=Object.fromEntries(analyze(parseCSV(sample)).map(r=>[r.id,r.links.map(l=>[l.otherId,l.status,l.basis.join('+'),l.reason])]))
 assert.deepEqual(by['TN-044'],[['TN-045','candidate','payee+contact','Same payment recipient (jobs@demo) and same reported contact (CHAT-B).']])
 assert.deepEqual(by['TN-041'],[['TN-042','candidate','payee','Same payment recipient (desk@demo) only. Verify independently.'],['TN-043','excluded','contact','Both list HELP-01, but it is a support contact in TN-041 and a support contact in TN-043.']])
 assert.deepEqual(by['TN-046'],[['TN-042','excluded','contact',"Both list CHAT-A, but it is the complainant's own contact in TN-046 and a reported contact in TN-042."]])
})
test('links agree with peers and exclusions on random batches',()=>{
 for(let seed=50;seed<70;seed++)for(const r of analyze(batch(60,seed))){
  const ids=s=>r.links.filter(l=>l.status===s).map(l=>l.otherId)
  assert.deepEqual([ids('candidate'),ids('excluded')],[r.peers,r.excluded])
 }
})

// ---- C2: watchlist ----
const index=indexWatchlist(demoWatchlist)
function site(host,status,...expected){
 test(`watchlist: ${host} is ${status}`,()=>{
  const r=checkHost(host,index)
  assert.deepEqual([r.status,...r.matches.map(m=>`${m.type} ${m.reference}${m.differences.length?' '+m.differences.map(d=>`${d.expected||'-'}>${d.found||'-'}@${d.at}`).join(' '):''}`)],[status,...expected])
 })
}
site('www.Marudham-Bank.example','match','exact marudham-bank.example')
site('login.marudham-bank.example','match','exact marudham-bank.example')
site('quickprofit-desk.example','match','exact quickprofit-desk.example')
site('marudham-bamk.example','lookalike','similar-spelling marudham-bank.example n>m@11')
site('marudam-bank.example','lookalike','similar-spelling marudham-bank.example h>-@5')
site('marduham-bank.example','lookalike','similar-spelling marudham-bank.example ud>du@3')
site('kur1nji-j0bs.example','lookalike','similar-spelling kurinji-jobs.example i>1@3 o>0@9')
site('kurinji-j0bs.example','lookalike','similar-characters kurinji-jobs.example o>0@9')
site('m\u0430rudham-bank.example','lookalike','similar-characters marudham-bank.example a>\u0430@1')
site('marudhambank.example','lookalike','similar-characters marudham-bank.example ->-@8')
site('marudham-bank.test','lookalike','other-ending marudham-bank.example')
site('marudham-bank.example.login.test','lookalike','name-inside marudham-bank.example')
site('marudham-bank-kyc.example','lookalike','extra-words marudham-bank.example')
site('marudhambankkyc.example','lookalike','extra-words marudham-bank.example')
site('quickprofit-desk2.example','lookalike','similar-spelling quickprofit-desk.example ->2@16')
site('unrelated-shop.example','no-match')
site('bank.example','no-match')
site('jobs.example','no-match')
site('xn--mrudham-bank-9cg.example','unknown')
test('lookalike reasons name the changed characters',()=>{
 const why=h=>checkHost(h,index).matches[0].reason
 assert.equal(why('marudham-bamk.example'),'Close to marudham-bank.example: “m” instead of “n”.')
 assert.equal(why('m\u0430rudham-bank.example'),'Reads like marudham-bank.example: “\u0430” (U+0430) instead of “a”.')
})
test('a missing or empty watchlist, no site, or a cut-off address is unknown, never clean',()=>{
 const rows=[row('See unrelated-shop.example')],status=(r,o)=>analyze(r,o)[0].watchlist.status
 assert.equal(status(rows),'unknown')
 assert.equal(status(rows,{watchlist:[]}),'unknown')
 assert.equal(status([row('No site here')],{watchlist:demoWatchlist}),'unknown')
 assert.equal(status([row('Opened bank.co.in.pay.zz today')],{watchlist:demoWatchlist}),'unknown')
 const [r]=analyze(rows,{watchlist:demoWatchlist})
 assert.equal(r.watchlist.status,'no-match');assert.match(r.watchlist.reason,/does not establish safety/)
})
test('the worst result in a complaint is the one reported',()=>{
 const [r]=analyze([row('unrelated-shop.example then marudham-bamk.example')],{watchlist:demoWatchlist})
 assert.deepEqual([r.watchlist.status,r.watchlist.checks.map(c=>c.host)],['lookalike',['marudham-bamk.example','unrelated-shop.example']])
})
test('naming the genuine site never hides a look-alike, an unknown or an unlisted site',()=>{
 const status=story=>analyze([row(story)],{watchlist:demoWatchlist})[0].watchlist.status
 assert.equal(status('Looked like marudham-bank.example but was marudham-bamk.example'),'lookalike')
 assert.equal(status('marudham-bank.example and xn--mrudham-bank-9cg.example'),'unknown')
 assert.equal(status('marudham-bank.example and unrelated-shop.example'),'no-match')
 assert.equal(status('marudham-bamk.example and quickprofit-desk.example'),'match')
 assert.equal(status('Only marudham-bank.example'),'match')
})
test('watchlist results never link complaints or change priority',()=>{
 const rows=batch(80,7,i=>i%2?'Used marudham-bamk.example':'Used quickprofit-desk.example')
 assert.deepEqual(analyze(rows,{watchlist:demoWatchlist}).map(v1Fields),v0(rows))
})
test('bad watchlist entries are rejected',()=>{
 for(const bad of [{},{host:'nodot',name:'x',list:'genuine'},{host:'https://a.example',name:'x',list:'genuine'},{host:'a.example',name:'',list:'genuine'},{host:'a.example',name:'x',list:'bad'}])assert.throws(()=>indexWatchlist([bad]),/entry 1/)
})
test('indexed lookup finds the same close spellings as comparing every pair',()=>{
 // Independent reference: plain optimal-string-alignment distance.
 const osa=(a,b)=>{const d=Array.from({length:a.length+1},(_,i)=>[i]);for(let j=0;j<=b.length;j++)d[0][j]=j
  for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]!==b[j-1]));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1)}
  return d[a.length][b.length]}
 const rnd=seeded(99),name=()=>Array.from({length:4+Math.floor(rnd()*7)},()=>'abc'[Math.floor(rnd()*3)]).join('')
 const names=[...new Set(Array.from({length:120},name))],list=indexWatchlist(names.map(n=>({host:n+'.example',name:n,list:'genuine'})))
 let hits=0
 for(let i=0;i<300;i++){
  const q=name(),got=new Set(checkHost(q+'.example',list).matches.map(m=>m.reference))
  if(names.includes(q))continue
  for(const n of names)if(osa(n,q)<=(n.length<5?0:n.length<9?1:2)){hits++;assert.ok(got.has(n+'.example'),`${q} should find ${n}`)}
 }
 assert.ok(hits>100,'too few cases to be meaningful: '+hits)
})

test('synthetic complaints give the expected summary',()=>{
 const rows=parseCSV(fs.readFileSync(path.join(__dirname,'narratives.csv'),'utf8'))
 const got=analyze(rows,{watchlist:demoWatchlist}).map(r=>[r.id,r.priority,r.watchlist.status,r.findings.length,r.findings.filter(f=>f.status==='excluded').length])
 assert.deepEqual(got,[
  ['KV-101','High','lookalike',3,0],['KV-102','High','lookalike',4,1],['KV-103','Routine','lookalike',3,1],['KV-104','Routine','unknown',4,0],
  ['KV-105','Routine','match',2,1],['KV-106','Routine','unknown',3,0],['KV-107','Routine','unknown',0,0]])
})

// ---- Timing (reported, with a loose ceiling so a slow laptop does not fail) ----
test('timing: 500 complaints against 1,000 listed sites',t=>{
 const rnd=seeded(5),word=()=>Array.from({length:9+Math.floor(rnd()*8)},()=>String.fromCharCode(97+Math.floor(rnd()*26))).join('')
 const list=Array.from({length:1000},()=>({host:word()+'.example',name:'Listed',list:'genuine'}))
 const rows=batch(500,3,i=>`Paid kaval${i}@ybl after a WhatsApp call from 98765 43210. Opened https://${list[i].host.replace('.','x.')}/pay and ${word()}.example. ${'Asked for a further fee. '.repeat(20)}`)
 const start=performance.now(),out=analyze(rows,{watchlist:list}),ms=performance.now()-start
 t.diagnostic(`TIMING ${Math.round(ms)} ms`)
 assert.ok(out.every(r=>r.findings.length===6&&r.watchlist.status==='lookalike'))
 assert.ok(ms<2000,Math.round(ms)+' ms')
})
