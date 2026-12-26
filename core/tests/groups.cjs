// Tests for groups, warning signs, trends and the notice gate. Run with: node core/tests/groups.cjs
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
for(const f of ['engine','address','clues','campaigns','gate','qr','risk'])require('../'+f+'.js')
const K=globalThis.Kaval,file=n=>fs.readFileSync(path.join(__dirname,'../../qa',n),'utf8')
let n=0
const row=(story,extra={})=>({id:'T-'+String(++n).padStart(3,'0'),district:'Salem',language:'English',story,payee:'',contact:'',role:'unknown',...extra})
const go=(rows,marks)=>K.review(rows,{demoWatchlist:true,marks}),sets=r=>r.campaigns.map(c=>[...c.complaints].sort())

test('one strong clue joins two complaints',()=>{
 const a=row('Paid through one@ybl.'),b=row('He gave one@ybl for the fee.'),c=row('Paid through two@ybl.')
 const r=go([a,b,c]);assert.deepEqual(sets(r),[[a.id,b.id]]);assert.equal(r.results.find(x=>x.id===c.id).campaign,undefined)
 assert.equal(r.campaigns[0].keys[0].type,'payment')
})
test('an account number joins with and without its branch code',()=>{
 const r=go([row('Sent to a/c 123456789012 IFSC SBIN0001234.'),row('Paid into account number 1234 5678 9012.')]);assert.equal(r.campaigns.length,1);assert.equal(r.campaigns[0].keys[0].value,'123456789012')
 assert.equal(go([row('Sent to a/c 123456789012 IFSC SBIN0001234.'),row('Sent to a/c 123456789012 IFSC HDFC0004321.')]).campaigns.length,0,'two banks can use the same number')
})
test('an officer can take out a clue, a pair or one complaint',()=>{
 const cuts=(rows,cuts)=>K.review(rows,{demoWatchlist:true,cuts}),by={reason:'It is the xerox shop',by:'Officer A'}
 const a=row('Paid through one@ybl.'),b=row('He gave one@ybl for the fee.'),c=row('Money went to one@ybl again.')
 let r=cuts([a,b,c],[{what:'clue',a:'payment|one@ybl',b:'',...by}]);assert.equal(r.campaigns.length,0);assert.deepEqual(r.notJoined[0].ids,[a.id,b.id,c.id]);assert.equal(r.notJoined[0].kind,'officer');assert.match(r.notJoined[0].reason,/one@ybl was taken out as a link\. Officer A: It is the xerox shop/)
 r=cuts([a,b,c],[{what:'out',a:b.id,b:'',...by}]);assert.deepEqual(sets(r),[[a.id,c.id]]);assert(r.notJoined.some(n=>n.kind==='officer'&&n.ids[0]===b.id))
 const x=row('Lost ₹4,770 to a trading man at neithal-lnvest.example yesterday'),y=row('She sent ₹4,770 to nelthal-invest.example for trading today'),with2=cuts([x,y],[]);if(with2.campaigns.length&&!with2.campaigns[0].keys.length){const z=cuts([x,y],[{what:'pair',a:y.id,b:x.id,...by}]);assert.equal(z.campaigns.length,0);assert.equal(z.notJoined[0].kind,'officer')}else assert.fail('the pair for this test must rest on two weaker clues: '+JSON.stringify(with2.campaigns.map(c=>c.keys)))
 assert.equal(JSON.stringify(cuts([a,b,c],[]).campaigns),JSON.stringify(go([a,b,c]).campaigns))
})
test('the same number written four ways is one clue',()=>{
 const r=go(['+91 90000 12345','09000012345','90000-12345','9000012345'].map(p=>row('Caller used '+p+'.')));assert.equal(r.campaigns.length,1);assert.equal(r.campaigns[0].complaints.length,4)
})
test("a complainant's own number never joins",()=>{
 const r=go([row('My number is 90000 12345. I lost money.'),row('Caller used 90000 12345.')]);assert.equal(r.campaigns.length,0)
})
test('a support contact never joins and the reason is kept',()=>{
 const r=go([row('Lost money online today.',{contact:'9000012345',role:'support'}),row('Someone rang me at night.',{contact:'9000012345',role:'reported'})]);assert.equal(r.campaigns.length,0);assert.equal(r.notJoined[0].kind,'role')
})
test('one weak clue is not enough',()=>{const r=go([row('A shop took ₹4,770 for a saree.'),row('Recruiter wanted ₹4,770 for the interview.')]);assert.equal(r.campaigns.length,0);assert.equal(r.notJoined[0].kind,'one-weak')})
test('wording and amount come from one script, so they count once',()=>{
 const s='Trading teacher promised huge monthly income, then blocked everyone after collecting ₹7,770 yesterday evening';assert.equal(go([row(s),row(s)]).campaigns.length,0)
})
test('two independent weak clues join',()=>{
 const s=a=>'Opened '+a+' because their trading teacher promised huge monthly income, collected ₹7,770 yesterday evening';const r=go([row(s('neithal-lnvest.example')),row(s('neithal-invst.example'))])
 assert.equal(r.campaigns.length,1);assert.ok(r.campaigns[0].weakLinks.length)
})
test('a service used by many kinds of scam does not join them',()=>{
 const r=go([row('Trading profit fee to gate@ybl.'),row('Job interview fee to gate@ybl.'),row('Loan EMI fee to gate@ybl.')]);assert.equal(r.campaigns.length,0);assert.equal(r.notJoined[0].kind,'common')
})
test('a genuine site never joins complaints',()=>assert.equal(go([row('I use marudham-bank.example.'),row('My bank is marudham-bank.example.')]).campaigns.length,0))
for(const name of ['demo','batch-30','batch-500'])test('groups match the answer sheet for '+name,()=>{
 const rows=K.parseCSV(file(name+'.csv')),truth=JSON.parse(file(name+'.truth.json')),of=truth.groups||truth.campaigns||truth
 const map={};const add=(g,ids)=>ids.forEach(id=>map[id]=g)
 if(Array.isArray(of))of.forEach((g,i)=>add(i,g.ids||g));else for(const [k,v] of Object.entries(of))Array.isArray(v)?add(k,v):typeof v==='string'&&v&&(map[k]=v)
 assert.ok(Object.keys(map).length>5,'answer sheet not understood')
 // A clue written in words joins nothing until an officer confirms it. The answer sheet is about what is true, so confirm those first.
 const first=go(rows),marks={},spoken=first.results.filter(r=>r.findings.some(f=>f.spoken));assert.equal(spoken.length,name==='demo'?1:0)
 for(const r of spoken){assert.ok(!first.campaigns.some(c=>c.complaints.includes(r.id)),r.id+' joined before anyone confirmed it');marks[r.id]={};for(const f of r.findings)if(f.spoken)marks[r.id][K.findingKey(f)]={state:'confirmed',kind:f.kind,value:f.value,start:f.start,end:f.end}}
 const got={};for(const c of go(rows,marks).campaigns)c.complaints.forEach(id=>got[id]=c.id)
 let wrong=0,missed=0
 for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){const a=rows[i].id,b=rows[j].id,same=map[a]!==undefined&&map[a]===map[b],joined=got[a]!==undefined&&got[a]===got[b];if(same&&!joined)missed++;if(!same&&joined)wrong++}
 assert.deepEqual({wrong,missed},{wrong:0,missed:0})
})
test('the order of complaints does not change the groups',()=>{const rows=K.parseCSV(file('demo.csv')),sort=r=>sets(r).sort((a,b)=>a[0]<b[0]?-1:1);assert.deepEqual(sort(go(rows)),sort(go([...rows].reverse())))})

