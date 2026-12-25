// Reads questions about the first practice case from standard input and says how KAVAL understood each one. Used by qa/measure.py.
const base=require('path').join(__dirname,'..','core');for(const f of ['engine','campaigns','address','clues','places','sources','money','cases','ask','casepile'])require(base+'/'+f+'.js')
const K=globalThis.Kaval,cells=l=>l.match(/("([^"]|"")*"|[^,]*)(,|$)/g).slice(0,-1).map(x=>x.replace(/,$/,'').replace(/^"|"$/g,'').replace(/""/g,'"')),rows=t=>t.trimEnd().split(/\r?\n/).map((l,i)=>[i+1,cells(l)]).filter(([,c])=>c.some(Boolean))
const read=K.practiceCases()[0].files.filter(f=>f.text).map(f=>({name:f.name,...K.readRecords(rows(f.text))})).filter(f=>f.kind!=='other'),I=K.caseIndex(read)
let t='';process.stdin.on('data',d=>t+=d).on('end',()=>process.stdout.write(JSON.stringify(JSON.parse(t).map(q=>{const r=K.readQuestion(q,I);return {tool:r.tool,args:r.args,lang:r.lang}}))))
