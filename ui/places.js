// Places: where complaints come from, which districts hold parts of the same scam, and where a bank or
// phone company says an ID or number belongs. A dot is a district town, never the place of an event.
let placeFilter={type:'',group:'',from:'',to:''},placePicked='',placeAll=false
const leadOf=id=>{const c=state.campaigns.find(c=>c.id===id);return c?tidy(c.lead):id}
function placeMapHTML(p){
 const size=n=>4+Math.sqrt(n)*2.7,num={},targets={},out=[],wide=innerWidth<900?9.7:7.4,tall=innerWidth<900?12:9
 for(const d of p.districts)num[d.name]=d.count
 for(const s of p.spots){const t=targets[s.place]??={n:0,from:{},clues:[]};t.n+=s.count;t.clues.push(s);for(const f of s.from)if(f.name!==s.place)t.from[f.name]=(t.from[f.name]||0)+f.n}
 const known=[...new Set([...Object.keys(num),...Object.keys(targets)])],r=d=>num[d]?size(num[d]):4
 let i=0
 for(const [to,t] of Object.entries(targets))for(const [from,n] of Object.entries(t.from)){
  const [a,b]=XY(PLACE[from]),[x,y]=XY(PLACE[to]),l=Math.hypot(x-a,y-b)||1,k=(i++%2?1:-1)*Math.min(.24,22/l+.1),on=!placePicked||placePicked===from||placePicked===to
  out.push(`<path class="arc ${on?'':'dim'}" pathLength="1" style="stroke-width:${Math.min(3.4,1+n*.45).toFixed(1)};animation-delay:${i*14}ms" d="M${a.toFixed(1)} ${b.toFixed(1)}Q${((a+x)/2+(y-b)*k).toFixed(1)} ${((b+y)/2-(x-a)*k).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}"/>`)
 }
 // Names: the picked place first, then where clues lead, then the busiest. A name that would cover another is left out.
 const boxes=known.map(d=>{const [x,y]=XY(PLACE[d]),q=r(d)+(targets[d]?8:0);return [x-q,y-q,x+q,y+q,d]}),names=[]
 for(const d of [...new Set([placePicked,...Object.keys(targets),...p.districts.map(d=>d.name)].filter(d=>known.includes(d)))])for(const side of [1,-1]){
  const [x,y]=XY(PLACE[d]),gap=r(d)+(targets[d]?11:5),w=d.length*wide,a=side>0?x+gap:x-gap-w,b=[a,y-tall,a+w,y+tall]
  if(a<2||a+w>506||boxes.some(o=>o[4]!==d&&o[0]<b[2]&&o[2]>b[0]&&o[1]<b[3]&&o[3]>b[1]))continue
  boxes.push([...b,d+' name']);names.push(`<text x="${(x+side*gap).toFixed(1)}" y="${(y+4.5).toFixed(1)}" text-anchor="${side<0?'end':'start'}">${e(d)}</text>`);break
 }
 return `<svg viewBox="0 0 510 620" role="group" aria-label="Map of Tamil Nadu with ${plural(p.districts.length,'district')}. The list beside it has the same facts."><path class="lattice" d="${DOTS()}"/><path class="sweep" d="${DOTS()}"/>${out.join('')}
 ${known.sort((a,b)=>r(b)-r(a)).map(d=>{const [x,y]=XY(PLACE[d]),q=r(d)+6,t=targets[d];return `<g class="town ${d===placePicked?'picked':''}" data-town="${e(d)}" tabindex="0" role="button" aria-label="${e(d)}, ${plural(num[d]||0,'complaint')}${t?', '+plural(t.clues.length,'clue')+' placed here':''}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${Math.max(13,q)}" fill="transparent"/>${num[d]?`<circle class="d ${d===placePicked?'hub':''}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r(d).toFixed(1)}"/>`:''}${t?`<path class="gem" d="M${x.toFixed(1)} ${(y-q).toFixed(1)}l${q.toFixed(1)} ${q.toFixed(1)}l${(-q).toFixed(1)} ${q.toFixed(1)}l${(-q).toFixed(1)} ${(-q).toFixed(1)}z"/>`:''}<title>${e(d)}: ${plural(num[d]||0,'complaint')}${t?'. '+plural(t.clues.length,'clue')+' placed here by a source':''}</title></g>`}).join('')}${names.join('')}</svg>`
}
function townHTML(p){
 const d=p.districts.find(d=>d.name===placePicked),here=p.spots.filter(s=>s.place===placePicked)
 if(!d&&!here.length){
  const top=p.districts[0]?.count||1,shown=p.districts.slice(0,placeAll?99:11)
  return `<h2>${plural(p.total,'complaint')} in ${plural(p.districts.length,'district')}</h2><p>Press a district to see more.</p><div class="towns">${shown.map(d=>`<button data-town="${e(d.name)}"><b>${e(d.name)}</b><span class="track"><i style="width:${d.count/top*100}%"></i></span><span>${d.count}</span></button>`).join('')||'<p>No complaints match these choices.</p>'}</div>${p.districts.length>shown.length?`<button id="placeAll">Show all ${p.districts.length}</button>`:''}`
 }
 const near=p.pairs.filter(x=>x.a===placePicked||x.b===placePicked).slice(0,5)
 return `<button id="placeBack">Back to all districts</button><h2 style="margin-top:14px">${e(placePicked)}</h2><p>${d?`${plural(d.count,'complaint')}${d.first?`, ${day(d.first)} to ${day(d.last)}`:''}.`:'No complaints from here.'}</p>
 ${d?`<ul class="why">${d.types.map(t=>`<li>${e(t.label)} <b>${t.n}</b></li>`).join('')}</ul><p style="margin:12px 0 6px"><b>Read them</b></p><div class="sites" style="margin:0">${d.ids.slice(0,12).map(id=>`<button data-case="${e(id)}">${e(id)}</button>`).join('')}${d.ids.length>12?`<span class="soft">and ${d.ids.length-12} more</span>`:''}</div>`:''}
 ${here.length?`<h3 style="margin:18px 0 4px">Placed here by a source</h3><ul class="why">${here.map(s=>`<li><span class="id">${e(tidy(s.value))}</span><br><span class="soft">${e(s.label)} ${e(s.ref)}. Named in ${plural(s.count,'complaint')}.</span></li>`).join('')}</ul>`:''}
 ${near.length?`<h3 style="margin:18px 0 4px">Shares a scam with</h3><p>${e(list(near.map(x=>x.a===placePicked?x.b:x.a)))}.</p>`:''}`
}
async function drawPlaces(){
 const s=state,box=$('view-places');let x={records:[]}
 if(!box.firstChild)box.innerHTML='<div class="page"><p>Reading the places</p></div>'
 try{x=await others(s)}catch(err){fail(err)}
 if(s!==state)return
 if(placeFilter.group&&!s.campaigns.some(c=>c.id===placeFilter.group))placeFilter.group=''
 const p=Kaval.places(s.data,{...placeFilter,records:x.records}),kinds=[...new Map(s.data.filter(r=>r.type?.label).map(r=>[r.type.id,r.type.label])).entries()].sort((a,b)=>a[1]<b[1]?-1:1),f=placeFilter,on=Object.values(f).some(Boolean)
 if(placePicked&&!p.districts.some(d=>d.name===placePicked)&&!p.spots.some(q=>q.place===placePicked))placePicked=''
 const opt=(v,t,cur)=>`<option value="${e(v)}" ${v===cur?'selected':''}>${e(t)}</option>`,lost=[...p.unknown.map(u=>`${e(u.name)} (${plural(u.ids.length,'complaint')})`),...p.away.map(a=>`${e(a.place)} (<span class="id">${e(tidy(a.value))}</span>)`)]
 const pairs=p.pairs.slice(0,8)
 box.innerHTML=`<div class="page"><form class="filters" id="placeForm"><label>Kind of scam<select name="type">${opt('','All kinds',f.type)}${kinds.map(([v,t])=>opt(v,t,f.type)).join('')}</select></label><label>Linked group<select name="group">${opt('','All complaints',f.group)}${s.campaigns.slice(0,30).map(c=>opt(c.id,tidy(c.lead)+' ('+c.complaints.length+')',f.group)).join('')}</select></label><label>From<input type="date" name="from" value="${e(f.from)}"></label><label>To<input type="date" name="to" value="${e(f.to)}"></label>${on?'<button type="button" id="placeClear">Clear</button>':''}${can('download')?'<button type="button" class="primary" id="mapFile">Save map file</button>':''}</form>
 <div class="placehero"><figure class="map"><div id="placeMap">${placeMapHTML(p)}</div><figcaption class="legend"><span><i class="dot"></i>Complaints. Bigger means more.</span><span><i class="gem"></i>A bank or phone company places an ID or number here.</span></figcaption></figure><div class="beside" id="town" aria-live="polite">${townHTML(p)}</div></div>
 <div class="two"><section class="panel"><h2>Where the money and phones lead</h2><p>What banks and phone companies wrote back. It may be a rented account, so it is a place to ask, not a suspect's home.</p>${p.spots.length?`<div class="scroll"><table><tr><th>Clue</th><th>Placed in</th><th>Who says so</th><th class="num">Complaints</th></tr>${p.spots.slice(0,10).map(q=>`<tr><td class="id">${e(tidy(q.value))}</td><td><button class="plain" data-town="${e(q.place)}">${e(q.place)}</button></td><td>${e(q.label)}<br><span class="soft">${e(q.ref)}, ${day(q.on)}</span></td><td class="num">${q.count}</td></tr>`).join('')}</table></div>`:`<p>Nothing yet. Add a bank or phone company reply under <a href="#sources">Connections</a>.</p>`}</section>
 <section class="panel"><h2>Districts that should talk</h2><p>Each pair holds complaints from the same linked group.</p>${pairs.length?`<div class="scroll"><table><tr><th>Districts</th><th>What they share</th><th class="num">Complaints</th></tr>${pairs.map(q=>`<tr><td><b>${e(q.a)}</b> and <b>${e(q.b)}</b></td><td class="id">${q.groups.slice(0,3).map(g=>e(leadOf(g))).join('<br>')}</td><td class="num">${q.count}</td></tr>`).join('')}</table></div>${p.pairs.length>8?`<p class="soft">And ${p.pairs.length-8} more pairs.</p>`:''}`:'<p>No two districts share a linked group here.</p>'}</section></div>
 <p class="soft">A dot is the district town. It is never the place where something happened. ${lost.length?'<b>Not on the map:</b> '+lost.join(', ')+'.':''} ${p.noDate?plural(p.noDate,'complaint')+' without a date '+(p.noDate===1?'is':'are')+' left out while a date is chosen.':''}</p></div>`
}
{const box=$('view-places'),town=ev=>ev.target.closest?.('[data-town]')
async function pickTown(name){placePicked=name;await drawPlaces();(name?$('placeBack'):box.querySelector('.towns button'))?.focus({preventScroll:true})}
box.onchange=ev=>{if(ev.target.name in placeFilter){placeFilter[ev.target.name]=ev.target.value;const n=ev.target.name;drawPlaces().then(()=>box.querySelector(`[name=${n}]`).focus())}}
box.onsubmit=ev=>ev.preventDefault()
box.onkeydown=ev=>{const t=town(ev);if(t?.tagName==='g'&&(ev.key==='Enter'||ev.key===' ')){ev.preventDefault();pickTown(t.dataset.town)}}
box.onclick=async ev=>{
 const t=town(ev),b=ev.target.closest('button')
 if(t)pickTown(t.dataset.town===placePicked?'':t.dataset.town)
 else if(b?.dataset.case)openCase(b.dataset.case)
 else if(b?.id==='placeBack')pickTown('')
 else if(b?.id==='placeAll'){placeAll=true;drawPlaces()}
 else if(b?.id==='placeClear'){placeFilter={type:'',group:'',from:'',to:''};drawPlaces()}
 else if(b?.id==='mapFile'){$('msg').textContent='';b.disabled=true;try{await Api.mapFile(state,placeFilter);delete drawn.history;note('The map file was saved. Programs such as QGIS can open it.')}catch(err){fail(err)}b.disabled=false}
}}
