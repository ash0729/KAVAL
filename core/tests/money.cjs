// Tests which payment IDs share a bank account, and where the money went. Run: node core/tests/money.cjs
const fs=require('fs'),path=require('path'),assert=require('assert')
for(const f of ['engine','campaigns','address','clues','places','sources','money','gate','risk'])require('../'+f+'.js')
const K=globalThis.Kaval,ROOT=path.join(__dirname,'../..')
const set=rows=>K.review(rows.map((r,i)=>Object.assign({id:'C'+(i+1),district:'Salem',language:'',story:'',payee:'',contact:'',role:'unknown',date:'2026-12-10'},r)),{demoWatchlist:true})
const LINK=['Payment ID','Bank','Account number','IFSC','Account type','Account opened on','Reply number','Reply date'],LINE=['Account number','IFSC','Date and time','In or out','Amount','Payment ID used','Other account','Other IFSC','How','Transaction number']
const links=(...rows)=>K.readSource('accounts',[LINK,...rows]),lines=(...rows)=>K.readSource('statements',[LINE,...rows])
const X='9021004824821',Y='5500731947306',IX='DEMA0000214',IY='DEMB0000377',day=(v,n=X,i=IX,ref='R-1',on='2026-12-22',type='Savings account',since='')=>[v,'Practice Bank',n,i,type,since,ref,on]
const money=(rows,records=[],more={})=>{const x=set(rows);return K.money({results:x.results,campaigns:x.campaigns,records,...more})}
const find=(m,last)=>m.accounts.find(a=>a.name.endsWith(last))
let ok=0,bad=0
const test=(name,f)=>{try{f();ok++;console.log('PASS ',name)}catch(x){bad++;console.log('FAIL ',name,'\n     ',String(x.message).slice(0,600),(x.stack.split('\n').find(l=>/money\.cjs:\d+/.test(l))||'').trim())}}
const five=['one@ybl','two@okaxis','three@paytm','four@ibl','five@okicici'],five5=five.map(v=>({story:'Paid Rs 900 to '+v}))

