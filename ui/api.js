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
 if(!r.ok)throw Object.assign(Error(body?.message||'KAVAL could not do that.'),{status:r.status,fields:body?.fields||[]})
 return body
}
const post=(path,data)=>call(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data||{})})
const form=(file,fields={})=>{const f=new FormData;for(const [k,v] of Object.entries(fields))f.append(k,v);f.append('file',file);return f}
const batch=b=>({batchId:b.batchId,source:b.name,data:b.rows,campaigns:b.campaigns,notJoined:b.notJoined,trend:b.trend,warnings:b.warnings||[],repeat:b.repeat,decisions:new Map(Object.entries(b.decisions||{}))})
const local=(text,source)=>{const r=Kaval.review(Kaval.parseCSV(text),{demoWatchlist:true});return {batchId:'',source,data:r.results,campaigns:r.campaigns,notJoined:r.notJoined,trend:r.trend,warnings:[],decisions:new Map}}
const SETS={demo:()=>[demoData,'Practice complaints'],six:()=>[sample,'Six linked complaints'],sites:()=>[siteExamples,'Site examples']}
const recorded=()=>(globalThis.RECORDED?.captures||[])
return {
 app,local,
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
  return Kaval.checkNotice(d,{now:new Date().toISOString(),decision:s.decisions.get(r.id)?.state,complaintId:r.id,sites:sitesOf(r),watchlist:Kaval.demoWatchlist,capture:c&&{at:c.at,live:c.live}})
 },
 draft:(s,d,r)=>post('drafts',{batchId:s.batchId,id:r.id,...d}),
 docUrl:ref=>'/api/v1/drafts/'+encodeURIComponent(ref)+'.docx',
 verify:(ref,code)=>post('verify',{ref,code}),
 history:()=>app?call('history'):Promise.resolve(null)
}})()
