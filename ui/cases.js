// Cases: one case, one folder of records, and questions about them. Every line of an answer names the file and row it came from.
// This part needs no network and no patrol. The single page carries two practice cases and reads them by itself.
let caseNow=null,caseTab='ask',caseForm=null,caseWait='',caseOpenAll=new Set,stepsAll=false
const caseGrid=t=>t.trimEnd().split(/\r?\n/).map((l,i)=>[i+1,l.match(/("([^"]|"")*"|[^,]*)(,|$)/g).slice(0,-1).map(x=>x.replace(/,$/,'').replace(/^"|"$/g,'').replace(/""/g,'"'))]).filter(([,c])=>c.some(Boolean))
const caseHere=(()=>{
 let all=null
 const load=()=>all||=Kaval.practiceCases().map((p,k)=>{
  const files=p.files.map((f,i)=>{const rows=f.text?caseGrid(f.text):[],x=f.text?Kaval.readRecords(rows):{kind:'other',why:'This is an old .xls workbook. Open it in Excel and save it as .xlsx.',records:[],rejected:[],warnings:[]},ok=x.kind!=='other';return {id:k+'-'+i,name:f.name,size:f.text?.length||f.hex.length/2,kind:x.kind,kindName:Kaval.recordKinds()[x.kind],state:ok?'read':f.text?'failed':'unsupported',why:ok?'':x.why,records:x.records.length,rejected:x.rejected.length,warnings:x.warnings,readSha:ok,rows,list:x.records,bad:x.rejected}})
  const good=files.filter(f=>f.readSha);return {...p,id:'here-'+k,mine:true,here:true,owner:'',version:1,files,good,index:Kaval.caseIndex(good.map(f=>({name:f.name,kind:f.kind,records:f.list}))),chat:[],papers:[],templates:[],kinds:Kaval.recordKinds()}})
 const more=c=>({known:c.known,others:load().filter(x=>x!==c).map(x=>({id:x.id,number:x.number,index:x.index}))}),of=id=>load().find(c=>c.id===id),named=c=>c.good.map(f=>({id:f.id,name:f.name}))
 const view=c=>{const I=c.index,x=more(c);c.look||={strip:Kaval.caseStrip(I),found:Kaval.caseFindings(I,x),steps:Kaval.caseSteps(I,x),examples:Kaval.caseExamples(I),examplesTa:Kaval.caseExamples(I,true),first:I.first,last:I.last,counts:{calls:I.calls.length,sessions:I.sessions.length,people:I.people.length,money:I.money.length},files:named(c)};return c}
 return {
  list:async()=>load().map(c=>({id:c.id,number:c.number,station:c.station,district:c.district,mine:true,here:true,owner:'',files:c.files.length,read:c.good.length,asked:c.chat.length,touched:''})),one:async id=>view(of(id)),
  ask:async(id,q)=>{const c=of(id),last=[...c.chat].reverse().find(a=>a.tool&&!a.unread),r=Kaval.askCase(q,c.index,{...more(c),last:last&&{tool:last.tool,args:last.args}}),a={...r,question:q,n:r.n,id:c.chat.length+1,at:new Date().toISOString(),person:'You',files:named(c)};c.chat.push(a);return a},
  line:async(id,file,row)=>{const f=of(id).files.find(f=>f.id===file),i=f.rows.findIndex(([n])=>n===row),first=Math.min(...[...f.list,...f.bad].map(r=>r.row)),head=f.rows.filter(([n])=>n<first).at(-1),l=([row,cells])=>({row,cells});return {file:f.name,sha:'',row,head:head?l(head):null,lines:f.rows.slice(Math.max(0,i-2),i+3).filter(r=>r!==head).map(l)}},
  refused:async(id,file)=>{const f=of(id).files.find(f=>f.id===file);return f.bad.map(b=>({...b,cells:f.rows.find(([n])=>n===b.row)?.[1]||[]}))}
 }
})()
const caseUrl=(id,rest='')=>'dossiers/'+encodeURIComponent(id)+rest
const caseApi=Api.app?{
 list:()=>Api.call('dossiers').then(r=>r.cases),one:id=>Api.call(caseUrl(id)),open:d=>Api.post('dossiers',d),practice:()=>Api.post('dossiers/practice'),folders:p=>Api.call('dossiers/folders?path='+encodeURIComponent(p)),save:(id,d)=>Api.post(caseUrl(id),d),
 scan:id=>Api.post(caseUrl(id,'/scan')),kind:(id,f,kind)=>Api.post(caseUrl(id,'/files/'+f),{kind}),read:(id,files)=>Api.post(caseUrl(id,'/read'),{files}),job:id=>Api.call(caseUrl(id,'/job')),stop:id=>Api.post(caseUrl(id,'/stop')),
 ask:(id,question)=>Api.post(caseUrl(id,'/ask'),{question}),line:(id,f,row)=>Api.call(caseUrl(id,`/lines?file=${encodeURIComponent(f)}&row=${row}`)),refused:(id,f)=>Api.call(caseUrl(id,'/refused?file='+encodeURIComponent(f))),paper:(id,kind,fields)=>Api.post(caseUrl(id,'/papers'),{kind,fields}),template:file=>Api.call('templates',{method:'POST',body:Api.form(file)})
}:caseHere
// ---- One value of an answer, in words ----
const pretty=n=>Kaval.caseShow.number(String(n)),caseDay=(d,ta)=>Kaval.caseShow.day(d,ta),rupee=p=>Kaval.rupees(p)
const secsText=(s,ta)=>s<60?s+(ta?' நொடி':' s'):s<3600?Math.floor(s/60)+(ta?' நிமிடம் ':' min ')+(s%60?s%60+(ta?' நொடி':' s'):''):Kaval.caseShow.length(s,ta)
function cellText(v,t,ta){
 if(v==null||v==='')return ''
 if(typeof v==='object'&&!Array.isArray(v)){const [k,x]=Object.entries(v)[0];return cellText(x,({num:'num',secs:'secs',time:'time',day:'day',phone:'phone'})[k]||'text',ta)+(v.times?(ta?`, ${v.times} முறை`:`, ${plural(v.times,'time')}`):'')}
 if(t==='way')return (Kaval.CALL_WAYS[v]||Kaval.CALL_WAYS.unknown)[ta?1:0]
 if(t==='side')return ({in:['came in','வந்தது'],out:['went out','சென்றது']})[v][ta?1:0]
 if(Array.isArray(v))return t==='phones'?v.map(pretty).join(', '):v.length===2&&(t==='text'||t==='label')?v[ta?1:0]:v.join(', ')
 if(t==='phone'||t==='any')return pretty(v)
 if(t==='time')return `${+v.slice(8,10)}/${+v.slice(5,7)}/${v.slice(0,4)}${v.length>10?' '+v.slice(11,16):''}`
 if(t==='day')return caseDay(v,ta);if(t==='money')return rupee(v);if(t==='secs')return secsText(v,ta)
 if(t==='gap')return secsText(Math.abs(v),ta).trim()+(v>=0?ta?' முன்':' before':ta?' பின்':' after')
 return t==='num'?Number(v).toLocaleString('en-IN'):String(v)
}
const spotName=(name,row)=>/\.pdf$/i.test(name)&&row>=1000?`page ${Math.floor(row/1000)}, line ${row%1000}`:String(row)
// Which file and which row. Each number opens that row as it stands in the file.
function citeHTML(files,src,total,most=4){
 const by=new Map;for(const [f,row] of src.slice(0,most)){if(!by.has(f))by.set(f,[]);by.get(f).push(row)}
 return `<span class="cite">${[...by].map(([f,rows])=>`<span>${e(files[f]?.name||'')}, row ${rows.map(r=>`<button class="plain" data-line="${e(files[f]?.id||'')}|${r}" title="Show this row">${spotName(files[f]?.name||'',r)}</button>`).join(', ')}</span>`).join(' ')}${total>most?` <span>and ${(total-most).toLocaleString('en-IN')} more</span>`:''}</span>`
}
function caseAnswerHTML(a,newest){
 const ta=a.lang!=='en',t=ta?1:0,all=caseOpenAll.has(String(a.id)),show=all?a.rows:a.rows?.slice(0,newest?8:3)||[],wide=(a.cols||[]).filter(c=>!['num','money'].includes(c.t)),under=(a.cols||[]).length>3
 const from=r=>`${citeHTML(a.files||caseNow.look.files,r.src,r.srcN??r.src.length)}${r.letter&&Api.app?`<button class="small" data-letter="${e(JSON.stringify(r.letter))}">Write the letter</button>`:''}`
 // Two times on the same day: the second one needs no date.
 const cells=r=>{let day='';return r.cells.map((v,i)=>{const {t:kind}=a.cols[i];let x=cellText(v,kind,ta);if(kind==='time'){const [d,...rest]=x.split(' ');if(day===d&&rest.length)x=rest.join(' ');day=d}return `<td class="${wide.includes(a.cols[i])?'':'num'} t-${kind}">${e(x)}</td>`}).join('')}
 return `<article class="said ${newest?'new':''}" data-answer="${a.id}"><p class="asked"><b>${e(a.question)}</b><span class="soft">${a.person&&Api.app?e(a.person)+', ':''}${ist(a.at)}</span></p>
 ${a.advice?'<p class="answer warn"><b>Advice only</b><span>The Legal Cell must check every section before it is used.</span></p>':''}
 <p class="saying" ${ta?'lang="ta"':''}>${e(a.say[ta?'ta':'en'])}</p>${a.lang==='mix'?`<p class="soft">${e(a.say.en)}</p>`:''}${a.note?`<p class="soft">${e(a.note[t])}</p>`:''}
 ${a.paper?`<p class="acts">${Api.app?`<button class="primary" data-fill="${e(a.paper)}">Fill in the ${a.paper==='report'?'report':a.paper==='summary'?'summary':'letter'}</button>`:'<span class="soft">Papers are made by the KAVAL app.</span>'}</p>`:''}
 ${show.length?`<div class="scroll"><table class="facts-table"><thead><tr>${a.cols.map(c=>`<th class="${wide.includes(c)?'':'num'}" ${ta?'lang="ta"':''}>${e(c[ta?'ta':'en'])}</th>`).join('')}${under?'':`<th>${ta?'மூலம்':'Where it is written'}</th>`}</tr></thead><tbody>${show.map(r=>under?`<tr>${cells(r)}</tr><tr class="from"><td colspan="${a.cols.length}">${ta?'மூலம்:':'Written in'} ${from(r)}</td></tr>`:`<tr>${cells(r)}<td>${from(r)}</td></tr>`).join('')}</tbody></table></div>`:''}
 ${a.rows?.length>show.length?`<p><button data-all="${a.id}">Show ${a.rows.length} lines</button></p>`:''}${show.length&&show.length===a.rows.length&&a.n>show.length?`<p class="soft">The first ${a.rows.length} of ${Number(a.n).toLocaleString('en-IN')} lines. Name a day or a number to see others.</p>`:''}
 ${a.tries?`<div class="tries">${a.tries.map(q=>`<button data-ask="${e(q)}">${e(q)}</button>`).join('')}</div>`:''}${a.sign&&newest?'<p class="soft fineprint">A sign to check, not proof of who did it.</p>':''}${a.aiTry?`<p class="soft fineprint">The last one is a guess by the AI on this computer. It is often wrong, so press it only if it is what you meant.</p>`:''}</article>`
}
// ---- The whole case on one sheet: a dash for each hour with calls, a diamond for each payment ----
const DASH=['#175a44','#2f9470','#86d3b1','#f2fff9'],dashOf=n=>DASH[n>=8?3:n>=4?2:n>=2?1:0]
let stripEnd=null
// On the first screen the same picture of a practice case is only an ornament (art).
function drawStrip(c,S,incident,art){
 stripEnd?.();if(!c||!S)return
 const box=c.parentElement,tip=$('stripTip'),x=c.getContext('2d'),at=new Map(S.cells.map(([d,h,n])=>[d*24+h,n])),dayText2=d=>new Date(Date.parse(S.from+'T00:00:00Z')+d*864e5).toISOString().slice(0,10),began=performance.now(),long=calm()?0:1500,hit=incident&&Math.round((Date.parse(incident)-Date.parse(S.from))/864e5);let raf=0,hover=null,W=0,H=0
 const L=art?0:62,T=12,B=art?4:26,geo=()=>{const w=(W-L-8)/S.days,h=(H-T-B)/24;return {w,h,px:d=>L+d*w,py:h1=>T+h1*h}}
 function paint(now){
  raf=0;if(!c.isConnected)return stripEnd?.();const k=Math.min(2,devicePixelRatio||1),r=box.getBoundingClientRect();W=r.width;H=c.clientHeight;if(W<L+60||H<80)return;/* no room yet; the size watcher calls again */if(c.width!==Math.round(W*k)||c.height!==Math.round(H*k)){c.width=Math.round(W*k);c.height=Math.round(H*k)}
  x.setTransform(k,0,0,k,0,0);x.clearRect(0,0,W,H);const {w,h,px,py}=geo(),front=long?easeBoth(clamp((now-began)/long))*(S.days+3):1e9,gap=w>7?Math.min(5,w*.2):w>3?1:0,dash=Math.max(2,h-3.5)
  x.fillStyle='#0a3327';x.fillRect(L,py(0),W-L-8,h*5);x.fillRect(L,py(23),W-L-8,h)
  x.font='13px "Segoe UI Variable Text","Segoe UI",sans-serif';x.textBaseline='middle';x.textAlign='right';x.fillStyle='#b9d6ca';if(!art)for(const [q,n] of [[0,'12 am'],[6,'6 am'],[12,'noon'],[18,'6 pm']])x.fillText(n,L-10,py(q)+h/2)
  if(w>5){x.fillStyle='#0f4433';for(let d=0;d<S.days;d++)for(let q=0;q<24;q++)if(!at.has(d*24+q))x.fillRect(px(d)+w/2-.8,py(q)+h/2-.8,1.6,1.6)}
  for(const [d,q,n] of S.cells){if(d>front)continue;const near=long?clamp(1-(front-d)/3):0;x.fillStyle=near>.02?'#fffbe6':dashOf(n);x.beginPath();x.roundRect(px(d)+gap/2,py(q)+(h-dash)/2,Math.max(1,w-gap),dash,Math.min(3,dash/2,w/2));x.fill()}
  if(hit>=0&&hit<S.days){x.strokeStyle='#ffffffb0';x.lineWidth=1.5;x.setLineDash([5,5]);x.strokeRect(px(hit)-1,T-4,Math.max(w,3)+2,H-T-B+8);x.setLineDash([])}
  for(const [d,q,p,side] of S.pays){if(d>front)continue;const s=clamp(3+Math.sqrt(p/100)/42,4,10),cx=px(d)+w/2,cy=q==null?H-B+3:py(q);x.beginPath();x.moveTo(cx,cy-s);x.lineTo(cx+s,cy);x.lineTo(cx,cy+s);x.lineTo(cx-s,cy);x.closePath();x.lineWidth=2;x.strokeStyle='#04241a';if(side==='out'){x.fillStyle='#ffc812';x.fill();x.stroke()}else{x.fillStyle='#04241a';x.fill();x.strokeStyle='#ffc812';x.stroke()}}
  x.textAlign='center';x.fillStyle='#b9d6ca';const every=Math.max(1,Math.ceil(64/w));if(!art)for(let d=0;d<S.days;d+=every)if(px(d)+w/2>L+18&&px(d)+w/2<W-24)x.fillText(day(dayText2(d)),px(d)+w/2,H-9)
  if(hover){x.strokeStyle='#fff';x.lineWidth=2;x.strokeRect(px(hover.d)-1,py(hover.q)-1,Math.max(w,3)+2,h+2)}
  if(long&&front<S.days+3)raf=requestAnimationFrame(paint)
 }
 const again=()=>{raf||=requestAnimationFrame(paint)},find=ev=>{const r=c.getBoundingClientRect(),{w,h}=geo(),d=Math.floor((ev.clientX-r.left-L)/w),q=Math.floor((ev.clientY-r.top-T)/h);return d>=0&&d<S.days&&q>=0&&q<24?{d,q}:null}
 if(!art)c.onpointermove=ev=>{const p=find(ev);if(p?.d===hover?.d&&p?.q===hover?.q)return;hover=p;again();tip.hidden=!p;c.style.cursor=p?'pointer':'';if(!p)return
  const n=at.get(p.d*24+p.q)||0,pay=S.pays.filter(m=>m[0]===p.d&&m[1]!=null&&Math.floor(m[1])===p.q),r=c.getBoundingClientRect(),{px,py,h}=geo(),hr=v=>(v%12||12)+(v%24<12?' am':' pm')
  tip.innerHTML=`<b>${e(caseDay(dayText2(p.d)))}, ${hr(p.q)} to ${hr(p.q+1)}</b><span>${n?plural(n,'call or message','calls and messages'):'No calls'}</span>${pay.map(m=>`<span class="sun">${e(rupee(m[2]))} ${m[3]==='out'?'went out':'came in'} at ${m[4].slice(11,16)}</span>`).join('')}`
  const left=px(p.d)+20;tip.style.left=(left+230>r.width?px(p.d)-230:left)+'px';tip.style.top=Math.max(0,py(p.q)-10)+'px'}
 if(!art)c.onpointerleave=()=>{hover=null;tip.hidden=true;again()};if(!art)c.onclick=ev=>{const p=find(ev);if(p){tip.hidden=true;askNow('Show the calls on '+caseDay(dayText2(p.d)))}}
 const grow=new ResizeObserver(again);grow.observe(box);stripEnd=()=>{cancelAnimationFrame(raf);grow.disconnect();stripEnd=null};again()
}
// ---- The list of cases ----
function caseListHTML(all){
 const one=all.length===1
 return `<div class="page"><section class="yard caseTop" data-light><div class="yardtop"><div class="yardtext"><h2>${all.length?`${plural(all.length,'case')}. <span class="sun">Which one?</span>`:'One case, one folder. <span class="sun">Ask it anything.</span>'}</h2><p>KAVAL reads call records, internet records, subscriber forms and bank statements. You ask in Tamil or English. Every answer shows the file and the row it came from. The files themselves are never changed.</p><div class="acts">${Api.app?`<button class="go" data-act="new">Open a case</button><button class="again" data-act="practice">Use the practice cases</button>`:'<span class="palenote">These two cases are invented. The KAVAL app reads folders on your own computer.</span>'}</div></div><div class="caseart"><canvas id="caseArt" aria-hidden="true"></canvas></div></div>
 ${all.length?`<div class="bays">${all.map(c=>`<button class="bay" data-case="${e(c.id)}"><span class="bayname">${e(c.number)}</span><small>${e(c.station)}</small><span class="casefacts"><span><b>${c.read}</b> of ${plural(c.files,'file')} read</span><span><b>${c.asked}</b> ${c.asked===1?'question':'questions'}</span></span><small>${c.touched?'Last used '+ist(c.touched):e(c.district)}${c.mine?'':'. '+e(c.owner)}${c.here?'':'. <b class="sun">The folder is missing</b>'}</small></button>`).join('')}</div>`:''}</section>
 <section class="panel"><h2>What it can answer</h2><div class="threeways">${[['Who and how often','Who was called most, on which days, at night, only once, or from the same handset.'],['Calls beside money','Which calls came within five minutes of a payment, and where money came in and left at once.'],['Across your cases','Which number, handset, account or payment ID is also in another case of yours.']].map(([h,p])=>`<div><h3>${h}</h3><p>${p}</p></div>`).join('')}</div></section></div>`
}
// ---- One case ----
const STATEWORD={waiting:['warn','Waiting'],read:['good','Read'],failed:['bad','Not read'],unsupported:['','Cannot be read'],changed:['bad','Changed since it was read'],missing:['bad','No longer in the folder']}
const sizeText=n=>n<1024?n+' bytes':n<1048576?Math.round(n/1024)+' KB':(n/1048576).toFixed(1)+' MB'
function caseHeadHTML(c){
 const n=c.look?.counts,S=c.look?.strip
 return `<section class="yard caseTop" data-light><div class="casehead"><div><button class="again small" data-act="back">All cases</button><h2>${e(c.number.replace(/ \(practice\).*/,''))} <span class="sun">${e(c.district)}</span></h2><p>${e(c.station)}${c.mine?'':'. Case of '+e(c.owner)}</p>${c.description?`<p class="story-short">${e(c.description)}</p>`:''}</div>
 ${n?`<dl class="casenums">${[[n.calls,'calls and messages'],[n.money,'payments'],[n.sessions,'internet sessions'],[n.people,'subscriber forms']].map(([v,t])=>`<div><dd data-n="${v}">${v}</dd><dt>${t}</dt></div>`).join('')}</dl>`:''}</div>
 ${S?`<figure class="strip"><canvas id="caseStrip" role="img" aria-label="${e(`Calls for each hour of ${plural(S.days,'day')} from ${caseDay(S.from)}, with ${plural(S.pays.length,'payment')}. The same is in the answer to: which days were busiest?`)}"></canvas><div id="stripTip" class="striptip" hidden></div><figcaption><span><i style="background:${DASH[0]}"></i>1 call</span><span><i style="background:${DASH[1]}"></i>2 to 3</span><span><i style="background:${DASH[2]}"></i>4 to 7</span><span><i style="background:${DASH[3]}"></i>8 or more in one hour</span><span><i class="dia"></i>Money out</span><span><i class="dia in"></i>Money in</span>${c.incident?'<span><i class="frame"></i>Day of the incident</span>':''}<button class="plain" data-ask="Which days were busiest?">Show it as a table</button></figcaption></figure>`:`<p class="answer onnight"><b>No records read yet</b><span>Go to Files, choose the ones you need and press Read.</span></p>`}</section>
 <div class="casetabs" role="tablist" aria-label="Parts of this case">${tabsHTML(c)}</div>`
}
const tabsHTML=c=>[['ask','Ask'],['files','Files'],['papers','Papers']].map(([k,t])=>`<button role="tab" id="tab-${k}" aria-controls="caseBody" aria-selected="${caseTab===k}" data-tab="${k}">${t}${k==='files'?` <span>${c.files.length}</span>`:k==='papers'&&c.papers.length?` <span>${c.papers.length}</span>`:''}</button>`).join('')
function askHTML(c){
 const l=c.look,chat=[...c.chat].reverse();if(!l)return `<section class="panel"><h2>Read the files first</h2><p>KAVAL answers only from the records of this case.</p><button class="primary" data-tab="files">Go to Files</button></section>`
 const ex=(tamil?l.examplesTa:l.examples).slice(0,6)
 return `<div class="caseask"><div class="stack"><form class="casequestion" id="caseQuestion"><label for="caseQ">Ask this case</label><div><input id="caseQ" name="q" autocomplete="off" maxlength="500" placeholder="Which calls were between 2 am and 4 am?"><button class="go">Ask</button></div><div class="tries">${ex.map(q=>`<button type="button" data-ask="${e(q)}" ${tamil?'lang="ta"':''}>${e(q)}</button>`).join('')}</div></form>
 <div id="caseTalk" aria-live="polite">${caseWait?`<article class="said new waiting"><p class="asked"><b>${e(caseWait)}</b></p><p class="saying soft">Looking through the records<span class="dots"></span></p></article>`:''}${chat.map((a,i)=>caseAnswerHTML(a,!i&&!caseWait)).join('')||(caseWait?'':'<p class="soft quietline">No questions yet. Your questions stay with this case and are never mixed with another one.</p>')}</div></div>
 <div class="stack"><section class="panel"><h2>What to do next</h2>${l.steps.length?`<ol class="nextsteps ${stepsAll?'all':''}">${l.steps.map(s=>`<li><b>${e(s.do[0])}</b><p>${e(s.why[0])}</p>${s.src.length?citeHTML(l.files,s.src,s.srcN??s.src.length,2):''}<div class="acts">${s.letter&&Api.app?`<button class="small" data-letter="${e(JSON.stringify(s.letter))}">Write the letter</button>`:''}${s.q?`<button class="small" data-ask="${e(s.q)}">Show me</button>`:''}</div></li>`).join('')}</ol>${l.steps.length>4&&!stepsAll?`<button data-act="steps">Show all ${l.steps.length}</button>`:''}`:'<p>KAVAL sees no open lead in these records.</p>'}</section>
 <section class="panel"><h2>What stands out</h2><p>Signs to check. They do not prove who did what.</p><ul class="why">${l.found.map(f=>`<li><button class="plain" data-ask="${e(f.q)}">${e(f.say[0])}</button></li>`).join('')||'<li>Nothing stands out.</li>'}</ul></section></div></div>`
}
function filesHTML(c){
 const app=Api.app,pick=c.files.filter(f=>app&&!['unsupported','missing'].includes(f.state)),wait=pick.filter(f=>f.state!=='read').length,j=c.job&&!c.job.done?c.job:null,used=c.files.reduce((n,f)=>n+(f.records||0),0),bad=c.files.reduce((n,f)=>n+(f.rejected||0),0)
 return `<section class="panel"><div class="filehead"><div><h2>${plural(c.files.length,'file')} in the folder</h2><p class="soft">${app?`<span class="id">${e(c.folder)}</span>${c.here?'':' <b class="red">This folder is not there now.</b>'}`:'Practice files built into this page.'}</p></div>${app?`<div class="acts"><button data-act="scan" ${j?'disabled':''}>Look in the folder again</button><button class="primary" data-act="read" ${j||!pick.length?'disabled':''}>Read the chosen files</button></div>`:''}</div>
 <div id="caseJob" role="status">${j?jobHTML(j):''}</div>
 <div class="scroll"><table class="filetable"><thead><tr>${app?'<th><span class="sr">Choose</span></th>':''}<th>File</th><th>Kind of record</th><th>State</th><th class="num">Lines used</th><th class="num">Not used</th></tr></thead><tbody>${c.files.map(f=>{const [cls,word]=STATEWORD[f.state],can=pick.includes(f),say=f.why||(f.state==='changed'?'The file is different from the one KAVAL read. The answers still use the old one. Read it again.':f.state==='missing'?'The answers still use what KAVAL read before.':(f.warnings||[]).join(' '));return `<tr data-file="${e(f.id)}">${app?`<td>${can?`<input type="checkbox" name="pick" value="${e(f.id)}" aria-label="Choose ${e(f.name)}" ${f.state!=='read'&&f.state!=='failed'||!wait&&f.state==='read'?'checked':''}>`:''}</td>`:''}<td><b>${e(f.name)}</b><br><span class="soft">${sizeText(f.size)}${f.sha?`, SHA-256 <span class="id" title="${e(f.sha)}">${e(f.sha.slice(0,12))}</span>`:''}</span>${say?`<p class="filesay">${e(say)}</p>`:''}</td><td>${can?`<select data-kind aria-label="Kind of ${e(f.name)}">${Object.entries({...c.kinds,other:'Not a record'}).map(([k,t])=>`<option value="${k}" ${k===f.kind?'selected':''}>${e(t)}</option>`).join('')}</select>${f.said?`<br><span class="soft">Chosen by ${e(f.said)}</span>`:''}`:e(f.kindName||'')}</td><td><em class="${cls}">${word}</em></td><td class="num">${f.records!=null&&f.readSha?f.records.toLocaleString('en-IN'):''}</td><td class="num">${f.rejected?`<button class="plain" data-refused="${e(f.id)}">${f.rejected}</button>`:f.readSha?'0':''}</td></tr>`}).join('')}</tbody></table></div>
 ${used?`<p class="soft">${used.toLocaleString('en-IN')} lines are used in the answers. ${bad?plural(bad,'line')+' could not be used. Press the number to see each one and the reason.':'No line was left out.'}</p>`:''}</section>
 ${app?`<section class="panel"><details class="casedetails"><summary>Change the details of this case</summary><form id="caseDetails" class="fields">${detailFields(c)}<div class="acts"><button class="primary">Save</button></div></form></details></section>`:''}`
}
const detailFields=c=>`<div class="pair"><label>Police station<input name="station" required maxlength="120" value="${e(c.station||'')}"></label><label>District<input name="district" required maxlength="60" value="${e(c.district||'')}"></label></div><label>Day of the incident<input name="incident" type="date" value="${e(c.incident||'')}"></label><label>Phone numbers of the person who complained<input name="known" maxlength="200" value="${e((c.known||[]).join(', '))}" placeholder="So KAVAL does not suggest asking about them"></label><label>What happened, in a few words<textarea name="description" rows="3" maxlength="2000">${e(c.description||'')}</textarea></label>`
const jobHTML=j=>`<div class="jobline"><progress max="${j.of}" value="${j.at}"></progress><span>Reading ${e(j.now||'the files')}. ${j.at} of ${j.of} done${j.failed?', '+j.failed+' could not be read':''}.</span><button class="small" data-act="stop">Stop</button></div>`
// ---- Papers ----
const PAPERKINDS={telecom:['Letter to a phone company','Call records, subscriber form, internet records'],bank:['Letter to a bank','Statement, holder, linked numbers'],report:['Investigation report','Findings, answers you choose, source files'],summary:['Case summary','Findings and next steps on one or two pages'],template:['Your own Word template','Fills the places you marked']}
const LETTERASKS={telecom:[['cdr','Call records, with handset and tower'],['caf','Subscriber form'],['ipdr','Internet records'],['imei','All numbers used in the handset']],bank:[['statement','Statement with times'],['holder','Who holds the account'],['linked','Linked numbers, IDs and accounts'],['logins','Online logins']]}
function paperFormHTML(c){
 const f=caseForm||={kind:'telecom'},k=f.kind,l=c.look,letter=LETTERASKS[k],t=k==='template'&&c.templates.find(t=>t.id===f.template)
 return `<form id="casePaper" class="fields"><div class="paperpick" role="radiogroup" aria-label="Kind of paper">${Object.entries(PAPERKINDS).map(([id,[a,b]])=>`<label class="pickcard"><input type="radio" name="kind" value="${id}" ${id===k?'checked':''}><b>${a}</b><small>${b}</small></label>`).join('')}</div>
 ${k!=='template'?`<label>Language<select name="lang"><option value="en">English</option><option value="ta" ${f.lang==='ta'?'selected':''}>தமிழ்</option></select></label>`:''}
 ${letter?`<label>Who it goes to<input name="to" maxlength="300" value="${e(f.to||'')}" placeholder="${k==='telecom'?'Name of the company, Nodal Officer':'Name of the bank and branch, Manager'}"></label><label>${k==='telecom'?'Phone or handset numbers':'Accounts or payment IDs'}<input name="things" maxlength="600" value="${e(f.things||'')}" placeholder="Put a comma between two of them"></label><div class="pair"><label>First day<input type="date" name="start" value="${e(f.start??l?.first??'')}"></label><label>Last day<input type="date" name="end" value="${e(f.end??l?.last??'')}"></label></div><fieldset><legend>What you ask for</legend>${letter.map(([id,t])=>`<label class="tick"><input type="checkbox" name="asks" value="${id}" ${(f.asks||letter.slice(0,2).map(x=>x[0])).includes(id)?'checked':''}>${t}</label>`).join('')}</fieldset><label>Legal power for this request<input name="law" maxlength="300" value="${e(f.law||'')}" placeholder="You write this. KAVAL never fills it in."></label><label>Your file number, if there is one<input name="reference" maxlength="120" value="${e(f.reference||'')}"></label>`:''}
 ${k==='report'?`<fieldset><legend>Answers to put in the report</legend>${c.chat.filter(a=>a.rows?.length).slice(-20).reverse().map(a=>`<label class="tick"><input type="checkbox" name="answers" value="${a.id}" ${(f.answers||[]).includes(String(a.id))?'checked':''}>${e(a.question)}</label>`).join('')||'<p class="soft">Ask the case something first, then choose the answers here.</p>'}</fieldset><label>Your remarks<textarea name="remarks" rows="4" maxlength="4000">${e(f.remarks||'')}</textarea></label>`:''}
 ${k==='template'?`<label>Template<select name="template"><option value="">${c.templates.length?'Choose one':'None added yet'}</option>${c.templates.map(x=>`<option value="${e(x.id)}" ${x.id===f.template?'selected':''}>${e(x.name)}</option>`).join('')}</select></label><p class="soft">Use a Word file. Write each place to fill like this: <span class="id">{{case number}}</span>. KAVAL fills in the case number, station, district, incident date, description, officer and today. It asks you for the rest. <button type="button" class="plain" data-act="template">Add a template</button></p>${t?t.ask.map(n=>`<label>${e(n[0].toUpperCase()+n.slice(1))}<input name="v:${e(n)}" maxlength="500" value="${e(f.values?.[n]||'')}"></label>`).join('')||'<p>Nothing more to fill in.</p>':''}`:''}
 <p id="paperMsg" class="red" role="alert"></p><div class="acts"><button class="primary">Make the paper</button><span class="soft">KAVAL never sends it.</span></div></form>`
}
function papersHTML(c){
 if(!Api.app)return '<section class="panel"><h2>Papers need the KAVAL app</h2><p>The app writes letters to phone companies and banks, a case summary and an investigation report, in English or Tamil. It also fills in your own Word templates. This page saves nothing, so it makes no papers.</p></section>'
 return `<div class="caseask"><section class="panel"><h2>Write a paper</h2><p>KAVAL tells you what is missing. A paper with an empty place is never made.</p>${paperFormHTML(c)}</section>
 <section class="panel"><h2>Papers of this case</h2>${c.papers.length?`<ul class="paperlist">${c.papers.map(p=>`<li><b>${e(p.title)}</b> <em>Version ${p.version}</em><p class="soft">${e(p.by)}, ${ist(p.at)}</p><div class="acts">${Object.keys(p.files).map(x=>`<button class="small" data-save="${e(p.id)}.${x}">${({docx:'Word',pdf:'PDF',txt:'E-mail text'})[x]}</button>`).join('')}</div></li>`).join('')}</ul><p class="soft">An old version is never replaced. KAVAL checks the SHA-256 of a file before it hands it out.</p>`:'<p>None yet. They will be listed here, each version on its own.</p>'}</section></div>`
}
const bodyHTML=c=>caseTab==='files'?filesHTML(c):caseTab==='papers'?papersHTML(c):askHTML(c)
function drawCaseBody(){if(!$('caseBody'))return;const q=$('caseQ')?.value;$('caseBody').innerHTML=bodyHTML(caseNow);if(q&&$('caseQ'))$('caseQ').value=q;$('caseBody').setAttribute('aria-labelledby','tab-'+caseTab);document.querySelector('.casetabs').innerHTML=tabsHTML(caseNow)}
async function drawCases(){
 const box=$('view-cases');if(!can('case')){box.innerHTML='<div class="page"><section class="panel"><h2>Case records are for officers and supervisors</h2><p>Your role cannot open them, and this is on purpose. An administrator looks after the accounts and never sees a case.</p></section></div>';return}
 try{
  if(!caseNow){stripEnd?.();box.innerHTML=caseListHTML(await caseApi.list());if(innerWidth>1000){const [c]=await caseHere.list();drawStrip($('caseArt'),(await caseHere.one(c.id)).look.strip,'',true)}return}
  box.innerHTML=`<div class="page">${caseHeadHTML(caseNow)}<div id="caseBody" role="tabpanel" aria-labelledby="tab-${caseTab}">${bodyHTML(caseNow)}</div></div>`;drawStrip($('caseStrip'),caseNow.look?.strip,caseNow.incident);if(caseNow.job&&!caseNow.job.done)followJob()
 }catch(err){fail(err)}
}
async function openDossier(id,tab='ask'){caseNow=await caseApi.one(id);caseTab=caseNow.look?tab:'files';caseForm=null;caseOpenAll.clear();stepsAll=false;await drawCases();arrive($('view-cases'));scrollTo(0,0)}
async function askNow(q){
 q=q.trim();if(!q||caseWait)return
 const id=caseNow.id;caseTab='ask';caseWait=q;$('msg').textContent='';drawCaseBody();$('caseQ').value='';const slow=setTimeout(()=>{const s=document.querySelector('.said.waiting .saying');if(s)s.innerHTML='Still looking. The local AI is helping to choose the right search<span class="dots"></span>'},2500)
 try{const a=await caseApi.ask(id,q);if(caseNow?.id===id&&!caseNow.chat.includes(a))caseNow.chat.push(a)}catch(err){fail(err)}finally{clearTimeout(slow);caseWait='';if(caseNow?.id===id&&caseTab==='ask'){drawCaseBody();const t=$('caseTalk');if(t&&t.getBoundingClientRect().top>innerHeight*.8)t.scrollIntoView({block:'center',behavior:calm()?'auto':'smooth'})}}
}
let caseFollow=0
async function followJob(){
 const id=caseNow.id,turn=++caseFollow
 try{for(;;){const j=await caseApi.job(id);if(turn!==caseFollow||caseNow?.id!==id)return;if(j.done){caseNow=await caseApi.one(id);if(caseNow.look&&!j.failed&&!j.stopped)note(`${plural(j.read,'file')} read.`);else note(`${plural(j.read,'file')} read, ${j.failed} not read.${j.stopped?' You stopped it. What was read is kept.':' The reason is beside each one.'}`);return drawCases()}caseNow.job=j;if($('caseJob'))$('caseJob').innerHTML=jobHTML(j);await new Promise(r=>setTimeout(r,400))}}catch(err){fail(err)}
}
// ---- Small windows: a new case, a row of a file, refused lines ----
function caseWindow(html,wide){const d=$('caseBox');d.className=wide?'wide':'';d.innerHTML=html;if(!d.open)d.showModal()}
let walkAt=''
async function walk(path){const p=await caseApi.folders(path);walkAt=p.path;const box=$('walk');if(!box)return;box.innerHTML=`${p.path?`<button type="button" data-walk="${e(p.up??'')}">Up</button>`:''}${p.folders.map(f=>`<button type="button" data-walk="${e(f.path)}">${e(f.name)}</button>`).join('')||'<span class="soft">No folders inside.</span>'}`;if(p.path){$('caseBox').querySelector('[name=folder]').value=p.path;$('walkSay').textContent=p.files?plural(p.files,'file')+' here that KAVAL can read.':'No file here that KAVAL can read.'}}
function newCase(){
 caseWindow(`<h2 id="caseBoxTitle">Open a case</h2><p>One case belongs to one folder. KAVAL only reads it. Nothing in it is changed.</p><form id="newCase" class="fields"><label>Crime number<input name="number" required maxlength="60" placeholder="118/2026"></label>${detailFields({})}<label>Folder of this case<input name="folder" required maxlength="400" placeholder="D:\\Cases\\118-2026" autocomplete="off" spellcheck="false"></label><div id="walk" class="walk"></div><p id="walkSay" class="soft"></p><p id="caseMsg" class="red" role="alert"></p><div class="actions"><button type="button" data-act="shut">Close</button><button class="primary">Open the case</button></div></form>`)
 walk('').catch(()=>{})
}
async function showLine(file,row){
 const r=await caseApi.line(caseNow.id,file,+row),n=Math.max(...[r.head,...r.lines].filter(Boolean).map(l=>l.cells.length)),line=(l,cls='')=>`<tr class="${cls}"><th scope="row">${spotName(r.file,l.row)}</th>${Array.from({length:n},(_,i)=>`<td>${e(l.cells[i]||'')}</td>`).join('')}</tr>`
 caseWindow(`<h2 id="caseBoxTitle">${e(r.file)}, ${/\.pdf$/i.test(r.file)?'':'row '}${spotName(r.file,r.row)}</h2><p>As it stands in the file.${r.sha?` SHA-256 when it was read: <span class="id">${e(r.sha)}</span>`:''}</p><div class="scroll"><table class="sheet">${r.head?line(r.head,'heads'):''}${r.lines.map(l=>line(l,l.row===r.row?'here':'')).join('')}</table></div><div class="actions"><button data-act="shut">Close</button></div>`,true)
}
async function showRefused(file){const f=caseNow.files.find(f=>f.id===file),l=await caseApi.refused(caseNow.id,file);caseWindow(`<h2 id="caseBoxTitle">Lines that could not be used</h2><p>${e(f.name)}. They are left out of every count.</p><div class="scroll"><table><thead><tr><th>Row</th><th>Why</th><th>What stands there</th></tr></thead>${l.map(r=>`<tr><td class="keep">${spotName(f.name,r.row)}</td><td>${e(r.why)}</td><td class="id">${e(r.cells.filter(Boolean).join(' | '))}</td></tr>`).join('')}</table></div><div class="actions"><button data-act="shut">Close</button></div>`,true)}
const startLetter=l=>{const things=[...(l.numbers||[]),...(l.imeis||[]),...(l.payees||[]).map(p=>p.includes(', ')?p.split(', ').at(-1):p)].join(', ');caseForm={kind:l.kind,things,to:l.to||'',lang:l.lang||'',...(l.imeis?{asks:['imei','caf']}:{}),...(l.kind==='bank'?{asks:['statement','holder']}:{})};caseTab='papers';drawCaseBody();$('caseBody').scrollIntoView({block:'start',behavior:calm()?'auto':'smooth'})}
function readPaperForm(){const f=$('casePaper'),d=new FormData(f),o={...Object.fromEntries(d),values:{}};for(const k of Object.keys(o))if(k.startsWith('v:')){o.values[k.slice(2)]=o[k];delete o[k]}for(const k of ['asks','answers'])if(f.querySelector(`[name=${k}]`))o[k]=d.getAll(k);return o}
{const box=$('view-cases'),d=$('caseBox')
const casePress=async ev=>{
 const b=ev.target.closest('button');if(!b||b.type==='submit'&&b.form)return;const k=b.dataset
 try{
  if(k.line){const i=k.line.lastIndexOf('|');return await showLine(k.line.slice(0,i),k.line.slice(i+1))}
  if(k.walk!==undefined)return await walk(k.walk)
  if(k.case)return await openDossier(k.case)
  if(k.ask)return await askNow(k.ask)
  if(k.tab){caseTab=k.tab;drawCaseBody();$('tab-'+k.tab).focus();return}
  if(k.all){caseOpenAll.add(k.all);return drawCaseBody()}
  if(k.refused)return await showRefused(k.refused)
  if(k.letter)return startLetter(JSON.parse(k.letter))
  if(k.fill){const a=caseNow.chat.find(a=>a.paper===k.fill&&b.closest('[data-answer]').dataset.answer===String(a.id)),g=a?.args||{};return startLetter({kind:['bank','report','summary'].includes(k.fill)?k.fill:'telecom',numbers:[g.number,g.other,g.imei].filter(Boolean),payees:k.fill==='bank'?[g.vpa,g.account].filter(Boolean):[],to:g.company?g.company+', Nodal Officer':'',lang:g.inTamil?'ta':''})}
  if(k.save){await Api.download('/api/v1/'+caseUrl(caseNow.id,'/papers/'+k.save));return}
  if(k.act==='steps'){stepsAll=true;return drawCaseBody()}
  if(k.act==='shut')return d.close()
  if(k.act==='back'){caseNow=null;await drawCases();return scrollTo(0,0)}
  if(k.act==='new')return newCase()
  if(k.act==='practice'){b.disabled=true;note('Writing two invented folders and reading them.');caseNow=await caseApi.practice();caseTab='ask';caseForm=null;note('');await drawCases();return arrive(box)}
  if(k.act==='scan'){b.disabled=true;caseNow=await caseApi.scan(caseNow.id);const s=caseNow.scan;note(`${plural(s.files,'file')} found. ${s.new} new, ${s.changed} changed, ${s.gone} gone.${s.more?' This folder has more than 2,000 files. Only the first ones are listed.':''}`);return await drawCases()}
  if(k.act==='read'){const pick=[...box.querySelectorAll('[name=pick]:checked')].map(x=>x.value);b.disabled=true;caseNow.job=await caseApi.read(caseNow.id,pick);$('caseJob').innerHTML=jobHTML(caseNow.job);return await followJob()}
  if(k.act==='stop'){b.disabled=true;return void await caseApi.stop(caseNow.id)}
  if(k.act==='template'){const i=document.createElement('input');i.type='file';i.accept='.docx';i.onchange=async()=>{if(!i.files[0])return;try{const t=await caseApi.template(i.files[0]);if(!caseNow.templates.some(x=>x.id===t.id))caseNow.templates.push(t);caseForm={kind:'template',template:t.id};drawCaseBody()}catch(err){$('paperMsg').textContent=err.message}};i.click()}
 }catch(err){b.disabled=false;note('');d.open&&$('walkSay')?$('walkSay').textContent=err.message:fail(err)}
}
box.onclick=casePress;d.onclick=casePress
box.onkeydown=ev=>{const t=ev.target.closest('[data-tab][role=tab]'),way={ArrowRight:1,ArrowLeft:-1}[ev.key];if(!t||!way)return;ev.preventDefault();const all=['ask','files','papers'];caseTab=all[(all.indexOf(t.dataset.tab)+way+3)%3];drawCaseBody();$('tab-'+caseTab).focus()}
box.onchange=async ev=>{
 const t=ev.target;try{
  if(t.matches('[data-kind]')){caseNow=await caseApi.kind(caseNow.id,t.closest('[data-file]').dataset.file,t.value);note('Saved. Read the file again to use it this way.');drawCaseBody()}
  else if(t.name==='kind'&&t.form?.id==='casePaper'){caseForm={kind:t.value};drawCaseBody();document.querySelector(`#casePaper [value=${t.value}]`)?.focus()}
  else if(t.name==='template'){caseForm={kind:'template',template:t.value};drawCaseBody()}
 }catch(err){fail(err)}
}
box.onsubmit=async ev=>{
 ev.preventDefault();const f=ev.target;try{
  if(f.id==='caseQuestion')return await askNow(f.q.value)
  if(f.id==='caseDetails'){caseNow=await caseApi.save(caseNow.id,{...Object.fromEntries(new FormData(f)),expectedVersion:caseNow.version});note('Saved.');return await drawCases()}
  if(f.id==='casePaper'){const v=readPaperForm(),b=f.querySelector('.primary');b.disabled=true;$('paperMsg').textContent='';for(const x of f.querySelectorAll('[aria-invalid]'))x.removeAttribute('aria-invalid')
   try{const p=await caseApi.paper(caseNow.id,v.kind,{...v,answers:(v.answers||[]).map(Number)});caseNow.papers.unshift(p);note(`${p.title}, version ${p.version}, is ready.`);caseForm=v;drawCaseBody()}
   catch(err){b.disabled=false;$('paperMsg').textContent=err.message;for(const n of err.fields||[]){const x=f.querySelector(`[name="${CSS.escape(n)}"],[name="${CSS.escape('v:'+n)}"]`);x?.setAttribute('aria-invalid','true')}f.querySelector('[aria-invalid]')?.focus()}}
 }catch(err){fail(err)}
}
d.onsubmit=async ev=>{ev.preventDefault();const f=ev.target,b=f.querySelector('.primary');b.disabled=true;try{const c=await caseApi.open(Object.fromEntries(new FormData(f)));d.close();caseNow=c;caseTab='files';caseForm=null;await drawCases();arrive(box)}catch(err){b.disabled=false;$('caseMsg').textContent=err.message;for(const n of err.fields||[])f.querySelector(`[name="${n}"]`)?.focus()}}}