test('five payment IDs that share nothing lead to one account',()=>{
 const before=set(five5);assert.equal(before.campaigns.length,0,'they must look unrelated first')
 const m=money(five5,links(...five.map((v,i)=>day(v,i%2?X:'00'+X.slice(0,4)+' '+X.slice(4),i%2?IX:' dema0000999 ',['R-1','R-2','R-3','R-4','R-5'][i]))).records)
 assert.equal(m.accounts.length,1,'spaces, leading zeros, another branch of the same bank and small letters are one account');const a=m.accounts[0]
 assert.equal(a.ids.length,5);assert.equal(a.parts,5);assert.deepEqual(a.complaints.sort(),['C1','C2','C3','C4','C5']);assert.equal(a.alone.length,5);assert.equal(m.counts.answered,5);assert(a.ids.every(i=>i.level==='bank'))
})
test('the same number at two banks is two accounts',()=>{
 const m=money(five5.slice(0,2),links(day(five[0]),day(five[1],X,IY,'R-2')).records);assert.equal(m.accounts.length,2);assert(m.accounts.every(a=>a.parts===1));assert.notEqual(m.accounts[0].id,m.accounts[1].id)
})
test('the linked groups themselves never change',()=>{
 const x=set(five5),was=JSON.stringify(x);K.money({results:x.results,campaigns:x.campaigns,records:links(...five.map(v=>day(v))).records});assert.equal(JSON.stringify(x),was)
})
test('nothing that comes back holds a full account number',()=>{
 const a=links(...five.map(v=>day(v))),s=lines([X,IX,'2026-12-10 09:00','In','900','one@ybl','','','UPI','111122223333'],[X,IX,'2026-12-10 10:00','Out','800','',Y,IY,'IMPS','111122223334'])
 const all=[...a.records,...s.records],m=money(five5,all),text=JSON.stringify([m,K.maskMoney(all),K.disagreements({results:set(five5).results,records:[...all,...links(day('one@ybl',Y,IY,'R-9')).records]}),a.warnings,s.warnings])
 for(const n of [X,Y,X.slice(-6),Y.slice(-6)])assert(!text.includes(n),n+' is readable');assert(text.includes('DEMA ··4821')&&text.includes('DEMB ··7306'))
 const n=K.accountNumber(all,m.accounts[0].id);assert.deepEqual(n,{name:'DEMA ··4821',number:X,ifsc:IX});const next=m.accounts.find(a=>a.feeds.length);assert.equal(K.accountNumber(all,next.id).number,Y);assert.equal(K.accountNumber(all,'DEMA-4821-0000'),null)
})
test('a bad line in a bank reply is explained and never used',()=>{
 const r=links(day('one@ybl'),day('not an id'),day('two@ybl','9.02E+12'),day('two@ybl','XXXXXXXX4821'),day('two@ybl',''),day('two@ybl','12'),day('two@ybl',X,'DEMA214'),day('two@ybl',X,IX,''),day('two@ybl',X,IX,'R-1','31-02-2026'),day('one@ybl'))
 assert.equal(r.records.length,1);assert.equal(r.left,9);const t=r.warnings.join('\n');for(const w of ['not a payment ID','Excel shortened','is hidden','no account number','is not an account number','is not an IFSC','no reply number','31-02-2026','repeats an earlier line'])assert(t.includes(w),w)
 assert(links(day('one@ybl','9021004824821000')).warnings.join().includes('ends in 0'),'Excel turns the 16th digit into a 0')
 assert.throws(()=>K.readSource('accounts',[['Payment ID','Account number'],['a@ybl',X]]),/IFSC/)
})
test('names and identity numbers are neither read nor kept',()=>{
 const r=K.readSource('accounts',[[...LINK,'Account holder name','PAN','Mobile','KYC address'],[...day('one@ybl'),'Kumar Practice','ABCDE1234F','9000012345','1 Test Street']]);const t=JSON.stringify(r.records)
 for(const w of ['Kumar','ABCDE','90000','Street'])assert(!t.includes(w),w);assert(r.warnings[0].startsWith('Not read and not kept: Account holder name, PAN, Mobile, KYC address'))
})
test('a payment service joins nothing',()=>{
 const m=money(five5,links(...five.map(v=>day(v,X,IX,'R-1','2026-12-22','Payment aggregator nodal account'))).records);assert.equal(m.accounts[0].holder,'service');assert(m.accounts[0].apart);assert.deepEqual(m.accounts[0].signs,[]);assert(!m.asks.some(q=>q.items.some(i=>i.kind==='statement')),'nobody needs the statement of a payment service')
 // The bank did not say so, but three kinds of scam pay into it.
 const rows=[{story:'They promised profit from trading. Paid one@ybl'},{story:'Paid a fee for a job offer letter to two@okaxis'},{story:'The loan app wants more. Paid three@paytm'}],un=money(rows,links(...five.slice(0,3).map(v=>day(v,X,IX,'R-1','2026-12-22',''))).records).accounts[0];assert(/3 different kinds/.test(un.apart),un.apart)
 assert.equal(money(rows,links(...five.slice(0,3).map(v=>day(v))).records).accounts[0].apart,'',"a person's own account is not a payment service, even with three kinds of scam")
})
test('two replies for one ID join neither account until an officer settles it',()=>{
 const recs=links(day('one@ybl'),day('two@okaxis',X,IX,'R-2'),day('one@ybl',Y,IY,'R-3','2026-12-23')).records,rows=five5.slice(0,2),m=money(rows,recs)
 assert.equal(m.split.length,1);assert.deepEqual(m.split[0].names,['DEMA ··4821','DEMB ··7306']);assert.equal(find(m,'4821').ids.length,1);assert(!find(m,'7306'));assert(m.asks.some(q=>q.items.some(i=>/two different accounts/i.test(i.why))))
 const d=K.disagreements({results:set(rows).results,records:recs}).find(d=>d.rule==='account');assert.equal(d.level,'check');assert.equal(d.claims.length,2)
 const settled={[d.id]:{basis:d.basis,trust:d.claims[0].source,reason:'x',by:'A'}},s=money(rows,recs,{settled});assert.equal(s.split.length,0);assert.equal(find(s,'4821').ids.length,2);assert(find(s,'4821').ids.find(i=>i.value==='one@ybl').settled)
 const later=[...recs,...links(day('one@ybl',Y,'DEMC0000377','R-7','2026-12-24')).records];assert.equal(money(rows,later,{settled}).split.length,1,'a new reply must open the question again')
 assert.equal(money(rows,links(day('one@ybl'),day('one@ybl',X,IX,'R-8','2026-12-24')).records).split.length,0,'two replies that agree are not a clash')
})
test('an old answer is marked, not trusted',()=>{
 const m=money([{story:'Paid one@ybl',date:'2026-12-20'}],links(day('one@ybl',X,IX,'R-1','2026-12-15')).records);assert.equal(m.accounts[0].ids[0].level,'old');assert(m.asks.some(q=>q.items.some(i=>/older than/.test(i.why))))
})
test('names that look alike are shown apart and join nothing',()=>{
 const rows=[{story:'Paid neithal.pay1@ybl'},{story:'Paid neithal.pay2@okaxis'},{story:'Paid seller735107@okaxis'},{story:'Paid seller735108@okaxis'},{story:'Paid ravi@ybl'},{story:'Paid ravi@paytm'}],m=money(rows);assert.equal(m.accounts.length,0);assert.deepEqual(m.likely.map(l=>l.values),[['neithal.pay1@ybl','neithal.pay2@okaxis']])
 const y=money(rows,links(day('neithal.pay1@ybl'),day('neithal.pay2@okaxis',Y,IY,'R-2')).records);assert.equal(y.likely.length,0,'once the bank has answered, the guess goes away');assert.equal(y.accounts.length,2)
})
test('an account number typed in a complaint',()=>{
 const rows=[{story:'Paid one@ybl'},{story:`They gave account number ${X} IFSC ${IX} and I sent Rs 900.`},{story:`Sent to a/c no ${X}`},{story:`Sent to account ${X} IFSC ${IY}`}],r=links(day('one@ybl')).records,a=money(rows,r).accounts[0];assert.deepEqual(a.direct,['C2','C3']);assert.equal(a.parts,3)
 assert.deepEqual(money(rows,[...r,...links(day('two@ybl',X,IY,'R-2')).records]).accounts.map(a=>a.direct.join()).sort(),['C2','C4'],'without an IFSC it fits two accounts, so it joins neither')
})
const flow=(...x)=>lines(...x.map(([at,way,amount,other='',how='IMPS',id=''],i)=>[X,IX,at,way,String(amount),id,...(/^\d/.test(other)?[other,IY]:[other,'']),how,'2026'+String(i).padStart(8,'0')])).records
test('money in, money out and what is left',()=>{
 const m=money([{story:'Paid one@ybl'}],[...links(day('one@ybl',X,IX,'R-1','2026-12-22','Savings','2026-12-01')).records,...flow(['2026-12-10 09:00','In','1,000.50','p1@ybl','UPI','one@ybl'],['2026-12-10 11:00','In',2000,'p2@ybl','UPI'],['2026-12-10 12:00','Out',1500,Y],['2026-12-10 12:30','Out',500,'','ATM cash'],['2026-12-13 09:00','Out',800.5,Y],['2026-12-13 10:00','Out',100,'','Charges'])]),a=find(m,'4821')
 assert.deepEqual([a.money.in,a.money.out,a.money.left,a.money.cash,a.money.fast],[300050,290050,10000,50000,200000]);assert.deepEqual(a.to.map(t=>[t.name,t.paise]),[['DEMB ··7306',230050],['Taken out in cash',50000],['The bank did not say where',10000]])
 const next=find(m,'7306');assert.equal(next.feeds[0].paise,230050);assert.equal(next.complaints.length,0);assert.equal(m.accounts[0],a,'the account behind complaints comes first')
 const q=m.asks[0];assert.equal(q.key,'DEMB');assert(/₹2,300\.50 went there from 1 account/.test(q.items[0].why),q.items[0].why)
})
test('an account seen only in a statement gets its bank name from another reply, unless replies disagree',()=>{
 const named=(v,n,bank,ref)=>[v,bank,n,IY,'Savings account','',ref,'2026-12-22'],rows=[{story:'Paid Rs 900 to one@ybl'},{story:'Paid Rs 900 to two@okaxis'},{story:'Paid Rs 900 to three@paytm'}],out=flow(['2026-12-10 11:00','Out',900,'700100200301']),of=m=>find(m,'0301').bank
 const one=links(day('one@ybl'),named('two@okaxis',Y,'Practice Bank B','R-2')).records;assert.equal(of(money(rows,[...one,...out])),'Practice Bank B')
 assert.equal(of(money(rows,[...one,...links(named('three@paytm','600100200888','Another name','R-3')).records,...out])),'')
})
test('one statement read twice, or two that overlap, counts once',()=>{
 const f=flow(['2026-12-10 09:00','In',1000],['2026-12-10 10:00','Out',900,Y]),a=find(money([{story:'x'}],[...f,...f.map(r=>({...r,row:r.row+50}))]),'4821');assert.equal(a.money.in,100000);assert.equal(a.money.outN,1)
})
test('signs of a borrowed account, each side of its limit',()=>{
 const at=(d,h)=>`2026-12-${String(d).padStart(2,'0')} ${String(h).padStart(2,'0')}:00`,signs=(f,type='Savings',since='',ids=1)=>find(money(five5,[...links(...five.slice(0,ids).map((v,i)=>day(v,X,IX,'R-'+i,'2026-12-22',type,since))).records,...flow(...f)]),'4821').signs.map(s=>s.id)
 const three=out=>[[at(1,9),'In',1000],[at(1,10),'In',1000],[at(1,11),'In',1000],...out]
 assert.deepEqual(signs(three([[at(2,9),'Out',2400,Y]])),['fast']);assert.deepEqual(signs(three([[at(2,9),'Out',2399,Y]])),[]);assert.deepEqual(signs(three([[at(2,12),'Out',3000,Y]])),[],'25 hours is not fast');assert.deepEqual(signs([[at(1,9),'In',1000],[at(1,10),'In',1000],[at(1,11),'Out',2000,Y]]),[],'two payments are too few to say')
 const people=(n,gap)=>Array.from({length:n},(_,i)=>[at(1+Math.floor(i*gap/24),i*gap%24),'In',500,'p'+i+'@ybl']);assert.deepEqual(signs(people(6,9)),['payers']);assert.deepEqual(signs(people(5,9)),[]);assert.deepEqual(signs(people(6,12)),[],'spread over more than two days');assert.deepEqual(signs(people(6,9),'Current account of a shop'),[],'a shop has many payers every day')
 assert.deepEqual(signs([[at(20,9),'In',500]],'Savings','2026-11-10'),['fresh'],'the complaint of 10 December came 30 days after');assert.deepEqual(signs([[at(20,9),'In',500]],'Savings','2026-11-09'),[]);assert.deepEqual(signs([[at(1,9),'In',500]],'Savings','2026-12-05'),[],'money before the opening date is a contradiction, not a sign')
 assert.deepEqual(signs([[at(1,9),'In',500]],'Savings','',3),['ids']);assert.deepEqual(signs([[at(1,9),'In',500]],'Savings','',2),[])
})
test('a payment in a complaint is matched to one line, or to none',()=>{
 const rows=[{story:'Sent Rs 1,000 to one@ybl',date:'2026-12-11'},{story:'Sent Rs 2,000 to one@ybl. UTR 202600000001 is on the receipt',date:'2026-12-12'},{story:'Sent Rs 700 to one@ybl',date:'2026-12-12'},{story:'Sent Rs 700 to one@ybl',date:'2026-12-12'},{story:'Sent Rs 5,000 to one@ybl',date:'2026-12-20'}]
 const a=find(money(rows,[...links(day('one@ybl')).records,...flow(['2026-12-10 09:00','In',1000,'p1@ybl','UPI','one@ybl'],['2026-12-10 10:00','In',2000,'p2@ybl','UPI'],['2026-12-12 09:00','In',700,'p3@ybl','UPI'],['2026-12-12 09:30','In',5000,'p4@ybl','UPI'],['2026-12-13 09:30','In',9000,Y,'IMPS'])]),'4821')
 assert.deepEqual(a.paid.map(p=>[p.complaint,p.sure]),[['C2',true],['C1',false]],'C3 and C4 fit the same line. C5 is eight days late.');assert.deepEqual(a.others,{n:3,paise:1470000})
})
test('what to ask: every unanswered ID once, the biggest money first',()=>{
 const m=money(five5);assert.equal(m.asks.flatMap(q=>q.items).length,5);assert(m.asks.every(q=>q.key[0]==='@'&&q.items.every(i=>/No bank has said/.test(i.why))));const all=money(five5,links(...five.map(v=>day(v))).records);assert.deepEqual(all.asks.map(q=>q.items.map(i=>i.kind)).flat(),['statement'])
})
test('a request needs a flagged complaint, a legal basis, a file number and a second person',()=>{
 const m=money(five5),ask=m.asks.find(q=>q.key==='@ybl'),good={to:'@ybl',items:['id:one@ybl'],law:'Section to be typed by the Wing',reference:'CR 12/2026',maker:'A',approver:'B'},go=(d={},f={})=>K.checkRequest({...good,...d},{ask,decisions:{C1:{state:'Flagged'}},...f}),blocks=r=>r.items.filter(i=>i.status!=='pass').map(i=>i.id)
 assert(go().ready);assert.deepEqual(blocks(go({items:[]})),['what','decision']);assert.deepEqual(blocks(go({items:['id:one@ybl','id:gone@ybl']})),['what']);assert.deepEqual(blocks(go({law:' '})),['law']);assert.deepEqual(blocks(go({reference:'1'})),['reference']);assert.deepEqual(blocks(go({approver:'a'})),['people']);assert.deepEqual(blocks(go({}, {decisions:{C1:{state:'Dismissed'}}})),['decision']);assert.deepEqual(blocks(go({},{ask:undefined})),['who','what','decision'])
 assert(!/section \d|bnss|bns\b/i.test(JSON.stringify(go({law:''}))),'KAVAL must not suggest a law')
})
test('the paper for the bank holds the full number and no complainant',()=>{
 const x=set([{story:'My name is Priya, call 90000 12345. Paid one@ybl'}]),recs=[...links(day('one@ybl')).records,...flow(['2026-12-10 09:00','In',1000],['2026-12-10 10:00','Out',900,Y])],input={results:x.results,campaigns:x.campaigns,records:recs},c=K.requestContent(input,'DEMB',[K.money(input).asks[0].items[0].key]);assert.equal(c.statements[0].number,Y);assert.equal(c.statements[0].ifsc,IY);assert(!/Priya|12345|C1/.test(JSON.stringify(c)))
 assert.equal(c.columns.accounts[0],'Payment ID');assert.equal(K.requestContent(input,'DEMB',['id:other@ybl']).statements.length,0)
 // What KAVAL asks for is what it can read back.
 const back=K.readSource('accounts',[c.columns.accounts,['one@ybl',X,IX,'Practice Bank','Savings','','R-1','2026-12-22']]);assert.equal(back.records.length,1)
})
test('the invented bank answers tell the story in the guide',()=>{
 const read=id=>K.readSource(id,fs.readFileSync(path.join(ROOT,'qa/sources',id+'.csv'),'utf8').trim().split('\n').map(l=>l.split(','))),x=K.review(K.parseCSV(fs.readFileSync(path.join(ROOT,'qa/demo.csv'),'utf8')),{demoWatchlist:true}),r=['accounts','statements'].map(read);assert(r.every(x=>!x.warnings.length&&!x.left))
 const m=K.money({results:x.results,campaigns:x.campaigns,records:r.flatMap(x=>x.records)}),a=m.accounts[0];assert.equal(a.ids.length,5);assert.equal(a.alone.length,5);assert.equal(a.groups.length,0);assert.equal(a.districts.length,5);assert.equal(a.signs.length,4)
 const b=m.accounts[1];assert.deepEqual(b.groups.map(g=>g.id),['C-TN-004']);assert.deepEqual(b.alone.sort(),['TN-024','TN-045']);const next=m.accounts.find(a=>a.feeds.length===2);assert(next,'two trails must meet in one account');assert.equal(m.split.length,1);assert.equal(m.accounts.at(-1).holder,'service');assert.equal(m.counts.answered,14);assert.equal(m.counts.ids,22)
 for(const l of r[0].records)assert(/^DEM[ABC]0/.test(l.ifsc),'only invented banks')
})
test('strange input does no harm',()=>{
 const rows=[{story:'Paid __proto__@ybl and constructor@ybl'}],m=money(rows,links(day('__proto__@ybl'),day('constructor@ybl',X,IX,'<b>1</b>')).records);assert.equal(m.accounts[0].ids.length,2);assert.equal(m.accounts[0].ids[0].ref.length>0,true)
 const big=[];for(let i=0;i<4999;i++)big.push([X,IX,'2026-12-10 09:00',i%2?'In':'Out',String(1000+i),'','p'+i+'@ybl','','UPI',String(400000000000+i)]);const t=Date.now(),many=five.flatMap((v,k)=>Array.from({length:60},(_,i)=>({story:`Sent Rs ${1001+i*2} to ${v}`})));money(many,[...links(...five.map(v=>day(v))).records,...lines(...big).records]);assert(Date.now()-t<4000,'too slow: '+(Date.now()-t));assert.throws(()=>lines(...big,...big.slice(0,2)),/up to 5000 lines/)
})
console.log(`\n${ok} passed, ${bad} failed`);process.exit(bad?1:0)
