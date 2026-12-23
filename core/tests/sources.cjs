// Tests places, reply files, disagreements, the clue table and package rules. Run: node core/tests/sources.cjs
const fs=require('fs'),path=require('path'),assert=require('assert')
for(const f of ['engine','campaigns','places','sources','gate'])require('../'+f+'.js')
const K=globalThis.Kaval,H=['id','district','language','story','payee','contact','role','date']
const set=rows=>K.review(rows.map((r,i)=>Object.assign({id:'C'+(i+1),district:'Salem',language:'',story:'',payee:'',contact:'',role:'unknown',date:''},r)),{demoWatchlist:true})
const bank=(...rows)=>K.readSource('bank',[['Payment ID','Status','Opened on','Closed on','Branch district','Reply number','Reply date'],...rows]).records
const find=(input,rule)=>K.disagreements(input).filter(d=>d.rule===rule)
let ok=0,bad=0
const test=(name,f)=>{try{f();ok++;console.log('PASS ',name)}catch(x){bad++;console.log('FAIL ',name,'\n     ',String(x.message).slice(0,500),(x.stack.split('\n').find(l=>/sources\.cjs:\d+/.test(l))||'').trim())}}

test('district names in many spellings',()=>{
 for(const [say,want] of [['Trichy','Tiruchirappalli'],['  THE   NILGIRIS ','Nilgiris'],['Ooty','Nilgiris'],['Kanyakumari Dist.','Kanniyakumari'],['tuticorin district','Thoothukudi'],['சென்னை','Chennai'],['மதுரை மாவட்டம்','Madurai'],['Salem City','Salem']])assert.equal(K.placeOf(say),want,say)
 for(const say of ['','Bengaluru','Salam','Madurai Salem','constructor','__proto__',null,undefined,12])assert.equal(K.placeOf(say),'',String(say))
 assert.equal(Object.keys(K.PLACE).length,38);for(const [d,[lon,lat]] of Object.entries(K.PLACE)){assert(lon>76&&lon<80.6&&lat>8&&lat<13.6,d);assert.equal(K.placeOf(d),d)}
})
test('the map counts every complaint once',()=>{
 const r=set([{district:'Trichy',story:'Paid one@ybl',date:'2026-12-01'},{district:'Tiruchirappalli',story:'Paid one@ybl',date:'2026-12-05'},{district:'Atlantis',story:'x'},{district:'Madurai',story:'Paid one@ybl'}]).results,p=K.places(r)
 assert.equal(p.total,4);assert.equal(p.districts.reduce((n,d)=>n+d.count,0)+p.unknown.reduce((n,u)=>n+u.ids.length,0),4);assert.equal(p.districts[0].name,'Tiruchirappalli');assert.equal(p.districts[0].count,2);assert.equal(p.unknown[0].name,'Atlantis')
 const late=K.places(r,{from:'2026-12-02'});assert.equal(late.total,1);assert.equal(late.noDate,2,'complaints with no date must be counted as left out')
 assert.equal(p.pairs.length,1);assert.deepEqual([p.pairs[0].a,p.pairs[0].b].sort(),['Madurai','Tiruchirappalli'])
})
test('a reply file explains every line it leaves out',()=>{
 const x=K.readSource('bank',[['State Bank of Practice','',''],['UPI ID','Account status','Letter no','Dated'],['ab.shop@ybl','ACTIVE','L1','19/12/2026'],['','Active','L2','2026-12-19'],['cd.shop@ybl','Weird','L3','19-12-26'],['ef.shop@ybl','Active','','2026-12-19'],['gh.shop@ybl','Active','L5','31/02/2026'],['ab.shop@ybl','active','L1','2026-12-19']])
 assert.equal(x.records.length,2);assert.equal(x.left,4);assert.equal(x.records.length+x.left,6);assert.equal(x.records[0].on,'2026-12-19');assert.equal(x.records[1].state,'unknown');assert.equal(x.records[1].on,'2026-12-19')
 assert.throws(()=>K.readSource('bank',[['a','b']]),/needs these columns/);assert.throws(()=>K.readSource('nope',[]),/does not know/);assert.throws(()=>K.readSource('bank',[['Payment ID','Status','Reply number','Reply date']]),/no lines/)
 const evil=K.readSource('sites',[['Site','Listed as','Entry number','Date'],['HTTPS://WWW.Bad.example/login?x=1','reported','<b>1</b>','2026-12-19'],['constructor','reported','2','2026-12-19']]);assert.equal(evil.records[0].value,'bad.example');assert.equal(evil.left,1)
 for(const w of ['constructor','toString','__proto__'])assert.equal(K.readSource('bank',[['Payment ID','Status','Reply number','Reply date'],['ab.shop@ybl',w,'L','2026-12-19']]).records[0].state,'unknown',w)
})
test('dates that cannot both be true',()=>{
 const results=set([{story:'Paid ab.shop@ybl',date:'2026-12-10'},{story:'Paid ab.shop@ybl',date:'2026-12-20'}]).results,go=(...r)=>({results,records:bank(...r)})
 assert.equal(find(go(['ab.shop@ybl','Active','2026-12-10','','','R','2026-12-21']),'time-start').length,0,'the same day is not a clash')
 const early=find(go(['ab.shop@ybl','Active','2026-12-11','','','R','2026-12-21']),'time-start');assert.deepEqual(early[0].complaints,['C1'])
 const late=find(go(['ab.shop@ybl','Closed','2026-01-01','2026-12-19','','R','2026-12-21']),'time-end');assert.deepEqual(late[0].complaints,['C2']);assert(!/sure|guilty|definitely/i.test(late[0].reason))
})
test('only the newest reply from one source counts',()=>{
 const results=set([{story:'Paid ab.shop@ybl'}]).results,records=bank(['ab.shop@ybl','Active','','','','R1','2026-12-01'],['ab.shop@ybl','Frozen','','','','R2','2026-12-20'])
 assert.equal(find({results,records},'state').length,0,'an account that was active and is now frozen is not a contradiction')
})
test('KAVAL never names a winner',()=>{
 const text=fs.readFileSync(path.join(__dirname,'../../qa/demo.csv'),'utf8'),r=K.review(K.parseCSV(text),{demoWatchlist:true}),records=['bank','telecom','sites'].flatMap(s=>K.readSource(s,fs.readFileSync(path.join(__dirname,'../../qa/sources',s+'.csv'),'utf8').trim().split(/\r?\n/).map(l=>l.split(','))).records)
 const all=K.disagreements({results:r.results,records,watchlist:K.demoWatchlist});assert(all.length>=9)
 for(const d of all){assert(d.claims.length>=2,d.id);assert(d.next&&d.reason);assert.equal(d.state,'open');assert(!('winner' in d)&&!('trust' in d));assert.equal(new Set(d.claims.map(c=>c.source)).size,d.claims.length,'two claims in '+d.id+' look the same')}
 assert.equal(new Set(all.map(d=>d.id)).size,all.length,'two disagreements share one id')
 // The order of the files must not change anything.
 const other=K.disagreements({results:r.results,records:[...records].reverse(),watchlist:K.demoWatchlist});assert.deepEqual(other.map(d=>[d.id,d.basis]).sort(),all.map(d=>[d.id,d.basis]).sort())
})
test('a settled disagreement opens again when a fact changes',()=>{
 const results=set([{story:'Paid ab.shop@ybl'}]).results,records=bank(['ab.shop@ybl','Active','','','Salem','R1','2026-12-01'],['ab.shop@ybl','Active','','','Erode','R2','2026-12-02']),d=find({results,records},'place')[0],settled={[d.id]:{basis:d.basis,trust:d.claims[0].source}}
 assert.equal(find({results,records,settled},'place')[0].state,'settled');assert.equal(find({results,records:[...records,...bank(['ab.shop@ybl','Active','','','Karur','R3','2026-12-03'])],settled},'place')[0].state,'changed')
})
test('one look-up is not enough',()=>{
 const results=set([{story:'Paid ab.shop@ybl at bad-shop.example'}]).results,c={id:'I',kind:'payment',value:'ab.shop@ybl',state:'waiting',outcome:'found',ref:'X',at:'2026-12-20T00:00:00Z',by:'A',byId:'1'},t=checks=>K.clueTable({results,checks,now:'2026-12-21T00:00:00Z'}).find(x=>x.kind==='payment')
 assert.equal(t([c]).i4c.state,'not checked');assert.equal(JSON.stringify(t([c])).includes('found'),false,'the first answer leaked');assert.equal(t([{...c,state:'confirmed',second:{by:'B',at:c.at}}]).i4c.outcome,'found')
 assert.equal(K.clueTable({results,checks:[{...c,state:'confirmed',at:'2026-12-01T00:00:00Z'}],now:'2026-12-21T00:00:00Z'}).find(x=>x.kind==='payment').i4c.old,true)
})
test("a complainant's own number is never listed as a clue",()=>{
 const r=set([{story:'My number is 90000 07777. I paid ab.shop@ybl. They called from 90000 08888.',contact:'90000 07777',role:'victim'}]).results[0],v=K.cluesOf(r).map(c=>c.value);assert(!v.includes('+919000007777'),v.join());assert(v.includes('ab.shop@ybl'))
 for(const d of ['clues','hidden'])assert(!JSON.stringify(K.shareable(r,d)).replace(/\D/g,'').includes('9000007777'),d);assert(JSON.stringify(K.shareable(r,'full')).includes('90000 07777'))
})
test('a package needs every check',()=>{
 const good={purpose:K.PURPOSES[0],unit:'Unit 7',detail:'clues',maker:'A',approver:'B'},facts={complaints:3,flagged:2,dismissed:1,waiting:0,disagreements:[]},left=(d,f)=>K.checkPackage({...good,...d},{...facts,...f}).items.filter(i=>i.status!=='pass').map(i=>i.id).join()
 assert.equal(left(),'');assert.equal(left({purpose:'x'}),'purpose');assert.equal(left({unit:'  '}),'unit');assert.equal(left({detail:'full'}),'details');assert.equal(left({detail:'full',why:'Court asked for it'}),'');assert.equal(left({approver:' a '}),'people');assert.equal(left({},{waiting:1}),'decision');assert.equal(left({},{flagged:0,dismissed:3}),'decision');assert.equal(left({},{complaints:0,flagged:0,dismissed:0}),'subject,decision')
 assert.equal(left({},{disagreements:[{level:'stop',state:'open',subject:{value:'x'}}]}),'sources');assert.equal(left({},{disagreements:[{level:'stop',state:'changed',subject:{value:'x'}}]}),'sources');assert.equal(left({},{disagreements:[{level:'stop',state:'settled',subject:{value:'x'}},{level:'check',state:'open',subject:{value:'x'}}]}),'');assert.equal(left({},{disagreements:undefined}),'sources','unknown must not pass')
})
test('the practice register never says it is I4C or that a clue is safe',()=>{
 for(const q of ['neithal.pay1@ybl','nobody@ybl','','<b>','constructor','90000 01102']){const r=K.practiceRegister(q);assert(['found','not found','bad'].includes(r.status),q);assert(!/safe|I4C/i.test(JSON.stringify(r)))}
 assert.equal(K.practiceRegister('constructor').status,'bad');assert.equal(K.practiceRegister('90000 01102').status,'found')
})
console.log(ok+' passed, '+bad+' failed');process.exit(bad?1:0)