test('warning signs quote the exact words',()=>{
 const s='To withdraw my profit I must pay a tax. They asked for my OTP and AnyDesk within 10 minutes.',r=go([row(s)]).results[0]
 assert.deepEqual(r.signs.map(x=>x.id).sort(),['asks-secret','pay-to-withdraw','pressure','remote-app']);for(const x of r.signs)assert.ok(x.reason.includes(s.slice(x.start,x.end)))
})
test('a bank saying it never asks for a PIN is not a warning',()=>assert.deepEqual(go([row('The bank never asks for my UPI PIN.')]).results[0].signs,[]))
test('no signs is an empty list, never a clean label',()=>{const r=go([row('Hello.')]).results[0];assert.deepEqual(r.signs,[]);assert.ok(!('safe' in r)&&!('score' in r))})
test('the broker check accepts only @valid IDs',()=>{
 const id=s=>go([row(s)]).results[0].signs.some(x=>x.id==='sebi-upi');assert.equal(id('SEBI broker asked me to pay desk@ybl.'),true);assert.equal(id('SEBI broker asked me to pay abc.brk@validhdfc.'),false);assert.equal(id('A shop asked me to pay desk@ybl.'),false)
})

const dated=(t,day,k)=>Array.from({length:k},()=>row(t,{date:'2026-12-'+String(day).padStart(2,'0')}))
test('a trend needs two full weeks',()=>{assert.equal(go([row('Job fee.')]).trend.status,'unknown');assert.equal(go(dated('Job fee.',10,6)).trend.status,'unknown')})
test('small changes are not called a rise',()=>{
 const t=go([...dated('Job offer fee.',1,5),...dated('Job offer fee.',14,7),...dated('Loan EMI.',2,1),...dated('Loan EMI.',12,3),...dated('Trading profit.',3,2),...dated('Trading profit.',13,9)]).trend,s=Object.fromEntries(t.types.map(x=>[x.id,x.status]))
 assert.deepEqual(s,{job:'steady',loan:'few',investment:'rising'})
})

