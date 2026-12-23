// Where data comes from. Two modes, always labelled on screen:
//   app   served by the KAVAL program on this computer. Saves decisions, opens Excel, checks real and practice sites.
//   file  this page opened on its own. Same rules, nothing saved, site checks are recordings.
// The app mode never falls back to recorded or sample data when something fails.
const Api=(()=>{
const app=/^https?:$/.test(location.protocol)
async function call(path,options={}){
 let r
 try{r=await fetch('/api/v1/'+path,options)}catch{throw Error('KAVAL has stopped. Start it again with Start-KAVAL, then reload this page.')}
 const body=r.headers.get('content-type')?.includes('json')?await r.json():null
 if(r.status===401&&body?.code==='sign-in')globalThis.onSignedOut?.()
 if(!r.ok)throw Object.assign(Error(body?.message||'KAVAL could not do that.'),{status:r.status,fields:body?.fields||[]})
 return body
}
const post=(path,data)=>call(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data||{})})
const form=(file,fields={})=>{const f=new FormData;for(const [k,v] of Object.entries(fields))f.append(k,v);f.append('file',file);return f}
const batch=b=>({batchId:b.batchId,source:b.name,data:b.rows,campaigns:b.campaigns,notJoined:b.notJoined,trend:b.trend,warnings:b.warnings||[],repeat:b.repeat,decisions:new Map(Object.entries(b.decisions||{}))})
const judgeRows=(rows,marks={})=>Kaval.review(rows,{demoWatchlist:true,marks})
const local=(text,source)=>{const rows=Kaval.parseCSV(text),r=judgeRows(rows);return {batchId:'',source,rows,marks:{},data:r.results,campaigns:r.campaigns,notJoined:r.notJoined,trend:r.trend,warnings:[],decisions:new Map}}
const SETS={demo:()=>[demoData,'Practice complaints'],six:()=>[sample,'Six linked complaints'],sites:()=>[siteExamples,'Site examples']}
const recorded=()=>(globalThis.RECORDED?.captures||[])
// The single page carries the same practice replies the app can load, and the recorded site checks.
let kept=null
const records=()=>kept||=Object.entries(practiceSources).flatMap(([id,text])=>Kaval.readSource(id,text.trim().split('\n').map(l=>l.split(','))).records)
const given=s=>({results:s.data,records:records(),checks:[],captures:recorded().map(c=>({id:c.id,host:c.host,at:c.at,live:c.live})),watchlist:Kaval.watchlist,settled:{},now:new Date().toISOString()})
const query=o=>'?'+new URLSearchParams(Object.entries(o).filter(x=>x[1]!==''&&x[1]!=null))
// Files are fetched first, so a refusal is shown as words and never saved as a broken file.
async function download(url){
 let r
 try{r=await fetch(url)}catch{throw Error('KAVAL has stopped. Start it again with Start-KAVAL, then reload this page.')}
 if(!r.ok){const b=await r.json().catch(()=>null);if(r.status===401)globalThis.onSignedOut?.();throw Error(b?.message||'The file could not be made.')}
 const name=/filename="([^"]+)"/.exec(r.headers.get('content-disposition')||'')?.[1]||'KAVAL-file',a=document.createElement('a');a.href=URL.createObjectURL(await r.blob());a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)
}
return {
 app,local,download,
 session:()=>call('session'),setup:d=>post('setup',d),signIn:(username,password)=>post('session',{username,password}),signOut:()=>post('session/end'),password:(old,password)=>post('session/password',{old,password}),
 people:()=>call('people'),addPerson:d=>post('people',d),changePerson:(id,d)=>post('people/'+encodeURIComponent(id),d),approvers:()=>call('approvers'),
 sources:()=>app?call('sources'):Promise.resolve({connections:CONNECTIONS.map(c=>c.takesFile?{...c,state:'working',stateText:'Working',text:plural(records().filter(r=>r.source===c.id).length,'practice fact')+' built into this page.',files:[]}:c),recent:[]}),
 giveSource:(id,file)=>call('sources/'+id+'/file',{method:'POST',body:form(file)}),practiceSource:id=>post('sources/'+id+'/practice'),removeSource:id=>post('sources/files/'+id+'/remove'),switchSource:(id,on)=>post('sources/'+id+'/switch',{on}),facts:id=>app?call('sources/'+id+'/facts'):Promise.resolve(records().filter(r=>r.source===id)),
 intel:s=>app?call('intel'+query({batchId:s.batchId})):Promise.resolve({...Kaval.intel(given(s)),checks:[],records:records()}),
 answer:d=>post('checks',d),settle:(s,d,trust,reason)=>post('disagreements',{batchId:s.batchId,id:d.id,basis:d.basis,trust,reason}),
 mapFile:(s,f)=>app?download('/api/v1/places.geojson'+query({batchId:s.batchId,type:f.type,group:f.group,since:f.from,until:f.to})):Promise.resolve(save('KAVAL-places.geojson',JSON.stringify(Kaval.geojson(Kaval.places(s.data,{...f,records:records()}),{made:new Date().toISOString(),set:s.source,filters:Object.fromEntries(Object.entries(f).filter(x=>x[1]))}),null,1))),
 checkPackage:(s,d,x)=>{
  if(app)return post('packages/check',{batchId:s.batchId,...d})
  const g=s.campaigns.find(g=>g.id===d.group),ids=g?.complaints||[],of=k=>ids.filter(i=>s.decisions.get(i)?.state===k),yes=of('Flagged'),no=of('Dismissed')
  return Promise.resolve(Kaval.checkPackage({...d,maker:'',approver:''},{complaints:ids.length,flagged:yes.length,dismissed:no.length,waiting:ids.length-yes.length-no.length,disagreements:x.disagreements.filter(q=>q.complaints.some(i=>yes.includes(i)))}))
 },
 sendPackage:(s,d)=>post('packages',{batchId:s.batchId,...d}),papers:()=>app?call('papers'):Promise.resolve([]),paper:ref=>call('papers/'+encodeURIComponent(ref)+'/details'),
 decidePaper:(p,answer,note)=>post('papers/'+encodeURIComponent(p.ref)+'/decide',{answer,note,expectedVersion:p.version}),paperUrl:(ref,kind)=>'/api/v1/papers/'+encodeURIComponent(ref)+'.'+kind,checkFile:file=>call('papers/check-file',{method:'POST',body:form(file)}),
 historyHas:hash=>call('history/has'+query({hash})),
 set:name=>app?post('samples/'+name).then(batch):local(...SETS[name]()),
 batches:()=>app?call('batches'):Promise.resolve([]),
 batch:id=>call('batches/'+encodeURIComponent(id)).then(batch),
 preview:file=>call('preview',{method:'POST',body:form(file)}),
 importFile:(file,sheet,mapping)=>call('batches',{method:'POST',body:form(file,{sheet,mapping:JSON.stringify(mapping)})}).then(batch),
 decide:(s,id,state,reason)=>app?post('decisions',{batchId:s.batchId,id,state,reason,expectedVersion:s.decisions.get(id)?.version||0}):Promise.resolve({state,reason,at:new Date().toISOString(),version:(s.decisions.get(id)?.version||0)+1}),
 evidence:(s,id)=>app?call('cases/'+encodeURIComponent(id)+'/evidence?batchId='+encodeURIComponent(s.batchId)):Promise.resolve(null),
 packUrl:(s,id)=>app?'/api/v1/cases/'+encodeURIComponent(id)+'/pack.zip?batchId='+encodeURIComponent(s.batchId):'',
 sites:()=>app?call('lab/sites'):Promise.resolve(recorded().map(c=>({host:c.host,note:c.note}))),
 captures:()=>app?call('lab/captures'):Promise.resolve(recorded()),
 // Tells the page about every step while a check runs, and hands over the finished check.
 check:async(url,yes,on)=>{
  const wait=ms=>new Promise(r=>setTimeout(r,ms))
  if(app){let j=await post('lab/jobs',{url,yes});on(j);while(!j.done){await wait(350);j=await call('lab/jobs/'+j.id);on(j)}if(j.error)throw Object.assign(Error(j.error.message),{code:j.error.code});return j.capture}
  const host=Kaval.inspectAddress(url).host,c=recorded().find(c=>c.host===host)
  if(!c)throw Error('This page only holds recordings of the practice sites below. It has no recording of that one.')
  const said={address:c.judged?.signs.find(s=>s.part)?.label||'Nothing odd in the address itself',scanner:c.views.scanner.title||c.views.scanner.error,phone:c.views.phone.title||c.views.phone.error,compare:c.result.title},label={address:'Reading the address',scanner:'Opened as a scanner',phone:'Opened as a phone',compare:'Comparing the two pages'},ids=Object.keys(label)
  if(!calm())for(let i=0;i<ids.length;i++){on({host,real:false,recorded:true,steps:ids.map((id,n)=>({id,label:label[id],state:n<i?'ok':n===i?'now':'wait',text:n<i?said[id]:''}))});await wait(300)}
  on({host,recorded:true,capture:c,done:true,steps:[]});return c
 },
 ai:()=>call('ai'),aiStart:()=>post('ai/start'),
 weights:()=>app?call('weights'):Promise.resolve({weights:Kaval.parseWeights('').weights,first:Kaval.parseWeights('').weights,wrong:[],file:'',text:Kaval.weightsText({})}),saveWeights:weights=>post('weights',{weights}),
 // What an officer says about one clue. The rules then run again with it.
 mark:(s,r,d)=>{
  if(app)return post('marks',{batchId:s.batchId,id:r.id,...d}).then(batch)
  const m={...s.marks,[r.id]:{...s.marks[r.id]}},f=Kaval.withMarks(Kaval.extractFindings(r),{},r).find(f=>Kaval.findingKey(f)===d.key),bad=t=>Promise.reject(Error(t)),same=k=>k==='whatsapp'?'phone':k,at=new Date().toISOString()
  if(d.state==='cleared')delete m[r.id][d.key]
  else if(d.state==='added'){const got=Kaval.readClue(d.kind,d.value);if(!got)return bad('KAVAL cannot read that as a phone number, payment ID or site. Check the spelling.');m[r.id][`new:${got.kind}:${d.start}:${d.end}`]={state:'added',...got,start:d.start,end:d.end,reason:d.reason||'',by:'you',at}}
  else if(!f)return bad('That clue is no longer there.')
  else if(d.state==='rejected'&&(d.reason||'').trim().length<3)return bad('Say why it is wrong.')
  else if(d.state==='edited'){const got=Kaval.readClue(f.kind,d.value);if(!got||got.kind!==same(f.kind))return bad('KAVAL cannot read that as the same kind of clue. Check the spelling.');if(got.value===f.value)return bad('That is what KAVAL already read. Press Confirm instead.');m[r.id][d.key]={...f,state:'edited',value:got.value,was:f.value,reason:d.reason||'',by:'you',at}}
  else m[r.id][d.key]={state:d.state,kind:f.kind,value:f.value,start:f.start,end:f.end,reason:d.reason||'',by:'you',at}
  const x=judgeRows(s.rows,m);return Promise.resolve({...s,marks:m,data:x.results,campaigns:x.campaigns,notJoined:x.notJoined,trend:x.trend})
 },
 point:(s,r)=>post('cases/'+encodeURIComponent(r.id)+'/point',{batchId:s.batchId}),
 trials:()=>app?call('trials'):Promise.resolve(globalThis.TRIALS||[]),addTrial:t=>app?post('trials',t):Promise.resolve(globalThis.TRIALS=[{...t,by:'you',at:new Date().toISOString()},...(globalThis.TRIALS||[])]),
 resultsUrl:(s,kind)=>'/api/v1/batches/'+encodeURIComponent(s.batchId)+'/results.'+kind,
 delivered:(p,to)=>post('papers/'+encodeURIComponent(p.ref)+'/delivered',{to,expectedVersion:p.version}),
 read:c=>app?post('lab/captures/'+c.id+'/read'):Promise.resolve(c.ai||{status:'unavailable',reason:'No AI answer was recorded for this site.'}),
 readPicture:file=>call('read-picture',{method:'POST',body:form(file)}),
 shot:v=>!v?.sha256?'':app?'/api/v1/lab/shots/'+v.sha256+'.png':RECORDED.shots[v.sha256]||'',
 checkNotice:async(s,d,r)=>{
  if(app)return post('drafts/check',{batchId:s.batchId,id:r.id,...d})
  const host=/^https?:\/\/(?:www\.)?([^\/?#:]+)/i.exec(d.url||'')?.[1]?.toLowerCase(),c=recorded().find(c=>c.host===host)
  return Kaval.checkNotice(d,{now:new Date().toISOString(),decision:s.decisions.get(r.id)?.state,complaintId:r.id,sites:sitesOf(r),watchlist:Kaval.watchlist,capture:c&&{at:c.at,live:c.live},disagreements:Kaval.intel(given(s)).disagreements})
 },
 draft:(s,d,r)=>post('drafts',{batchId:s.batchId,id:r.id,...d}),
 verify:(ref,code)=>post('verify',{ref,code}),
 history:(q={})=>app?call('history'+query(q)):Promise.resolve(null)
}})()
