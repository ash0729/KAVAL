// What KAVAL remembers from earlier files, and reading a file with bad lines. Run: node core/tests/known.cjs
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),path=require('path')
for(const f of ['engine','campaigns','address','clues','places','sources','money','gate','qr','risk','profile','known','patrol','pile'])require('../'+f+'.js')
const K=globalThis.Kaval,row=(id,story,x={})=>({id,district:'Salem',language:'English',story,payee:'',contact:'',role:'unknown',date:'',...x})
const keys=(...rows)=>Object.fromEntries(K.fileMemory(rows).map(r=>[r.id,r.keys])),ask=(rows,x={})=>JSON.parse(JSON.stringify(K.known({mine:keys(...rows),watchlist:[],...x}))),one=(k,key)=>k.clues[key]
const AT='2026-12-20T10:00:00.000Z',other=(id,name='day1.csv',batch='B1')=>({id,batch,name,at:AT})
test('every clue of a complaint is remembered once, and shared things are not',()=>{
 const [r]=K.fileMemory([row('A','Paid kurinji.hr@okicici, wrote to @goldtips on telegram and call 9876543210 or whatsapp 9876543210. Account 123456789012 IFSC SBIN0001234, server 203.0.113.9, see linktr.ee/kyc-now and kurinji-j0bs.example/apply',{payee:'KURINJI.HR@okicici'})])
 assert.deepEqual(r.keys.filter(k=>k.startsWith('payment|')),['payment|kurinji.hr@okicici']);assert.deepEqual(r.keys.filter(k=>k.startsWith('phone|')),['phone|+919876543210'])
 for(const k of ['telegram|@goldtips','account|123456789012','site|linktr.ee/kyc-now','site|kurinji-j0bs.example'])assert(r.keys.includes(k),k+' in '+r.keys)
 assert(!r.keys.some(k=>/^ip|^ifsc|site\|linktr\.ee$/.test(k)),r.keys.join())
})
test("the complainant's own number is not a clue",()=>assert.deepEqual(keys(row('A','My number 9876543210 was called.',{contact:'9876543210',role:'victim'})).A,[]))
test('a clue nobody named before is new and gets no line',()=>{const k=ask([row('A','Paid one@ybl')]);assert.deepEqual(k.clues,{});assert.deepEqual(k.count,{new:1});assert.deepEqual(k.of,{})})
test('two complaints in one file: reported, but not known from before',()=>{const k=ask([row('A','Paid one@ybl'),row('B','Paid one@ybl')]),c=one(k,'payment|one@ybl');assert.equal(c.status.id,'reported');assert.equal(c.before,false);assert.deepEqual(k.of,{});assert.match(c.status.why,/Named in 2 complaints\./)})
test('named in earlier files',()=>{
 const k=ask([row('A','Paid one@ybl')],{others:{'payment|one@ybl':[other('Z1'),other('Z2'),other('Z3','day2.csv','B2')]}}),c=one(k,'payment|one@ybl')
 assert.equal(c.status.id,'reported');assert.equal(c.before,true);assert.equal(c.files,2);assert.match(c.status.why,/Named in 4 complaints, 3 of them in 2 other files\./);assert.deepEqual(k.of,{A:['payment|one@ybl']});assert.equal(c.seen.length,3)
})
test('a long list of other complaints is cut and counted',()=>{const c=one(ask([row('A','Paid one@ybl')],{others:{'payment|one@ybl':Array.from({length:9},(_,i)=>other('Z'+i))}}),'payment|one@ybl');assert.equal(c.seen.length,5);assert.equal(c.more,4)})
const listed=(line,state='Blacklisted')=>K.readSource('blacklist',[['Site or other clue','Listed as','Entry number','Date','Reason','How reliable'],[line,state,'E-7','2026-12-01','Fake KYC','High']]).records
test('a blacklist can hold any clue, spelled the way complaints are read',()=>{
 for(const [line,key] of [['ONE@ybl','payment|one@ybl'],['98765 43210','phone|+919876543210'],['+91-9876543210','phone|+919876543210'],['help@kyc-desk.example','email|help@kyc-desk.example'],['@goldtips','telegram|@goldtips'],['https://t.me/goldtips','telegram|@goldtips'],['instagram.com/fakeshop','instagram|@fakeshop'],['https://kurinji-j0bs.example/apply','site|kurinji-j0bs.example'],['linktr.ee/kyc-now','site|linktr.ee/kyc-now'],['123456789012','account|123456789012']]){const [r]=listed(line);assert(r,line);assert.equal(r.kind+'|'+r.value,key)}
 assert.throws(()=>K.readSource('blacklist',[['Site','Listed as','Entry number','Date'],['hello there','Blacklisted','E','2026-12-01']]),/not a site, payment ID, phone number or other clue/)
})
test('a blacklisted clue comes first, whatever else is known',()=>{const k=ask([row('A','Paid one@ybl')],{records:listed('one@ybl'),others:{'payment|one@ybl':[other('Z1')]},papers:{'payment|one@ybl':[{what:'Bank request',ref:'KBR-1',at:AT}]}}),c=one(k,'payment|one@ybl');assert.equal(c.status.id,'blacklisted');assert.deepEqual(c.status.also.map(s=>s.id),['actioned','reported']);assert.match(c.status.why,/Blacklist: blacklisted on .*E-7.*Fake KYC/)})
test('only suspected is not blacklisted',()=>assert.equal(one(ask([row('A','Paid one@ybl')],{records:listed('one@ybl','Suspected')}),'payment|one@ybl').status.id,'reported'))
test('taken off a list later: the newest line counts',()=>{const old=listed('one@ybl')[0],k=ask([row('A','Paid one@ybl')],{records:[old,{...old,word:'removed',state:'removed',on:'2026-12-10'}]});assert.equal(one(k,'payment|one@ybl'),undefined)})
test('a frozen account or a stopped phone was acted on',()=>{const r=K.readSource('bank',[['Payment ID','Status','Reply number','Reply date'],['one@ybl','frozen','R1','2026-12-02']]).records;const c=one(ask([row('A','Paid one@ybl')],{records:r}),'payment|one@ybl');assert.equal(c.status.id,'actioned');assert.match(c.status.why,/frozen/)})
test('a working account alone says nothing',()=>{const r=K.readSource('bank',[['Payment ID','Status','Reply number','Reply date'],['one@ybl','active','R1','2026-12-02']]).records,k=ask([row('A','Paid one@ybl')],{records:r});assert.equal(k.clues['payment|one@ybl'],undefined)})
test('I4C counts only after two people agree',()=>{const c={id:'I',kind:'payment',value:'one@ybl',outcome:'found',ref:'R',at:AT};assert.deepEqual(ask([row('A','Paid one@ybl')],{i4c:[{...c,state:'waiting'}]}).clues,{});assert.equal(one(ask([row('A','Paid one@ybl')],{i4c:[{...c,state:'confirmed'}]}),'payment|one@ybl').status.id,'reported')})
test("an officer's word: watch for it, or known to be fine",()=>{
 const say=state=>({'payment|one@ybl':{state,reason:'Seen on a poster',by:'Officer A',at:AT,version:1}}),w=ask([row('A','Paid one@ybl')],{says:say('watch')});assert.equal(one(w,'payment|one@ybl').status.id,'watching');assert.deepEqual(w.back,[{kind:'payment',value:'one@ybl',here:1,reason:'Seen on a poster'}])
 assert.equal(one(ask([row('A','Paid one@ybl')],{says:say('genuine')}),'payment|one@ybl').status.id,'genuine')
 const k=ask([row('A','Paid one@ybl')],{says:say('genuine'),records:listed('one@ybl')}),c=one(k,'payment|one@ybl');assert.equal(c.status.id,'clash');assert(c.status.also.some(s=>s.id==='blacklisted'),'the blacklist must stay visible')
})
test('nothing is ever called safe',()=>{const k=ask([row('A','Paid one@ybl')],{says:{'payment|one@ybl':{state:'genuine',reason:'Letter',by:'A',at:AT}}});assert(!/\bsafe\b/i.test(JSON.stringify(k)))})
test('strange names do no harm',()=>{const k=ask([row('__proto__','Paid constructor@ybl'),row('B','Paid __proto__@ybl')],{others:{'payment|constructor@ybl':[other('Z')]}});assert.equal(one(k,'payment|constructor@ybl').status.id,'reported')})
test('words for the results file',()=>{const w=K.knownWords(ask([row('A','Paid one@ybl and two@ybl')],{records:listed('two@ybl'),others:{'payment|one@ybl':[other('Z1')]}}));assert.match(w.A,/^two@ybl: Blacklisted\..* \| one@ybl: Previously reported\./)})
test('5,000 complaints against 30,000 older ones',()=>{
 const mine={},others={};for(let i=0;i<5000;i++)mine['A'+i]=['payment|p'+i%900+'@ybl','phone|+9190000'+(10000+i)];for(let i=0;i<900;i++)others['payment|p'+i+'@ybl']=Array.from({length:33},(_,j)=>other('Z'+i+'-'+j))
 const t=Date.now(),k=K.known({mine,others,watchlist:[]});assert.equal(Object.keys(k.of).length,5000);assert(Date.now()-t<3000,Date.now()-t+' ms')
})
// ---- A file with bad lines, on the page that works without the app ----
const H='id,district,language,story,payee,contact,role,date\n'
test('bad lines are left out and explained',()=>{
 const left=[],said=[],rows=K.parseCSV(H+'C1,Salem,English,Paid one@ybl,,,unknown,2026-12-20\nC2,,English,x,,,unknown,\n,Erode,English,x,,,unknown,\nC3,Theni,English,,,,unknown,\nC1,Salem,English,Paid one@ybl,,,unknown,2026-12-20\nC1,Madurai,English,Other,,,unknown,\nC4,Salem,English\nC5,Salem,English,ok,,,helper,someday\n',left,said)
 assert.deepEqual(rows.map(r=>[r.id,r.role,r.date]),[['C1','unknown','2026-12-20'],['C5','unknown','']]);assert.equal(said.length,2);assert.match(said[0],/role “.+” was read as unknown/);assert.match(said[1],/date “.+” was not understood/);assert.deepEqual(left.map(l=>l.row),[3,4,5,6,7,8]);assert.match(left[3].why,/same line as row 2/);assert.match(left[4].why,/other details/);assert.match(left[5].why,/3 boxes/);assert(left.every(l=>l.todo))
 assert.throws(()=>K.parseCSV(H+'C2,,English,x,,,unknown,\n',[]),/None of the 1 lines/);assert.throws(()=>K.parseCSV('a,b\n1,2',[]),/header/)
 assert.throws(()=>K.parseCSV(H+'C2,,English,x,,,unknown,\n'),/Check record 1/)
})
test('one payee in thousands of complaints stays small and keeps its numbers',()=>{
 const rows=Array.from({length:1500},(_,i)=>row('A'+i,'Paid gang@ybl for a job '+i,{payee:'gang@ybl',contact:i%10?'':'9000011111',role:i%10?'unknown':'reported'})),x=K.review(rows,{}),a=x.results[0]
 assert.equal(a.links.filter(l=>l.status==='candidate').length,K.MOST_LINKS);assert.deepEqual(a.linkCount,{peers:1499,excluded:0,strong:149});assert.equal(a.priority,'High');assert.equal(a.links[0].basis.length,2);assert.equal(x.campaigns.length,1);assert.equal(x.campaigns[0].complaints.length,1500);assert(JSON.stringify(x).length<2e7)
})
