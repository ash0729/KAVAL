// Tests the red flags, the percentage, payments, website kinds, links, changes and the settings file. Run: node core/tests/risk.cjs
const assert=require('assert')
global.window=global
for(const f of ['engine','campaigns','address','clues','places','sources','gate','qr','risk','profile'])require('../'+f+'.js')
require('../../ui/recorded.js')
const K=globalThis.Kaval,copy=x=>JSON.parse(JSON.stringify(x)),rec=h=>copy(RECORDED.captures.find(c=>c.host===h))
const table=(caps,more={})=>K.siteTable({sites:caps.map(c=>({host:c.host,capture:c.views?c:undefined,past:[],complaints:[],internal:[],...c.with})),...more})
const one=(c,more)=>table([c],more).sites[0],yes=p=>p.flags.filter(f=>f.state==='yes').map(f=>f.id)
// An honest shop whose page can be given other words, payment details or connections.
const shop=(text,change={})=>{const c=rec('theni-coffee.example');c.host='kovai-looms.example';c.url='https://kovai-looms.example/';for(const v of Object.values(c.views)){v.text=text;v.title='Kovai Looms';v.finalUrl=c.url;v.fields=[];v.hidden=[];Object.assign(v,copy(change))}delete c.judged;return c}
let ok=0,bad=0
const test=(name,f)=>{try{f();ok++;console.log('PASS ',name)}catch(x){bad++;console.log('FAIL ',name,'\n     ',String(x.message).slice(0,700),(x.stack.split('\n').find(l=>/risk\.cjs:\d+/.test(l))||'').trim())}}

