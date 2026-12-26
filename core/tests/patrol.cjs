// Tests for the patrol: what fits a category, why a row is listed, what joins, what is left out, and how files are read.
// Run with: node core/tests/patrol.cjs
const test=require('node:test'),assert=require('node:assert/strict')
for(const f of ['engine','campaigns','address','patrol','pile'])require('../'+f+'.js')
const K=globalThis.Kaval
const run=(cat,rows,options={})=>{const p=K.patrol(cat,{small:true,...options});for(const r of rows)p.add(r);return p.finish({members:true})}
const ids=t=>t.signs.map(s=>s.id),lead=r=>r.targets.map(t=>t.lead.value)
const read=(name,text,size=7)=>{const out=[],r=K.patrolReader(name,t=>{out.push(t)});for(let i=0;i<text.length;i+=size)r.push(text.slice(i,i+size));return {rows:out,info:r.end()}}

test('there are six categories, each with its official anchor, and nothing else is accepted',()=>{
 assert.deepEqual(K.patrolKinds().map(c=>c.id),['trading','banking','loans','jobs','shopping','bills']);for(const k of K.patrolKinds())assert.ok(k.anchor.length===2&&k.strong&&k.real&&k.wrong&&k.ta&&k.about,k.id);assert.match(K.patrolKinds()[0].anchor.join(' '),/@valid/);assert.match(K.patrolKinds()[1].anchor.join(' '),/\.bank\.in/)
 for(const bad of ['','lottery','constructor','__proto__',null])assert.throws(()=>K.patrol(bad),/Choose/)
})
test('a broker name with an ordinary payment ID is serious, and the @valid form is not',()=>{
 for(const t of ['SEBI registered. Deposit Rs 5,000 to vip.desk@ybl today','Zerodha partner account. Pay to quick.trade@okaxis','Neithal Invest VIP room, pay vip.neithal@paytm']){const r=run('trading',[t]);assert.equal(r.targets.length,1,t);assert.equal(r.targets[0].signs[0].id,'broker-money',t);assert.equal(r.targets[0].level,3)}
 for(const t of ['Neithal Investments: pay only to neithal.fees@validhdfc. neithal-invest.example','Zerodha fees go to zerodha.brk@validicici. Open an account at zerodha.com'])assert.deepEqual(run('trading',[t]).targets,[],t)
})
test('a bank name on another address is serious, and the bank itself is never listed',()=>{
 const r=run('banking',['State Bank of India: complete your KYC at https://sbi-kyc-desk.example/now']);assert.equal(r.targets[0].signs[0].id,'bank-elsewhere');assert.match(r.targets[0].signs[0].reason,/sbi\.bank\.in/)
 for(const t of ['State Bank of India: never share your OTP. https://sbi.bank.in/','https://sbi.bank.in/','onlinesbi.sbi','HDFC Bank KYC can be updated at hdfc.bank.in','indianbank.bank.in'])assert.deepEqual(run('banking',[t]).targets,[],t)
})
test('a public warning is not a scam, but a scam that says beware is',()=>{
 const r=run('banking',['Police warning: never share your OTP or UPI PIN. Call 1930','Do not share your card number or OTP with anyone. cybercrime.gov.in']);assert.equal(r.targets.length,0);assert.equal(r.counts.advice,2)
 assert.equal(run('trading',['Beware of fakes. SEBI approved broker, deposit to vip.desk@ybl']).targets.length,1)
})
test('ordinary talk about banks and markets is read and left alone',()=>{
 for(const [c,t] of [['banking','The bank in Salem was closed, went for my card for nothing'],['banking','Queue at the ATM is long. OTP comes late every time'],['banking','வங்கி இன்று விடுமுறை'],['trading','The stock market fell again. My mutual fund is down Rs 400'],['trading','Profit was only Rs 300 at our tea stall'],['trading','murugan-traders.example'],['banking','sree-textiles.example']]){const r=run(c,[t]);assert.equal(r.targets.length,0,t);assert.equal(r.counts.read,1)}
})
test('names: copies are listed with the reason, plain ones are not',()=>{
 for(const [c,h,id] of [['banking','sbi-netbanking-kyc.example','borrowed'],['trading','zerodha-vip-trade.example','borrowed'],['trading','neithal-lnvest-vip.example','copycat'],['trading','*.neitha1-invest.example','copycat'],['banking','https://www.marudham-bank-kyc.example/','borrowed'],['banking','HDFC-Bank-Login.example.','borrowed']]){const r=run(c,[h]);assert.equal(r.targets.length,1,h);assert.ok(ids(r.targets[0]).includes(id),h+' '+ids(r.targets[0]));assert.equal(r.targets[0].names,1)}
 for(const [c,h] of [['trading','theni-coffee.example'],['trading','best-trade.example'],['banking','my-bank-notes.example']])assert.equal(run(c,[h]).targets.length,0,h)
 assert.equal(run('banking',['theni-coffee.example']).counts.fits,0);assert.equal(run('banking',['my-bank-notes.example']).counts.fits,1,'it fits the category, but nothing is odd')
})
test('rows with the same payment ID, phone or site are one target',()=>{
 const r=run('trading',['VIP trading group, guaranteed profit. Pay vip.one@ybl','Guaranteed profit in stocks. vip.one@ybl or 90000 41000','Intraday calls daily, WhatsApp 90000 41000','Guaranteed profit in trading, pay other.two@ybl'])
 assert.equal(r.targets.length,2);assert.equal(r.targets[0].rows,3);assert.deepEqual(r.targets[0].members,[1,2,3]);assert.ok(r.targets[0].clues.some(c=>c.value==='vip.one@ybl'&&c.rows===2))
})
test('a value seen in three kinds of scam joins nothing and is named',()=>{
 const pay='pay.common@ybl',r=run('trading',[`Guaranteed profit in trading, pay ${pay} site one-trade.example`,`Guaranteed stock profit, pay ${pay} site two-trade.example`,`Work from home job, fee to ${pay}`,`Instant loan, processing fee to ${pay}`])
 assert.equal(r.targets.length,2);assert.deepEqual(r.common.map(c=>c.value),[pay]);assert.ok(r.targets.every(t=>t.lead.value!==pay),'a common value must not name a target')
})
test('a clue from a complaint brings a post in, even without a trading word',()=>{
 const review=K.review([{id:'TN-1',district:'Salem',language:'English',story:'They said my trading profit is ready and took money through vip.nine@okaxis',payee:'vip.nine@okaxis',contact:'',role:'unknown'},{id:'TN-2',district:'Salem',language:'English',story:'Fake job, paid job.fee@ybl',payee:'job.fee@ybl',contact:'',role:'unknown'}]),known=K.knownClues(review.results)
 const r=run('trading',['Send here vip.nine@okaxis','Send here job.fee@ybl','Hello all'],{known});assert.equal(r.targets.length,1);assert.equal(r.targets[0].signs[0].id,'known');assert.deepEqual(r.targets[0].known,['TN-1']);assert.match(r.targets[0].signs[0].reason,/TN-1/)
})
test('a clue shared by three kinds of complaint is not treated as known, and real sites are never clues',()=>{
 const row=(id,story)=>({id,district:'Salem',language:'English',story,payee:'gate.way@axl',contact:'',role:'unknown'})
 const known=K.knownClues(K.review([row('A','Fake trading profit. See sebi.gov.in'),row('B','Fake job interview'),row('C','Loan app, kadan')]).results);assert.deepEqual(known,[])
})
test('names that differ only by a number share a line, and never join a gang',()=>{
 const r=run('trading',['zerodha-vip1.example','zerodha-vip2.example','zerodha-vip33.example','Pay for zerodha-vip9.example at a.one@ybl, guaranteed trading profit']);assert.equal(r.targets.length,2)
 const names=r.targets.find(t=>t.names),post=r.targets.find(t=>t.posts);assert.ok(names.alike);assert.equal(names.rows,3);assert.equal(names.sites.length,3);assert.equal(post.rows,1);assert.ok(!post.alike)
})
test('the order is serious first, then more rows, then more reasons',()=>{
 const p=K.patrol('trading');for(let i=0;i<20000;i++)p.add(K.pile(i).text);const r=p.finish(),t=r.targets;assert.ok(t.length>30)
 for(let i=1;i<t.length;i++){const a=t[i-1],b=t[i];assert.ok(a.level>b.level||a.level===b.level&&(a.rows>b.rows||a.rows===b.rows&&a.signs.length>=b.signs.length))}
 for(const x of t){assert.ok(x.signs.length&&x.signs.every(s=>s.label&&s.reason.length>10&&s.rows>0),x.lead.value);assert.ok(x.examples.length&&x.examples.every(e=>e.n>0&&e.marks.every(m=>m.start<m.end&&m.end<=e.text.length)));assert.ok(!('members' in x))}
 assert.equal(r.counts.targets,t.length)
})
test('nothing on the list is called safe or guilty, and no score is given',()=>{
 for(const c of ['trading','banking']){const p=K.patrol(c);for(let i=0;i<20000;i++)p.add(K.pile(i).text);const s=JSON.stringify(p.finish().targets.map(t=>[t.lead,t.signs]));assert.doesNotMatch(s,/\bsafe\b|guilty|criminal|"score"|percent/i)}
})
test('the practice pile is always the same, and the answer key finds what the patrol missed',()=>{
 assert.deepEqual(K.pile(123456),K.pile(123456));const truth=new Map,p=K.patrol('banking');for(let i=0;i<40000;i++){const x=K.pile(i);if(x.gang)truth.set(i+1,x.gang);p.add(x.text)}
 const m=K.markPatrol(p.finish({members:true}),truth);assert.ok(m.planted>80);assert.ok(m.found<m.planted,'gangs that leave no clue cannot be found');assert.ok(m.found>=(m.planted-m.quiet)*.75,JSON.stringify(m));assert.equal(m.mixed,0);assert.ok(m.top>=18,JSON.stringify(m));assert.ok(m.wrong>0,'the pile holds honest people who sound like scammers')
})
test('the practice pile holds only invented addresses',()=>{for(let i=0;i<30000;i++)for(const h of K.pile(i).text.match(/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|in|org|net|co|example)\b/g)||[])assert.ok(h.endsWith('.example')||h==='cybercrime.gov.in',h)})
test('one million rows is the limit, and the rest are not read',()=>{const p=K.patrol('trading',{small:true});for(let i=0;i<K.PATROL_MOST;i++)p.add('');assert.equal(p.add('one more'),false);assert.equal(p.state().read,1_000_000)})

