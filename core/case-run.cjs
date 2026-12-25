// Reads case records and answers questions about them for the local app, in its own program. No network.
// Each line on stdin is one task {do, ...}. Each line on stdout is its answer {ok} or {error}. The last cases stay in memory.
for(const f of ['engine','campaigns','address','clues','places','sources','money','cases','ask'])require('./'+f+'.js')
const K=globalThis.Kaval,kept=new Map,read=require('readline').createInterface({input:process.stdin,crlfDelay:Infinity})
const get=k=>{const i=kept.get(k);if(i){kept.delete(k);kept.set(k,i)}return i}
const near=(o)=>{const need=[o.key,...(o.others||[]).map(x=>x.key)].filter(k=>!kept.has(k));if(need.length)return {missing:need};return {I:get(o.key),x:{others:(o.others||[]).map(x=>({id:x.id,number:x.number,index:get(x.key)})),known:o.known||[],last:o.last||null}}}
const TASKS={
 read:o=>{const best=Object.entries(o.sheets).map(([sheet,rows])=>({sheet,...K.readRecords(rows,o.only||'')})).sort((a,b)=>b.records.length-a.records.length)[0];return best||{kind:'other',records:[],rejected:[],warnings:[],read:0,why:'There is nothing to read in this file.'}},
 kind:o=>{for(const rows of Object.values(o.sheets)){const k=K.recordKind(rows).kind;if(k!=='other')return k}return 'other'},
 load:o=>{kept.set(o.key,K.caseIndex(o.files));while(kept.size>30)kept.delete(kept.keys().next().value);return true},
 ask:o=>{const g=near(o);if(g.missing)return g;return K.askCase(o.q,g.I,g.x)},
 look:o=>{const g=near(o);if(g.missing)return g;return {strip:K.caseStrip(g.I),found:K.caseFindings(g.I,g.x),steps:K.caseSteps(g.I,g.x),examples:K.caseExamples(g.I),examplesTa:K.caseExamples(g.I,true),own:g.I.own,accounts:g.I.accounts,first:g.I.first,last:g.I.last,counts:{calls:g.I.calls.length,sessions:g.I.sessions.length,people:g.I.people.length,money:g.I.money.length}}},
 help:()=>K.caseToolHelp()
}
read.on('line',line=>{let r;try{const o=JSON.parse(line);if(!Object.hasOwn(TASKS,o.do))throw Error('Unknown task.');r={ok:TASKS[o.do](o)}}catch(x){r={error:x instanceof RangeError?'This file is too large for this computer.':'KAVAL could not read this: '+x.message}}process.stdout.write(JSON.stringify(r)+'\n')}).on('close',()=>process.exit(0))
