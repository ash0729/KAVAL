// Tests for reading website names alone, as the search of the public certificate record does.
// Run with: node core/tests/names.cjs
const test=require('node:test'),assert=require('node:assert/strict'),{spawnSync}=require('node:child_process')
for(const f of ['engine','campaigns','address','names','patrol'])require('../'+f+'.js')
const K=globalThis.Kaval,ids=(c,h)=>K.nameCase(c,h)?.signs.map(s=>s.id)
const run=(cat,names)=>{const p=K.patrol(cat,{record:true});for(const n of names)p.add(n);return p.finish()}

test('names that copy a bank or a broker are listed, each with a reason in words',()=>{
 for(const [c,h,id] of [['banking','sbi-kyc-update.example','name-asks'],['banking','hdfcbank.example','borrowed'],['banking','sbl-yono.example','copycat'],['banking','paytmm.example','copycat'],['trading','zer0dha.example','copycat'],['trading','upst0x-login.example','copycat'],['trading','zerodha-vip.example','name-asks'],['banking','upi-refund-help.example','local-bait'],['trading','double-profit-india.example','money-bait'],['trading','zerodha.com.vip-room.example','copycat'],['banking','hdfcbank-kyc.free-pages.example','name-front']]){
  const r=K.nameCase(c,h);assert.ok(r?.signs.some(s=>s.id===id),h+' '+JSON.stringify(r));for(const s of r.signs){assert.ok(s.label&&s.reason.endsWith('.')&&[2,3].includes(s.weight));assert.doesNotMatch(s.reason,/undefined|null/)}
 }
})
test('the companies themselves are never listed',()=>{
 for(const b of K.brands())for(const h of b.hosts)for(const x of [h,'www.'+h,'kyc.login.'+h])for(const c of ['banking','trading'])assert.deepEqual(ids(c,x)||[],[],x)
 for(const h of ['hdfclife.com','kotaksecurities.com','support.hdfcergo.com','update.sbi'])assert.deepEqual(ids('banking',h)||[],[],h)
})
test('ordinary names are left alone, and the same letters inside another word mean nothing',()=>{
 for(const h of ['riverbank-cafe.example','rosewood-stocks-farm.example','kotak-krishna-temple.example','absbirds.example','thinkpnbox.example','insects-and-senses.example','trade-union-hall.example','a.example','xn--nide-ooa.example'])for(const c of ['banking','trading'])assert.deepEqual(ids(c,h)||[],[],h)
})
test('odd input neither stops the reader nor slows it down',()=>{
 for(const h of ['','.','..','-','sbi','*.sbi-kyc.example','a'.repeat(5000)+'.example','sbi'.repeat(80)+'.example',('kyc-'.repeat(60)+'sbi.example'),'__proto__.constructor','ВТБ-sbi-kyc.рф'])for(const c of ['banking','trading'])assert.doesNotThrow(()=>K.nameCase(c,h),h.slice(0,40))
 const t=Date.now();for(let i=0;i<2000;i++)K.nameCase('banking','sbi'+'kycupdateloan'.repeat(4)+i+'.example');assert.ok(Date.now()-t<4000,Date.now()-t+' ms')
})
test('names of one owner become one target, and serious ones come first',()=>{
 const r=run('banking',['shop.example','upi-refund-help.example','pay.sbi-kyc-update.example','login.sbi-kyc-update.example','sbi-kyc-update.example','sbibank.example']);assert.equal(r.counts.names,6);assert.equal(r.counts.targets,3)
 assert.equal(r.targets[0].lead.value,'sbi-kyc-update.example');assert.equal(r.targets[0].names,3);assert.ok(r.targets.every(t=>t.signs.length&&t.examples.length))
 const many=run('trading',Array.from({length:260},(_,i)=>`zerodha-vip-${String.fromCharCode(98+i%20)}${String.fromCharCode(98+(i/20|0))}q.example`));assert.equal(many.counts.targets,260);assert.equal(many.targets.length,200)
})
test('the reader takes both categories at once and reports while it reads',()=>{
 const input=[JSON.stringify({record:true,categories:['banking','trading'],results:[],weights:{}}),'sbi-kyc-update.example','zerodha-vip.example www.zerodha-vip.example','','calm-garden.example'].join('\n'),p=spawnSync(process.execPath,[require.resolve('../patrol-run.cjs')],{input,encoding:'utf8'});assert.equal(p.status,0,p.stderr)
 const d=JSON.parse(p.stdout.trim().split('\n').pop()).done;assert.deepEqual(d.map(x=>[x.category,x.counts.read,x.counts.targets]),[['banking',3,1],['trading',3,1]],'a name and its www form are one name')
})
test('the last list is as it was when the rules were finished',()=>{
 const fs=require('node:fs'),t=fs.readFileSync(require('node:path').join(__dirname,'../../qa/unseen/names.py'),'utf8'),later=t.slice(t.indexOf('LATER={')),part=k=>later.split(`'${k}':'''`)[1].split("'''")[0].trim().split(/\s+/).map(n=>n+'.example')
 assert.equal(run('banking',part('banking')).counts.targets,16);assert.equal(run('trading',part('trading')).counts.targets,12);for(const c of ['banking','trading'])assert.equal(run(c,part('honest')).counts.targets,0)
})