test('a text file is read line by line, whatever the pieces',()=>{for(const size of [1,3,50,9999])assert.deepEqual(read('list.txt','\uFEFFone.example\r\n\r\n two.example \nthree, with a comma\nlast',size).rows,['one.example','two.example','three, with a comma','last'],'size '+size)})
test('a table is read by its heading, with quotes and new lines inside',()=>{
 const text='id,Date,Message,Link\r\n1,2026-12-01,"Pay ""now"", friend\nsecond line",a-trade.example\r\n2,2026-12-02,Hello,\r\n'
 for(const size of [1,2,5,9999]){const x=read('posts.csv',text,size);assert.deepEqual(x.rows.map(r=>r.trim()),['Pay "now", friend\nsecond line a-trade.example','Hello'],'size '+size);assert.equal(x.info.column,'Message and Link')}
 assert.deepEqual(read('x.tsv','domain\tseen\nq-kyc.example\t3\n').rows,['q-kyc.example']);assert.deepEqual(read('x.csv','domain;seen\nq-kyc.example;3\n').rows,['q-kyc.example'])
})
test('a table without a known heading uses the column with the most words and says which',()=>{const x=read('export.csv','1,Madurai,Send money to vip.one@ybl for sure profit\n2,Salem,Good morning to all my friends\n');assert.equal(x.rows.length,2);assert.match(x.rows[0],/^Send money/);assert.equal(x.info.column,'column 3')})
test('files that cannot be read are refused in plain words',()=>{
 assert.throws(()=>read('list.csv','PK\x03\x04 rest of a workbook'),/not a text file/);assert.throws(()=>read('a.bin','\0\0\0\0'),/not a text file/)
 assert.throws(()=>read('list.csv','text\n"never closed '+'x'.repeat(120000),5000),/quote mark/);assert.throws(()=>read('list.csv','text\n"short but never closed'),/quote mark/);assert.throws(()=>read('list.txt','x'.repeat(1_100_000),50000),/longer than a million/)
 assert.match(read('old.txt',('\uFFFD'.repeat(4)+'abc\n').repeat(200)).info.warning,/UTF-8/)
})
test('reading stops when the patrol has enough',()=>{let n=0;const r=K.patrolReader('a.txt',()=>++n<3);r.push('a\nb\nc\nd\ne\n');r.push('f\n');assert.ok(r.end().more);assert.equal(n,3)})
test('hostile rows stay quick and are kept as plain text',()=>{
 const nasty=['a.'.repeat(1000),'a-'.repeat(1000),'9'.repeat(2000),'@'.repeat(2000),'trading '+'x@'.repeat(900),'bank '+'account '.repeat(240),'kyc '.repeat(500),'trading '+'1.1.'.repeat(480),'<img src=x onerror=alert(1)> trading guaranteed profit pay vip.one@ybl','a'.repeat(2000)+'@ybl','bank '+'வ'.repeat(1990)]
 for(const c of ['trading','banking'])for(const t of nasty){const s=performance.now();for(let i=0;i<20;i++)run(c,[t]);const ms=(performance.now()-s)/20;assert.ok(ms<60,`${ms.toFixed(1)} ms for ${t.slice(0,24)}`)}
 assert.ok(run('trading',[nasty[8]]).targets[0].examples[0].text.startsWith('<img src=x'))
})
