// Tests for reading a web address, judging a site, the weights file, clues written in words and the officer's own marks.
// Run with: node core/tests/address.cjs
const test=require('node:test'),assert=require('node:assert/strict')
for(const f of ['engine','address','clues','campaigns'])require('../'+f+'.js')
const K=globalThis.Kaval,ids=u=>K.inspectAddress(u).signs.map(s=>s.id)
const page=(x={})=>({ok:true,status:200,title:'',text:'A page about gardens with quite a few plain words in it.',finalUrl:'https://one-shop.in/',hidden:[],asks:[],payments:[],phones:[],signs:[],marks:[],...x})
const site=(url,phone={},rest={})=>({url,views:{scanner:page({finalUrl:url}),phone:page({finalUrl:url,...phone})},result:{status:'same',flags:[],reasons:[],title:''},certificate:{ok:true},age:{on:'2010-01-01',days:5000},...rest})

test('real sites are known by their registered name, not by a word in the address',()=>{
 for(const u of ['https://www.onlinesbi.sbi/','https://sbi.bank.in/','https://en.wikipedia.org/wiki/Chennai','https://google.com','https://www.tn.gov.in/']){const j=K.judgeSite({url:u});assert.equal(j.verdict,'real',u);assert.equal(j.signs.length,0,u)}
 for(const u of ['https://sbi.bank.in.verify-login.top/','https://google.com.secure-pay.xyz/','https://onlinesbi-sbi.com/']){const j=K.judgeSite({url:u});assert.notEqual(j.verdict,'real',u);assert.ok(j.signs.length,u)}
})
test('common tricks in an address are named',()=>{
 for(const [u,id] of [['https://paypa1.com/','copycat'],['http://203.0.113.9/login','number'],['https://google.com@evil-login.xyz/','decoy'],['https://sbi-kyc-update.top/','borrowed'],['https://xn--80ak6aa92e.com/','alphabet'],['http://ramu-stores.in/','nolock']]){assert.ok(K.SIGN_LIST.some(s=>s.id===id),id+' is not a sign');assert.ok(ids(u).includes(id),u+' gave '+ids(u))}
})
test('ordinary names raise nothing',()=>{for(const u of ['https://theni-coffee.example/','https://www.thehindu.com/news/','https://github.com/','https://myschool.edu.in/admission','https://ramu-stores.in/'])assert.deepEqual(ids(u),[],u)})
test('nonsense is refused with a reason',()=>{assert.deepEqual(K.inspectAddress(''),{ok:false,why:''},'an empty box is not a mistake');for(const u of ['hello world','javascript:alert(1)','file:///c:/secret','https://','data:text/html,x','a..b.com','http://localhost/']){const a=K.inspectAddress(u);assert.equal(a.ok,false,u);assert.ok(a.why.length>5,u)}})
test('the parts shown on the screen add up to the address that was typed',()=>{for(const u of ['https://login.pay.google.com/a?b=1','http://user@evil.xyz/x','https://en.wikipedia.org/wiki/Chennai'])assert.equal(K.inspectAddress(u).parts.map(p=>p.text).join('').replace(/\/$/,''),u.replace(/\/$/,''))})

test('a harmless page is never called safe',()=>{const j=K.judgeSite(site('https://one-shop.in/'));assert.equal(j.verdict,'clear');assert.match(j.text,/not proof/i);assert.doesNotMatch(j.title+' '+j.text,/\bis safe\b(?<!that it is safe)/i)})
test('one page for a scanner and another for a person means stop',()=>{const j=K.judgeSite(site('https://one-shop.in/',{},{result:{status:'hiding',flags:[],reasons:['Only the phone was asked for: OTP.'],title:'This site is hiding something'},views:{scanner:page(),phone:page({asks:[{kind:'secret',label:'OTP'}]})}}));assert.equal(j.verdict,'stop')})
test('a site nobody could open is unknown or gone, never clear',()=>{
 const none={ok:false,error:'The site did not answer.'},j=K.judgeSite({url:'https://one-shop.in/',views:{scanner:none,phone:none},result:{status:'unknown',flags:[],reasons:[],title:'Could not compare'}});assert.ok(['unknown','gone'].includes(j.verdict),j.verdict)
})
test('an address alone is never called clear',()=>{for(const url of ['https://sbl-online.in/','https://bit.ly/3xYzAbC','https://one-shop.in/']){const j=K.judgeSite({url});assert.equal(j.verdict,'unknown',url);assert.ok(j.unknown.length)}assert.match(K.judgeSite({url:'https://bit.ly/3xYzAbC'}).text,/hides where it goes/);for(const url of ['https://www.tmb.in/','https://www.tnpdcl.org/en/'])assert.equal(K.judgeSite({url}).verdict,'real',url)})
test('an error page is listed as unknown, whatever else was found',()=>{for(const url of ['https://one-shop.in/','http://one-shop.in:8080/']){const j=K.judgeSite(site(url,{},{result:{status:'gone',flags:[],reasons:['Both visits got error 404.'],title:'The site did not answer'}}));assert.ok(!['clear','real'].includes(j.verdict));assert.ok(j.unknown.some(u=>/error/.test(u)),url)}})
test('what could not be checked is listed as unknown',()=>{const j=K.judgeSite(site('https://one-shop.in/',{},{age:{why:'The registry did not answer.'}}));assert.ok(j.unknown.length,'the missing age was not mentioned')})
test('a page that borrows a real name on another address is caught, and the real one is not',()=>{
 const sbi={title:'State Bank of India - Personal Banking',text:'State Bank of India. Log in with your user name.',asks:[{kind:'password',label:'Password'}]}
 assert.ok(K.judgeSite(site('https://quick-help-desk.in/',sbi)).signs.length,'nothing was said about the borrowed name');assert.equal(K.judgeSite(site('https://onlinesbi.sbi/',sbi)).verdict,'real')
})
test('a listed real name with a broken page still shows what is wrong',()=>{const j=K.judgeSite(site('https://google.com/',{},{certificate:{ok:false,why:'Its certificate has expired.'}}));assert.ok(j.signs.some(s=>/certificate/i.test(s.reason+s.label)))})