test('the percentage can be worked out by hand',()=>{
 const w={...K.firstRisk().weights};for(const c of RECORDED.captures){const p=one(copy(c)),y=p.flags.filter(f=>f.state==='yes'),n=p.flags.filter(f=>f.state==='no'),sum=a=>a.reduce((t,f)=>t+f.weight,0);assert.equal(p.count,y.length);assert.equal(p.checks,y.length+n.length);assert.equal(p.points,sum(y));assert.equal(p.most,sum([...y,...n]));if(p.level!=='unknown')assert.equal(p.percent,Math.round(100*sum(y)/sum([...y,...n])));assert(p.flags.every(f=>f.reason),'a check gives no reason');assert.equal(p.flags.length,45)}
 assert.equal(Object.keys(w).length,45)
})
test('what could not be checked is never counted as clean',()=>{
 const c=rec('theni-coffee.example');delete c.about;delete c.age;const before=one(rec('theni-coffee.example')),p=one(c);assert(p.unknown>before.unknown);assert(p.checks<before.checks);assert.equal(p.flags.find(f=>f.id==='new-domain').state,'unknown')
 const shut=one(rec('quickprofit-desk.example'));assert(shut.unknown>10);assert(!shut.flags.some(f=>f.part==='content'&&f.state==='no'&&f.id==='asks-secret'))
 const never=K.siteTable({sites:[{host:'nobody-knows.example',past:[],complaints:[{id:'A',type:'other',typeLabel:'Other'}],internal:[]}]}).sites[0];assert.equal(never.percent,null);assert.equal(never.level,'unknown');assert.equal(never.opened,false)
})
test('honest practice sites stay low and scams do not',()=>{
 for(const h of ['marudham-bank','theni-coffee','cyber-safety']){const p=one(rec(h+'.example'));assert.equal(p.level,'low',h);assert.equal(p.count,0,h+' '+yes(p))}
 for(const h of ['neithal-lnvest','marudham-bank-kyc','kurinji-j0bs','vaigai-gold','mullai-sarees'])assert(['high','critical'].includes(one(rec(h+'.example')).level),h)
})
test('a page the officer can never see is not worse than high',()=>{
 const p=table([{host:'neithal-lnvest.example',with:{complaints:Array.from({length:9},(_,i)=>({id:'C'+i,type:'investment',typeLabel:'Investment'}))}}],{records:[]}).sites[0];assert.notEqual(p.level,'critical');assert.equal(p.opened,false)
})
test('an officer can throw out one flag, and the count follows',()=>{
 const c=rec('thamirai-store.example'),p=one(c),q=one({...c,with:{review:{answer:'accepted',type:'shop',flags:{'unreal-offer':'rejected'},capture:c.id,by:'A',at:'2026-12-20T00:00:00Z'}}});assert(yes(p).includes('unreal-offer'));assert.equal(q.count,p.count-1);assert.equal(q.checks,p.checks);assert(q.percent<p.percent);assert.equal(q.checked,'Confirmed');assert.equal(q.saidType.id,'shop')
 const g=one({...c,with:{review:{answer:'benign',type:'genuine',flags:{},capture:c.id,by:'A',at:'2026-12-20T00:00:00Z'}}});assert.equal(g.checked,'Rejected');assert.equal(g.action.id,'Other')
})
test('the settings file is read back exactly, and wrong lines are named',()=>{
 const s=K.firstRisk();s.weights['two-faces']=1;s.levels.high=30;s.flags.push({name:'Release fee',weight:3,words:['release fee','unlock charge']});s.types.push({name:'Fake temple site',words:['temple','darshan']});s.gateways.push({name:'Good Pay',hosts:['goodpay.example']});s.barred.push({name:'Bad Pay',hosts:['badpay.example','badpay2.example']})
 const {wrong,...r}=K.parseRisk(K.riskText(s));assert.deepEqual(wrong,[]);assert.deepEqual(r,s)
 const t=K.parseRisk('two-faces: 9\nhigh: 0\nnonsense\nflag: X | 3\nflag: Fine | 2 | word one\n# a comment\nnot approved: Bad | nothing\nmedium: 20');assert.deepEqual(t.wrong,[1,2,3,4,7]);assert.equal(t.weights['two-faces'],3);assert.equal(t.levels.medium,20);assert.equal(t.flags.length,1)
 assert.deepEqual(K.parseRisk('').wrong,[]);assert.deepEqual(K.parseRisk('__proto__: 1\nconstructor: 2').wrong,[1,2])
})
test('the office can leave a check out and add its own',()=>{
 const set=K.firstRisk();set.weights['personal-account']=0;set.flags.push({name:'Lucky number',weight:3,words:['lucky number']});const p=one(shop('Pay for your lucky number to ravi@ybl today.',{payments:['ravi@ybl']}),{settings:set});assert(!p.flags.some(f=>f.id==='personal-account'));assert(yes(p).includes('own-lucky-number'));assert(p.flags.find(f=>f.id==='own-lucky-number').own)
 set.types.push({name:'Fake temple site',words:['darshan ticket']});set.levels.medium=10;const q=one(shop('Book your darshan ticket now. Send the code of a gift card. Pay within 10 minutes to ravi@ybl or meena@okaxis.',{payments:['ravi@ybl','meena@okaxis']}),{settings:set});assert.equal(q.type.label,'Fake temple site')
})
test('payment companies are known, unknown or not approved',()=>{
 const say=(h,set)=>one(shop('Buy silk sarees. Pay online.',{pays:[],frames:[h],scripts:[]}),set&&{settings:set}).payment
 assert.equal(say('checkout.razorpay.com').gateway,'Identified');assert.equal(say('checkout.razorpay.com').gatewayName,'Razorpay')
 const set=K.firstRisk();set.barred.push({name:'Bad Pay',hosts:['badpay.example']});const p=one(shop('Buy silk sarees. Pay online.',{frames:['pay.badpay.example']}),{settings:set});assert.equal(p.payment.unauthorised,'Yes');assert(yes(p).includes('unapproved-gateway'))
 assert.notEqual(say('checkout.razorpay.com.evil.example').gatewayName,'Razorpay')
})
test('gift cards, coins and bank accounts are seen as payment',()=>{
 const x=K.moneyIds('Send to 0x52908400098527886E0F7030069857D2E4169EE7 or to account number 123456789012, IFSC SBIN0001234.');assert.deepEqual(x.map(i=>i.kind).sort(),['account','crypto'])
 const p=one(shop('Send the code of a gift card to our agent to get your parcel.'));assert(p.payment.modes.some(m=>m.id==='gift'));assert(yes(p).includes('gift-card'))
 const n=one(shop('We sell gift cards for every festival. Visit our shop in Salem.'));assert(!yes(n).includes('gift-card'),'a shop that sells gift cards is honest')
})
test('every failed visit has its own label',()=>{
 const v=(status,text='',title='')=>K.visitOutcome({ok:true,status,text,title}).id
 for(const [got,want] of [[v(200,'Welcome to our shop'),'ok'],[v(200,'Checking your browser before you go on'),'captcha'],[v(403),'denied'],[v(451),'geo'],[v(401),'login'],[v(200,'Please log in to continue'),'login'],[v(200,'This account has been suspended'),'suspended'],[v(200,'This account is private'),'private'],[v(404),'gone'],[v(504),'timeout'],[v(200,'This domain is for sale'),'expired'],[K.visitOutcome({ok:false,error:'No site with this name was found.'}).id,'dns'],[K.visitOutcome({ok:false,error:'No site with this name was found.'},{expired:true}).id,'expired'],[K.visitOutcome(null).id,'gone']])assert.equal(got,want)
 assert.equal(new Set(Object.values(K.OUTCOME)).size,Object.keys(K.OUTCOME).length)
 assert.equal(v(200,'How to sign in to continue your course. '.repeat(60)),'ok','a long page that mentions signing in is a normal page')
})
test('sites are tied together by strong facts only',()=>{
 const t=table(RECORDED.captures.map(copy)),pair=t.links.find(l=>[l.a,l.b].sort().join()==='kurinji-j0bs.example,neithal-lnvest.example');assert(pair);assert(t.clusters.length>=1)
 const honest=['marudham-bank.example','theni-coffee.example','cyber-safety.example'];assert(!t.links.some(l=>honest.includes(l.a)||honest.includes(l.b)),'an honest site was tied to another')
 const a=shop('One'),b=shop('Two');b.host='salem-steel.example';b.url='https://salem-steel.example/';for(const c of [a,b]){for(const v of Object.values(c.views)){v.phones=[];v.payments=[];v.finalUrl=c.url}c.about={...c.about,ns:['ns1.big-host.example','ns2.big-host.example'],ips:[c===a?'192.0.2.1':'192.0.2.2'],cert:null}}assert(!table([a,b]).links.some(l=>l.strong),'two customers of one hosting company are not one scam')
})
test('the same owner or an earlier server is a hint, never enough alone',()=>{
 const two=(x,y,past=[])=>{const a=shop('One'),b=shop('Two');b.host='salem-steel.example';b.url='https://salem-steel.example/';for(const [c,more] of [[a,x],[b,y]]){for(const v of Object.values(c.views)){v.phones=[];v.payments=[];v.finalUrl=c.url}c.about={...c.about,ns:[],registrar:'',registrant:'',cert:null,...more}}a.with={past};return table([a,b])}
 const own=two({registrant:'Mullai Web Works',ips:['192.0.2.1']},{registrant:'MULLAI WEB-WORKS',ips:['192.0.2.2']});assert.equal(own.links.length,1);assert.deepEqual(own.links[0].why.map(w=>w.kind),['owner']);assert.equal(own.links[0].strong,false);assert.equal(own.clusters.length,0)
 const old=two({ips:['192.0.2.1']},{ips:['192.0.2.2']},[{host:'kovai-looms.example',id:'V-1',at:'2026-12-01T00:00:00Z',live:true,ips:['192.0.2.2'],ns:[],mx:[],asn:'',cdn:'',payments:[],accounts:[],wallets:[],gateways:[],phones:[]}]);assert.deepEqual(old.links[0].why.map(w=>[w.kind,w.value]),[['oldip','192.0.2.2']]);assert.equal(old.links[0].strong,false)
 const front=two({ips:['192.0.2.1']},{ips:['192.0.2.2']},[{host:'kovai-looms.example',id:'V-1',at:'2026-12-01T00:00:00Z',live:true,ips:['192.0.2.2'],ns:[],mx:[],asn:'',cdn:'Cloudflare',payments:[],accounts:[],wallets:[],gateways:[],phones:[]}]);assert.equal(front.links.length,0,'a shared front hides the real server')
})
test('an officer can say that two sites do not belong together',()=>{
 const t=table(RECORDED.captures.map(copy)),l=t.links.find(l=>l.strong),cut=table(RECORDED.captures.map(copy),{apart:[{a:l.b,b:l.a,reason:'One printer made both pages',by:'Officer A',at:'2026-12-26T00:00:00Z'}]})
 assert(!cut.links.some(x=>[x.a,x.b].sort().join()===[l.a,l.b].sort().join()));assert.equal(cut.apart.length,1);const p=cut.sites.find(s=>s.host===l.a);assert.equal(p.cut[0].host,l.b);assert.match(p.cut[0].reason,/printer/);assert(!p.links.some(x=>x.host===l.b))
 const r=K.siteRows([p]);assert.match(r.rows[0][r.head.indexOf('Links an officer took out')],/printer.*Officer A/)
})
test('every way of paying in the brief is read from a page',()=>{
 const WAY={upi:['Pay to kovai.looms@okaxis',{payments:['kovai.looms@okaxis']}],'upi-qr':['Scan to pay',{qr:[{says:'upi://pay?pa=kovai.looms@okaxis&pn=Kovai Looms'}]}],bank:['Account number 123456789012, IFSC SBIN0001234'],imps:['Send by NEFT to our bank'],netbank:['Choose how to pay\nUPI\nNet Banking'],card:['We accept credit card payments'],gateway:['Pay now',{formsTo:['checkout.razorpay.com']}],wallet:['Pay with PhonePe'],crypto:['Deposit USDT to start'],gift:['Pay with Google Play cards'],link:['Pay here',{pays:[{url:'https://pay.salem-steel.example/x',host:'pay.salem-steel.example',text:'Pay'}]}],qr:['Scan this',{qr:[{says:''}]}],foreign:['Send money through Western Union']}
 for(const [id,[text,more]] of Object.entries(WAY)){const m=K.moneyOf(shop(text,more||{}));assert(m.modes.some(x=>x.id===id),id+' was not read: '+m.modes.map(x=>x.id));assert.equal(m.modes.find(x=>x.id===id).label,K.riskChoices().modes[id])}
 for(const t of ['Never share your net banking password with anyone','Our branch opens at ten','This saree is by hand'])assert(!K.moneyOf(shop(t)).modes.some(x=>x.id==='netbank'),t)
})
test('changes are listed for a table, newest first',()=>{
 const f=RECORDED.earlier.concat(RECORDED.captures).filter(c=>c.host==='vaigai-gold.example').map(c=>K.keyFacts(c)),t=K.changeRows([{host:'vaigai-gold.example',facts:f,alerts:[]}]);assert.equal(t.head.length,t.wide.length);assert(t.rows.length>2);assert(t.rows.every(r=>r.length===t.head.length&&r[1]==='vaigai-gold.example'))
 const w=K.changeRows([{host:'x',facts:f,alerts:[{capture:f.at(-1).id,before:'V-0',seen:'Officer A',changes:[{label:'Blacklist status',from:'No',to:'Yes',big:true}]}]}]);assert.deepEqual(w.rows.at(0).slice(2,6),['Blacklist status','No','Yes','Yes']);assert.equal(w.rows[0].at(-1),'Officer A')
})
test('changes between two looks are named, and small ones are small',()=>{
 const a=K.keyFacts(RECORDED.earlier[0]),b=K.keyFacts(RECORDED.captures.find(c=>c.host==='vaigai-gold.example')),x=K.siteChanges(a,b),ids=x.map(c=>c.id);assert(ids.includes('payment')&&ids.includes('hosting'),ids);assert(x.find(c=>c.id==='payment').big);assert.deepEqual(K.siteChanges(b,b),[])
 const c={...b,ips:['192.0.2.99']};assert(K.siteChanges(b,c).every(z=>!z.big),'a new address at the same company is not an alarm')
})
test('an old answer does not cover a changed site',()=>{
 const now=rec('vaigai-gold.example'),old=copy(RECORDED.earlier[0]),p=K.siteTable({sites:[{host:now.host,capture:now,past:[K.keyFacts(old)],complaints:[],internal:[],review:{answer:'accepted',type:'investment',flags:{},capture:old.id,by:'A',at:old.at}}]}).sites[0];assert(p.review.stale.length>=1);assert(yes(p).includes('ids-change'))
})
test('the status says the most important thing first',()=>{
 const rows=t=>K.readSource('blacklist',t).records,H=['Website','Status','Date','Reference','Reason','Reliability']
 const rec1=rows([H,['theni-coffee.example','Blacklisted','2026-12-01','BL-1','Fake shop','High']]);const p=one(rec('theni-coffee.example'),{records:rec1});assert.equal(p.status.id,'blacklisted',JSON.stringify(p.status));assert.equal(p.blacklist.id,'confirmed');assert(p.blacklist.source&&p.blacklist.reason==='Fake shop')
 assert.equal(one(rec('marudham-bank.example')).status.id,'genuine');assert.equal(one(rec('vaigai-gold.example')).status.id,'new')
 assert.equal(one({...rec('vaigai-gold.example'),with:{complaints:[1,2,3].map(i=>({id:'C'+i,type:'investment',typeLabel:'Investment'}))}}).status.id,'reported')
})
test('every kind of website has a reason for a notice',()=>{
 for(const t of K.SITE_TYPES.map(t=>t.id||t[0]).filter(t=>t&&t!=='genuine'))assert(K.GROUNDS.includes(K.groundFor(t)),t);assert.equal(K.groundFor('genuine'),'')
})
test('the table for Excel has one row for each site and no gaps',()=>{
 const t=table(RECORDED.captures.map(copy)).sites,x=K.siteRows(t);assert.equal(x.rows.length,12);assert.equal(new Set(x.head).size,x.head.length);for(const r of x.rows){assert.equal(r.length,x.head.length);assert(r.every(c=>c!==undefined&&c!==null&&c!=='[object Object]'&&!/undefined|NaN|\[object/.test(String(c))),r.join('|').slice(0,300))}assert.equal(x.wide.length,x.head.length)
})
test('strange input does not break the count',()=>{
 const c=shop('<img src=x onerror=alert(1)> '.repeat(50),{payments:['<b>@ybl'],phones:['x'],pays:null,frames:null,scripts:undefined});delete c.about;assert(one(c).flags.length===45);assert(one({...rec('old-offer.example')}).level==='unknown')
})
console.log(`${ok} passed, ${bad} failed`);process.exit(bad?1:0)
