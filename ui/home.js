// Today: the strongest linked group on a map of districts, what to open first, and this week against last week.
const PLACE={Chennai:[80.27,13.08],Coimbatore:[76.96,11.02],Madurai:[78.12,9.93],Tiruchirappalli:[78.7,10.8],Salem:[78.15,11.66],Tirunelveli:[77.7,8.73],Erode:[77.72,11.34],Vellore:[79.13,12.92],Thoothukudi:[78.13,8.8],Dindigul:[77.98,10.36],Thanjavur:[79.13,10.79],Kancheepuram:[79.7,12.83],Tiruppur:[77.34,11.11],Cuddalore:[79.75,11.75],Karur:[78.08,10.96],Namakkal:[78.17,11.22],Theni:[77.48,10.01],Virudhunagar:[77.96,9.58],Nagapattinam:[79.84,10.77],Krishnagiri:[78.21,12.53],Dharmapuri:[78.16,12.13],Kanniyakumari:[77.43,8.18],Nilgiris:[76.7,11.41],Sivaganga:[78.48,9.85],Ramanathapuram:[78.83,9.37],Pudukkottai:[78.82,10.38],Villupuram:[79.49,11.94],Tiruvannamalai:[79.07,12.23],Ariyalur:[79.08,11.14],Perambalur:[78.88,11.23],Tiruvarur:[79.64,10.77],Tiruvallur:[79.91,13.14],Chengalpattu:[79.98,12.69],Ranipet:[79.33,12.93],Tirupathur:[78.57,12.49],Kallakurichi:[78.96,11.74],Tenkasi:[77.31,8.96],Mayiladuthurai:[79.65,11.1]}
const COAST=[[80.3,13.5],[80.33,13.1],[80.2,12.6],[79.95,12.15],[79.83,11.9],[79.77,11.6],[79.85,11.15],[79.86,10.75],[79.87,10.3],[79.45,10.3],[79.25,10.1],[79.1,9.75],[78.95,9.45],[79.2,9.28],[79.32,9.2],[78.75,9.22],[78.4,9.08],[78.18,8.8],[78.13,8.5],[77.85,8.2],[77.55,8.06],[77.2,8.27],[77.1,8.45],[77.28,8.75],[77.18,9],[77.3,9.4],[77.2,9.6],[77.17,9.9],[77.25,10.15],[77.12,10.33],[76.85,10.3],[76.9,10.75],[76.73,11],[76.62,11.2],[76.4,11.35],[76.25,11.5],[76.6,11.75],[77,11.78],[77.4,11.75],[77.65,11.95],[77.75,12.15],[77.5,12.4],[77.65,12.65],[77.83,12.75],[78.2,12.7],[78.4,12.6],[78.6,12.95],[78.9,13.05],[79.2,13.15],[79.45,13.3],[79.6,13.17],[79.9,13.35],[80.05,13.5]]
const XY=([lon,lat])=>[(lon-76)*108+14,(13.72-lat)*108]
const inside=(x,y)=>{let on=false;for(let i=0,j=COAST.length-1;i<COAST.length;j=i++){const [a,b]=XY(COAST[i]),[c,d]=XY(COAST[j]);if(b>y!==d>y&&x<(c-a)*(y-b)/(d-b)+a)on=!on}return on}
let lattice='',focusGroup='',playing=0,drawnArcs=new Set()
function mapHTML(c,until=''){
 const rows=until?state.data.filter(r=>r.date&&r.date<=until):state.data,ids=new Set(rows.map(r=>r.id))
 // The state is drawn as rows of dots, the way a kolam starts.
 if(!lattice)for(let y=8,n=0;y<616;y+=10.4,n++)for(let x=(n%2)*6;x<500;x+=12)if(inside(x,y))lattice+=`M${x} ${y.toFixed(1)}h0`
 const count={},here={},unknown=[]
 for(const r of rows)count[r.district]=(count[r.district]||0)+1
 for(const id of c?.complaints||[])if(ids.has(id)){const d=caseOf(id).district;here[d]=(here[d]||0)+1}
 for(const d in count)if(!PLACE[d])unknown.push(d)
 const known=Object.keys(count).filter(d=>PLACE[d]),total=c?groupPlaces(c):[],mine=total.filter(d=>here[d]),hub=total[0],size=n=>4+Math.sqrt(n)*2.7
 const arcs=(here[hub]?mine.slice(1):[]).map(d=>{const i=total.indexOf(d),old=until&&drawnArcs.has(d);const [a,b]=XY(PLACE[hub]),[x,y]=XY(PLACE[d]),l=Math.hypot(x-a,y-b),k=(i%2?1:-1)*Math.min(.26,24/l+.12);return `<path class="arc" pathLength="1" style="${old?'animation:none':until?'':'animation-delay:'+i*60+'ms'}" d="M${a.toFixed(1)} ${b.toFixed(1)}Q${((a+x)/2+(y-b)*k).toFixed(1)} ${((b+y)/2-(x-a)*k).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}"/>`}).join('')
 drawnArcs=new Set(mine)
 // Name the busiest places in this group, skipping any that would sit on top of another name.
 const boxes=known.map(d=>{const [x,y]=XY(PLACE[d]),r=size(count[d]);return [x-r,y-r,x+r,y+r,d]}),names=[]
 for(const d of mine)for(const side of [1,-1]){
  const [x,y]=XY(PLACE[d]),gap=size(count[d])+5,w=d.length*7.4,a=side>0?x+gap:x-gap-w,box=[a,y-9,a+w,y+9,d]
  if(a<2||a+w>508||boxes.some(b=>b[4]!==d&&b[0]<box[2]&&b[2]>box[0]&&b[1]<box[3]&&b[3]>box[1]))continue
  boxes.push([...box.slice(0,4),d+' name']);names.push({d,x:x+side*gap,y:y+4.5,end:side<0});break
 }
 return `<svg viewBox="0 0 510 620" role="img" aria-label="Map of Tamil Nadu. ${e(mine.length?'This group reaches '+list(mine.map(d=>d+' ('+here[d]+')')):'No linked group')}.">
 <path class="lattice" d="${lattice}"/>${arcs}${known.sort((a,b)=>!!here[a]-!!here[b]).map(d=>{const [x,y]=XY(PLACE[d]);return `<circle class="d ${d===hub?'hub':here[d]?'on':''}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${size(count[d]).toFixed(1)}" data-d="${e(d)}"><title>${e(d)}: ${plural(count[d],'complaint')}${here[d]?', '+here[d]+' in this group':''}</title></circle>`}).join('')}
 ${names.map(n=>`<text x="${n.x.toFixed(1)}" y="${n.y.toFixed(1)}" text-anchor="${n.end?'end':'start'}">${e(n.d)}</text>`).join('')}</svg>
 <figcaption><span id="mapNote">Bigger dot, more complaints.</span><br>Simple map, not to scale.${unknown.length?'<br>'+plural(unknown.length,'place')+' not shown.':''}</figcaption>`
}
// Districts of one group, busiest first. The order stays the same while the days play.
function groupPlaces(c){const n={};for(const id of c.complaints){const d=caseOf(id).district;if(PLACE[d])n[d]=(n[d]||0)+1}return Object.keys(n).sort((a,b)=>n[b]-n[a]||(a<b?-1:1))}
const dates=()=>[...new Set(state.data.map(r=>r.date).filter(Boolean))].sort()
function showDay(i){
 const all=dates(),c=state.campaigns.find(c=>c.id===focusGroup)||state.campaigns[0],end=i>=all.length-1
 $('mapBox').innerHTML=mapHTML(c,end?'':all[i]);if(end)$('mapBox').querySelectorAll('.arc').forEach(a=>a.style.animation='none')
 $('mapDay').value=i;$('dayName').textContent=day(all[i])
 if(c){const n=c.complaints.filter(id=>caseOf(id).date<=all[i]).length;$('dayCount').textContent=n+' of '+c.complaints.length+' linked'}
}
function play(){
 clearInterval(playing)
 if(playing){playing=0;$('play').textContent='Play';return}
 let i=0;const last=dates().length-1;drawnArcs=new Set();showDay(0);$('play').textContent='Stop'
 playing=setInterval(()=>{if(!$('play')||view!=='home'){clearInterval(playing);playing=0;return}showDay(++i);if(i>=last){clearInterval(playing);playing=0;$('play').textContent='Play again'}},420)
}
const TONE={rising:'bad',falling:'good',steady:'',few:''},WORD={rising:'Rising',falling:'Falling',steady:'Steady',few:'Too few to say'}
function weeksHTML(){
 const t=state.trend
 if(t.status!=='ok')return `<h2>This week and last week</h2><p>Unknown. ${e(t.reason)}</p>`
 const top=Math.max(1,...t.types.flatMap(x=>[x.now,x.before]))
 return `<h2>This week and last week</h2><p>New complaints by kind of scam.</p><div class="key"><span><i></i>${day(t.now.from)} to ${day(t.now.to)}</span><span><i class="old"></i>${day(t.before.from)} to ${day(t.before.to)}</span></div>
 <div class="weeks">${t.types.map(x=>`<b>${e(x.label)}</b><div class="pair" title="${e(x.label)}: ${x.now} this week, ${x.before} last week"><span><i style="width:${x.now/top*82}%"></i>${x.now}</span><span class="old"><i style="width:${x.before/top*82}%"></i>${x.before}</span></div><em class="${TONE[x.status]}">${WORD[x.status]}</em>`).join('')}</div>`
}
function leadText(c){const k=c.keys.find(k=>k.value===c.lead),name=`<span class="id" style="color:var(--mint)">${e(tidy(c.lead))}</span>`,more=c.keys.length-1;return !k?'They match on two or more weaker clues.':`${k.ids.length===c.complaints.length?'All of them':k.ids.length+' of them'} name ${name}.${more?' '+plural(more,'other shared clue')+(more===1?' ties':' tie')+' the rest together.':''}`}
function firstHTML(){
 const t=new Map(state.trend.types.map(x=>[x.id,x.status])),out=[]
 for(const c of state.campaigns.slice(0,5)){
  const left=c.complaints.filter(id=>!decisionOf(caseOf(id))).length
  if(left)out.push({n:c.complaints.length,title:tidy(c.lead),text:`${c.label} in ${plural(c.districts.length,'district')}. ${left===c.complaints.length?'None reviewed yet':left+' still to review'}.`,badge:c.signs.includes('Look-alike site')?['warn','Look-alike site']:t.get(c.type)==='rising'?['bad','Rising']:null,go:'group',id:c.id})
 }
 const single=state.data.filter(r=>!r.campaign&&!decisionOf(r)&&r.signs.length).sort((a,b)=>b.signs.length-a.signs.length).slice(0,6-out.length)
 for(const r of single)out.push({n:1,title:r.id+', '+r.district,text:'Not linked to others. '+r.signs.map(s=>s.label).join(', ')+'.',badge:null,go:'case',id:r.id})
 return out.length?`<ul class="act">${out.map(a=>`<li><button data-${a.go}="${e(a.id)}"><span class="n">${a.n}</span><b>${e(a.title)}</b>${a.badge?`<em class="${a.badge[0]}">${a.badge[1]}</em>`:''}<small>${e(a.text)}</small></button></li>`).join('')}</ul>`:'<p>Every linked group has been reviewed.</p>'
}
function drawHome(){
 clearInterval(playing);playing=0
 const cs=state.campaigns,c=cs.find(c=>c.id===focusGroup)||cs[0]
 $('view-home').innerHTML=`<div class="page"><div class="hero"><div class="herotext">${c?`<h2>${c.complaints.length} complaints.<br>${plural(c.districts.length,'district')}.<br><span>One trail.</span></h2>
 <p>${leadText(c)} An officer still has to confirm it.</p><button class="go" data-group="${e(c.id)}">See how they connect</button>
 ${cs.length>1?`<div class="pick" role="group" aria-label="Show a group on the map">${cs.slice(0,6).map(x=>`<button data-focus="${e(x.id)}" aria-pressed="${x===c}">${e(x.label)} · ${x.complaints.length}</button>`).join('')}</div>`:''}`:`<h2>${plural(state.data.length,'complaint')} read. No linked groups.</h2><p>No two complaints here share a clue that is strong enough. That does not mean any of them is safe.</p><button class="go" data-go="complaints">Open the complaints</button>`}</div>
 <figure class="map"><div id="mapBox">${mapHTML(c)}</div>${dates().length>1?`<div class="player"><button id="play">Play</button><input type="range" id="mapDay" min="0" max="${dates().length-1}" value="${dates().length-1}" aria-label="Day"><b id="dayName">${day(dates().at(-1))}</b><span id="dayCount"></span></div>`:''}</figure></div>
 <div class="two"><section class="panel"><h2>Open these first</h2><p>Biggest linked groups, then single complaints with the most warning signs.</p>${firstHTML()}</section><section class="panel">${weeksHTML()}</section></div></div>`
}
$('view-home').onclick=ev=>{
 const b=ev.target.closest('button');if(!b)return
 if(b.dataset.focus){focusGroup=b.dataset.focus;drawHome();document.querySelector('.pick [aria-pressed=true]').focus()}
 else if(b.dataset.group){group=b.dataset.group;delete drawn.groups;go('groups')}
 else if(b.dataset.case)openCase(b.dataset.case)
 else if(b.dataset.go)go(b.dataset.go)
 else if(b.id==='play')play()
}
$('view-home').oninput=ev=>{if(ev.target.id==='mapDay'){clearInterval(playing);playing=0;$('play').textContent='Play';showDay(+ev.target.value)}}
$('view-home').onpointerover=ev=>{const t=ev.target.querySelector?.('title');if(ev.target.classList.contains('d')&&t)$('mapNote').textContent=t.textContent}