test('weights: every sign has one, the file can be read back, and mistakes are named',()=>{
 const first=K.parseWeights('').weights;for(const s of K.SIGN_LIST)assert.ok(first[s.id]>=1&&first[s.id]<=3,s.id);assert.ok(first.careful<=first.stop)
 const mine={...first,[K.SIGN_LIST[0].id]:0,stop:7};assert.deepEqual(K.parseWeights(K.weightsText(mine)).weights,mine)
 const bad=K.parseWeights(K.SIGN_LIST[0].id+': 9\nwhat: 2\n');assert.ok(bad.wrong.length>=2);assert.equal(bad.weights[K.SIGN_LIST[0].id],first[K.SIGN_LIST[0].id])
})
test('weights change the answer, and a sign set to ignore is gone',()=>{
 const url='https://sbi-kyc-update.top/',first=K.parseWeights('').weights,a=K.judgeSite({url},first),zero=Object.fromEntries(Object.entries(first).map(([k,v])=>[k,k==='stop'||k==='careful'?v:0]))
 assert.ok(['stop','careful'].includes(a.verdict));assert.equal(K.judgeSite({url},zero).signs.length,0)
})

const row=(id,story,x={})=>({id,district:'Salem',language:'English',story,payee:'',contact:'',role:'unknown',...x}),spoken=t=>K.spokenClues(t).map(c=>c.kind+' '+c.value)
test('Tamil digits written together are offered as a phone number',()=>{for(const t of ['௯௦௦௦௦௮௪௪௪௪ என்ற எண்ணில் பேசினார்.','எண் ௯௦௦௦௦ ௮௪௪௪௪ தான்'])assert.deepEqual(spoken(t),['phone +919000084444'],t);assert.match(K.spokenClues('௯௦௦௦௦௮௪௪௪௪')[0].reason,/Tamil digits/);for(const t of ['௧௫ ஆயிரம் ரூபாய்','வழக்கு எண் ௧௨௩௪௫௬௭௮௯௦௧௨','Order 90000 84444 1234'])assert.deepEqual(spoken(t),[],t)})
test('numbers, payment IDs and sites written in words are read in three languages',()=>{
 for(const [t,want] of [
  ['Call nine zero zero zero zero zero one one zero one now','phone +919000001101'],
  ['double nine zero zero zero triple one two three','phone +919900011123'],
  ['kadan dot clear at axl ku potten','upi kadan.clear@axl'],
  ['pay kurinji.hr at the rate okicici','upi kurinji.hr@okicici'],
  ['neithal-lnvest dot example la login panninen','domain neithal-lnvest.example'],
  ['ஒன்பது பூஜ்யம் பூஜ்யம் பூஜ்யம் பூஜ்யம் பூஜ்யம் ஒன்று ஒன்று பூஜ்யம் ஒன்று','phone +919000001101']])assert.deepEqual(spoken(t),[want],t)
})
test('ordinary sentences are not mistaken for clues',()=>{for(const t of ['I paid at SBI on Monday','He called me two or three times','Meet me at one or two','Oru naal rendu per vandhanga'])assert.deepEqual(spoken(t),[],t)})
test('a clue written in words joins complaints only after an officer confirms it',()=>{
 const rows=[row('A','Paid kadan.clear@axl for the loan.'),row('B','kadan dot clear at axl ku potten.')],before=K.review(rows,{});assert.equal(before.campaigns.length,0)
 const f=before.results[1].findings.find(f=>f.spoken),mark=state=>({B:{[K.findingKey(f)]:{state,kind:f.kind,value:f.value,start:f.start,end:f.end,reason:'x'}}})
 assert.equal(K.review(rows,{marks:mark('confirmed')}).campaigns.length,1);assert.equal(K.review(rows,{marks:mark('rejected')}).campaigns.length,0)
})
test('a rejected clue stops joining, and a corrected one joins the right group',()=>{
 const rows=[row('A','Paid one@ybl.'),row('B','Paid one@ybl.'),row('C','Paid two@ybl.')],r=K.review(rows,{}).results[1],f=r.findings.find(f=>f.kind==='upi'),k=K.findingKey(f),put=m=>K.review(rows,{marks:{B:{[k]:{kind:'upi',start:f.start,end:f.end,...m}}}}).campaigns.map(c=>c.complaints.join())
 assert.deepEqual(put({state:'rejected',value:f.value,reason:'Not theirs'}),[]);assert.deepEqual(put({state:'edited',value:'two@ybl',was:'one@ybl'}),['B,C'])
})
test('what the rules cannot read is not turned into a clue',()=>{assert.equal(K.readClue('phone','hello'),null);assert.equal(K.readClue('payment','not an id'),null);assert.equal(K.readClue('site','just words'),null);assert.equal(K.readClue('phone','90000 01101').value,'+919000001101')})
test('the results table has one line for every complaint and no formulas',()=>{
 const a=K.review([row('=HYPERLINK("x")','+cmd|calc'),row('B','Paid one@ybl.')],{}),t=K.resultRows(a.results,a.campaigns,{},{});assert.equal(t.rows.length,2);assert.equal(t.rows[0].length,t.head.length)
})
