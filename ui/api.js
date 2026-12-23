// Where data comes from. Two modes, always labelled on screen:
//   app   served by the KAVAL program on this computer. Saves decisions, opens Excel, checks practice sites.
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
const local=(text,source)=>{const r=Kaval.review(Kaval.parseCSV(text),{demoWatchlist:true});return {batchId:'',source,data:r.results,campaigns:r.campaigns,notJoined:r.notJoined,trend:r.trend,warnings:[],decisions:new Map}}
const SETS={demo:()=>[demoData,'Practice complaints'],six:()=>[sample,'Six linked complaints'],sites:()=>[siteExamples,'Site examples']}
const recorded=()=>(globalThis.RECORDED?.captures||[])
// The single page carries the same practice replies the app can load, and the recorded site checks.
let kept=null
const records=()=>kept||=Object.entries(practiceSources).flatMap(([id,text])=>Kaval.readSource(id,text.trim().split('\n').map(l=>l.split(','))).records)
const given=s=>({results:s.data,records:records(),checks:[],captures:recorded().map(c=>({id:c.id,host:c.host,at:c.at,live:c.live})),watchlist:Kaval.demoWatchlist,settled:{},now:new Date().toISOString()})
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
 visit:url=>{
  if(app)return post('lab/visits',{url})
  const host=url.trim().toLowerCase().replace(/^https?:\/\//,'').replace(/^www\./,'').split(/[\/?#]/)[0],c=recorded().find(c=>c.host===host)
  return c?Promise.resolve(c):Promise.reject(Error('This page only holds recordings of the practice sites below. It cannot visit other sites.'))
 },
 read:c=>app?post('lab/captures/'+c.id+'/read'):Promise.resolve(c.ai||{status:'unavailable',reason:'No AI answer was recorded for this site.'}),
 readPicture:file=>call('read-picture',{method:'POST',body:form(file)}),
 shot:v=>!v?.sha256?'':app?'/api/v1/lab/shots/'+v.sha256+'.png':RECORDED.shots[v.sha256]||'',
 checkNotice:async(s,d,r)=>{
  if(app)return post('drafts/check',{batchId:s.batchId,id:r.id,...d})
  const host=/^https?:\/\/(?:www\.)?([^\/?#:]+)/i.exec(d.url||'')?.[1]?.toLowerCase(),c=recorded().find(c=>c.host===host)
  return Kaval.checkNotice(d,{now:new Date().toISOString(),decision:s.decisions.get(r.id)?.state,complaintId:r.id,sites:sitesOf(r),watchlist:Kaval.demoWatchlist,capture:c&&{at:c.at,live:c.live},disagreements:Kaval.intel(given(s)).disagreements})
 },
 draft:(s,d,r)=>post('drafts',{batchId:s.batchId,id:r.id,...d}),
 verify:(ref,code)=>post('verify',{ref,code}),
 history:(q={})=>app?call('history'+query(q)):Promise.resolve(null)
}})()