const NOW='2026-12-22T12:00:00Z'
const draft={url:'https://neithal-lnvest.example/login',ground:K.GROUNDS[1],rank:'Deputy Inspector General',reviewer:'A',approver:'B',reference:'EX/1/26'}
const facts={now:NOW,decision:'Flagged',complaintId:'T',sites:['neithal-lnvest.example'],watchlist:K.demoWatchlist,capture:{at:'2026-12-22T10:00:00Z',live:true}}
const bad=(d,f={})=>K.checkNotice({...draft,...d},{...facts,...f}).items.filter(i=>i.status!=='pass').map(i=>i.id)
test('a complete notice passes',()=>{assert.deepEqual(bad({}),[]);assert.equal(K.checkNotice(draft,facts).ready,true)})
for(const [name,d,f,want] of [
 ['a whole site',{url:'https://neithal-lnvest.example'},{},['url']],['no address',{url:''},{},['url','innocent','complaint']],['a script address',{url:'javascript:alert(1)'},{},['url','innocent','complaint']],
 ['a hidden login name',{url:'https://good.example@neithal-lnvest.example/x'},{},['url','innocent','complaint']],
 ['the genuine site',{url:'https://www.neithal-invest.example/login'},{sites:['neithal-invest.example']},['innocent']],['a whole platform',{url:'https://t.me/'},{sites:['t.me']},['innocent']],
 ['a site not in the complaint',{url:'https://other.example/a'},{},['complaint']],['an old check',{},{capture:{at:'2026-12-21T11:59:00Z',live:true}},['fresh']],['a check from the future',{},{capture:{at:'2026-12-23T00:00:00Z',live:true}},['fresh']],
 ['no check',{},{capture:null},['fresh','live']],['a dead site',{},{capture:{at:NOW,live:false}},['live']],['a junior rank',{rank:'Superintendent'},{},['rank']],['the same person twice',{reviewer:' b '},{},['people']],
 ['a made-up reason',{ground:'Because'},{},['ground']],['no file number',{reference:'x'},{},['reference']],['a dismissed complaint',{},{decision:'Dismissed'},['decision']]])
 test('the notice is stopped by '+name,()=>assert.deepEqual(bad(d,f),want))
test('hostile text cannot make the rules slow',()=>{const t=Date.now();for(const s of ['release '.repeat(9000),'fee '.repeat(15000),'9'.repeat(60000),'withdraw'+' a'.repeat(30000)])go([row(s)]);assert.ok(Date.now()-t<3000,Date.now()-t+' ms')})
test('no rule gets out of hand on very long text',()=>{
 const csv=s=>'id,district,language,story,payee,contact,role\nT,Salem,,'+s+',,,unknown',limit=20000
 for(const u of ['9','t.me/','pay wa.me/','a@a.com/','x.com','x.com:9']){
  const s=u.repeat(limit/u.length|0),t=Date.now();go(K.parseCSV(csv(s)));assert.ok(Date.now()-t<1500,u+' '+(Date.now()-t)+' ms')
  assert.throws(()=>K.parseCSV(csv(u.repeat(limit/u.length+1|0)+u)),/Row 2 .*20,000/)
 }
 const t=Date.now();go([row('9'.repeat(400000)),row('t.me/'.repeat(80000))]);assert.ok(Date.now()-t<3000,'digits and links '+(Date.now()-t)+' ms')
})
test('a site named inside a link does not shift the highlights after it',()=>{
 const s='Opened shop.example/pay.example/x then called 90000 01101 and paid ravi@ybl on @abcde12 telegram'
 const got=go([row(s)]).results[0].findings.map(f=>[f.kind,s.slice(f.start,f.end)])
 assert.deepEqual(got,[['domain','shop.example'],['url','shop.example/pay.example/x'],['phone','90000 01101'],['upi','ravi@ybl'],['telegram','@abcde12']])
})
test('a number that is not working is not a job offer',()=>{
 for(const [s,want] of [['90001 13242 எண் இப்போது வேலை செய்யவில்லை.','unknown'],['வீட்டு முன்பணம் அனுப்பினேன். எண் வேலை செய்யாது','unknown'],['வேலை வாங்கித் தருவதாக சொன்னார்கள்','job'],['வீட்டில் இருந்து வேலை செய்ய அழைத்தார்கள்','job'],['வேலை தருவதாக பேசினார்கள். எண் வேலை செய்யவில்லை','job']])assert.equal(go([row(s)]).results[0].type.id,want,s)
})
test('percentages are still read as a promise of profit',()=>{
 for(const [s,want] of [['30% weekly',true],['gave 12 % profit',true],['1000% returns',true],['30% discount',false]])assert.equal(go([row(s)]).results[0].signs.some(x=>/sure profit/i.test(x.label)),want,s)
})
