// Today: the strongest linked group on the night map, what to open first, and then the story of how KAVAL works.
const placed=r=>Kaval.placeOf(r.district)||r.district
let focusGroup='',playing=0,mapOnHome=null
// Districts of one group, busiest first. The order stays the same while the days play.
function groupPlaces(c){const n={};for(const id of c.complaints){const d=placed(caseOf(id));if(PLACE[d])n[d]=(n[d]||0)+1}return Object.keys(n).sort((a,b)=>n[b]-n[a]||(a<b?-1:1))}
const dates=()=>[...new Set(state.data.map(r=>r.date).filter(Boolean))].sort()
const shownGroup=()=>state.campaigns.find(c=>c.id===focusGroup)||state.campaigns[0]
function mapAt(c,until=''){
 const rows=until?state.data.filter(r=>r.date&&r.date<=until):state.data,ids=new Set(rows.map(r=>r.id)),count={},here={}
 for(const r of rows){const d=placed(r);count[d]=(count[d]||0)+1}
 for(const id of c?.complaints||[])if(ids.has(id)){const d=placed(caseOf(id));here[d]=(here[d]||0)+1}
 const total=c?groupPlaces(c):[],hub=total[0],lost=Object.keys(count).filter(d=>!PLACE[d])
 mapOnHome.show({count,here,start:here[hub]?hub:'',lines:here[hub]?total.slice(1).filter(d=>here[d]).map(d=>[hub,d]):[]})
 $('mapBox').setAttribute('aria-label',`Map of Tamil Nadu. ${total.length?'This group reaches '+list(total.filter(d=>here[d]).map(d=>d+' ('+here[d]+')')):'No linked group'}.`)
 $('mapNote').textContent='A taller post means more complaints.'+(lost.length?' '+plural(lost.length,'place')+' not shown.':'')
}
function showDay(i){
 const all=dates(),c=shownGroup(),end=i>=all.length-1
 mapAt(c,end?'':all[i]);$('mapDay').value=i;$('mapDay').style.setProperty('--at',all.length>1?i/(all.length-1):1);$('dayName').textContent=day(all[i])
 if(c)$('dayCount').textContent=c.complaints.filter(id=>caseOf(id).date<=all[i]).length+' of '+c.complaints.length+' linked'
}
function play(){
 clearInterval(playing)
 if(playing){playing=0;$('play').textContent='Play the days';return}
 let i=0;const last=dates().length-1;showDay(0);$('play').textContent='Stop'
 playing=setInterval(()=>{if(!$('play')||view!=='home'){clearInterval(playing);playing=0;return}showDay(++i);if(i>=last){clearInterval(playing);playing=0;$('play').textContent='Play again'}},480)
}
const TONE={rising:'bad',falling:'good',steady:'',few:''},WORD={rising:'Rising',falling:'Falling',steady:'Steady',few:'Too few to say'}
function weeksHTML(){
 const t=state.trend
 if(t.status!=='ok')return `<h2>This week and last week</h2><p>Unknown. ${e(t.reason)}</p>`
 const top=Math.max(1,...t.types.flatMap(x=>[x.now,x.before]))
 return `<h2>This week and last week</h2><div class="key"><span><i></i>${day(t.now.from)} to ${day(t.now.to)}</span><span><i class="old"></i>${day(t.before.from)} to ${day(t.before.to)}</span></div>
 <div class="weeks">${t.types.map((x,i)=>`<b>${e(x.label)}</b><div class="pair" data-in style="--i:${i}" title="${e(x.label)}: ${x.now} this week, ${x.before} last week"><span><i style="width:${x.now/top*82}%"></i>${x.now}</span><span class="old"><i style="width:${x.before/top*82}%"></i>${x.before}</span></div><em class="${TONE[x.status]}">${WORD[x.status]}</em>`).join('')}</div>`
}
function leadText(c){const k=c.keys.find(k=>k.value===c.lead),name=`<span class="id">${e(tidy(c.lead))}</span>`,more=c.keys.length-1;return !k?'They match on two or more weaker clues.':`${k.ids.length===c.complaints.length?'All of them':k.ids.length+' of them'} name ${name}.${more?' '+plural(more,'other shared clue')+(more===1?' ties':' tie')+' the rest together.':''}`}
function firstHTML(){
 const t=new Map(state.trend.types.map(x=>[x.id,x.status])),out=[],sites=siteList?.sites||[],waiting=sites.filter(s=>s.opened&&s.checked==='Pending'&&['high','critical'].includes(s.level))
 if(Api.app)for(const a of (siteList?.alerts||[]).filter(a=>!a.seen).slice(0,2))out.push({n:'!',title:a.host+' changed',text:a.changes.map(c=>c.label).join(', ')+'.',badge:['bad','Changed'],go:'site',id:a.host})
 const news=dailyNews();if(news)out.push({n:'!',title:`${big(news.fresh)} new ${news.fresh===1?'name':'names'} from the search of new websites`,text:news.top.map(t=>t.name).join(', ')+(news.fresh>news.top.length?' and more.':'.'),badge:['bad','New'],go:'daily',id:'new'})
 for(const c of state.campaigns.slice(0,5-out.length)){
  const left=c.complaints.filter(id=>!decisionOf(caseOf(id))).length
  if(left)out.push({n:c.complaints.length,title:tidy(c.lead),text:`${c.label} in ${plural(c.districts.length,'district')}. ${left===c.complaints.length?'None reviewed yet':left+' still to review'}.`,badge:c.signs.includes('Look-alike site')?['warn','Look-alike site']:t.get(c.type)==='rising'?['bad','Rising']:null,go:'group',id:c.id})
 }
 if(waiting.length)out.push({n:waiting.length,title:waiting.length===1?waiting[0].host:'Websites wait for an officer',text:`${waiting.length===1?'This website has':'They have'} many red flags and nobody has answered yet.`,badge:null,go:waiting.length===1?'site':'go',id:waiting.length===1?waiting[0].host:'sites'})
 const single=state.data.filter(r=>!r.campaign&&!decisionOf(r)&&r.signs.length).sort((a,b)=>b.signs.length-a.signs.length).slice(0,6-out.length)
 for(const r of single)out.push({n:1,title:r.id+', '+r.district,text:'Not linked to others. '+r.signs.map(s=>s.label).join(', ')+'.',badge:null,go:'case',id:r.id})
 return out.length?`<ul class="act">${out.map((a,i)=>`<li data-in style="--i:${i}"><button data-${a.go}="${e(a.id)}"><span class="n">${a.n}</span><b>${e(a.title)}</b>${a.badge?`<em class="${a.badge[0]}">${a.badge[1]}</em>`:''}<small>${e(a.text)}</small></button></li>`).join('')}</ul>`:'<p>Every linked group has been reviewed.</p>'
}
// ---- Scene: every complaint is a dot, and linked ones gather ----
function gather(canvas,labels){
 const rows=state.data,cs=state.campaigns,all=dates(),at=new Map(rows.map((r,i)=>[r.id,i])),mine=rows.map(()=>-1),GOLD=2.39996;cs.forEach((c,g)=>c.complaints.forEach(id=>mine[at.get(id)]=g))
 const pairs=cs.flatMap(c=>[...c.keys.flatMap(k=>k.ids.slice(1).map((id,i)=>[at.get(k.ids[i]),at.get(id)])),...c.weakLinks.map(p=>[at.get(p.a),at.get(p.b)])]).filter(p=>p[0]!==undefined&&p[1]!==undefined)
 let W=0,H=0,A=[],B=[],R=5,Q=5,alone=null,box=null,p=0,over=-1,mouse=null
 function lay(w,h){
  W=w;H=h;const slim=w<820,x0=slim?18:w*.43,x1=w-(slim?18:w*.05),y0=slim?h*.45:h*.13,y1=h*(slim?.93:.86);box={x0,x1,y0,y1};const wide=x1-x0
  const per={};rows.forEach(r=>{const d=r.date||'?';per[d]=(per[d]||0)+1});const cols=[...all,...(per['?']?['?']:[])],most=Math.max(...Object.values(per)),gapX=wide/cols.length;R=Math.max(2.4,Math.min(17,gapX*.36,(y1-y0-34)/most/2.5));const rank={}
  A=rows.map(r=>{const d=r.date||'?',n=rank[d]=(rank[d]||0)+1;return [x0+gapX*(cols.indexOf(d)+.5),y1-26-(n-1)*R*2.5]})
  // The biggest group sits in the middle and the others around it, as large as they fit. Single complaints wait in rows below.
  const LOW=46,HALF=slim?72:80,mx=(x0+x1)/2,singles=mine.filter(g=>g<0).length;let seats=[],step=0
  for(Q=R;;Q--){
   const per=Math.max(1,Math.floor(wide/(Q*2.7))),deep=singles?Math.ceil(singles/per)*Q*2.7+34:0,top=slim?y0:h*.05,low=h*(slim?.97:.95)-deep,my=(top+low)/2,taken=[];alone=singles?{per,y:low+30,x:x0}:null;step=Q*2.3
   seats=cs.map(c=>{const r=step*Math.sqrt(c.complaints.length)*.98+Q+4,a=Math.max(r,HALF);let best=null,b=1e9
    for(let y=top+r;y<=low-r-LOW;y+=8)for(let x=x0+a;x<=x1-a;x+=8){const q=[x-a,y-r,x+a,y+r+LOW];if(taken.some(o=>o[0]-8<q[2]&&o[2]+8>q[0]&&o[1]-8<q[3]&&o[3]+8>q[1]))continue;const d=slim?y*9+x:Math.hypot((x-mx)*.8,y-my);if(d<b){b=d;best={x,y,r,box:q}}}
    if(best)taken.push(best.box);return best})
   if(seats.every(Boolean)||Q<4){seats=seats.map(s=>s||{x:mx,y:my,r:20});break}
  }
  const n=cs.map(()=>0);let m=0
  B=rows.map((r,i)=>{const g=mine[i];if(g>=0){const k=n[g]++,s=seats[g],q=step*Math.sqrt(k+.5)*.98;return [s.x+Math.cos(k*GOLD)*q,s.y+Math.sin(k*GOLD)*q]}const k=m++;return [alone.x+Q+(k%alone.per)*Q*2.7,alone.y+Q+Math.floor(k/alone.per)*Q*2.7]})
  labels.innerHTML=cs.map((c,g)=>`<button data-group="${e(c.id)}" style="left:${seats[g].x.toFixed(0)}px;top:${(seats[g].y+seats[g].r+3).toFixed(0)}px"><b>${plural(c.complaints.length,'complaint')}</b><small>${e(cut(tidy(c.lead),22))}</small></button>`).join('')
 }
 const run=animate(canvas,(c,w,h,time)=>{
  if(Math.abs(w-W)>1||Math.abs(h-H)>1)lay(w,h)
  c.clearRect(0,0,w,h);const join=calm()?1:clamp((p-.2)/.18),spots=A.map((a,i)=>{const late=((i*7919)%97)/97*.12,t=calm()?1:easeBoth(clamp((p-.44-late)/.34)),b=B[i],float=calm()?0:Math.sin(time*.9+i*1.7)*1.3*t;return [mix(a[0],b[0],t),mix(a[1],b[1],t)+float-Math.sin(t*Math.PI)*26]}),gone=clamp((p-.42)/.12)
  // The days, as a base line under the first picture.
  if(gone<1&&all.length&&!calm()){c.globalAlpha=1-gone;c.strokeStyle='#9fb0a7';c.lineWidth=1;c.beginPath();c.moveTo(box.x0,box.y1-10);c.lineTo(box.x1,box.y1-10);c.stroke();c.fillStyle='#46584f';c.font='600 14px "Segoe UI",sans-serif';c.textBaseline='top';c.textAlign='left';c.fillText(day(all[0]),box.x0,box.y1-3);c.textAlign='right';c.fillText(day(all.at(-1)),box.x1,box.y1-3);c.globalAlpha=1}
  if(join){c.strokeStyle='rgba(0,112,77,.42)';c.lineWidth=1.3;pairs.forEach(([a,b],i)=>{const t=clamp(join*1.6-i/pairs.length*.6);if(!t)return;const [x,y]=spots[a],[u,v]=spots[b],mx=(x+u)/2,my=(y+v)/2-Math.hypot(u-x,v-y)*.22*(1-gone);c.beginPath();c.moveTo(x,y);for(let j=1;j<=12*t;j++){const k=j/12;c.lineTo((1-k)**2*x+2*(1-k)*k*mx+k*k*u,(1-k)**2*y+2*(1-k)*k*my+k*k*v)}c.stroke()})}
  if(p>.7&&alone){c.globalAlpha=calm()?1:clamp((p-.72)/.12);c.fillStyle='#46584f';c.font='600 15px "Segoe UI",sans-serif';c.textAlign='left';c.textBaseline='alphabetic';c.fillText('On their own',alone.x,alone.y-9);c.globalAlpha=1}
  over=-1;if(mouse){let near=16;spots.forEach((s,i)=>{const d=Math.hypot(s[0]-mouse[0],s[1]-mouse[1]);if(d<near){near=d;over=i}})}
  const grow=calm()?1:clamp(time*1.4)
  spots.forEach(([x,y],i)=>{const g=mine[i],r=mix(R,Q,calm()?1:easeBoth(clamp((p-.44)/.4)))*(calm()?1:easeOut(clamp(grow*2-i/rows.length))),t=g<0?0:join;c.fillStyle=g<0||!t?'#10201a':t<1?'#07402f':'#00704d';if(g<0&&join)c.globalAlpha=mix(1,.38,join);c.beginPath();c.arc(x,y,i===over?r*1.5:r,0,7);c.fill();c.globalAlpha=1})
  if(over>=0){const r=rows[over],[x,y]=spots[over],s=r.id+', '+r.district;c.font='600 14px "Segoe UI",sans-serif';const w2=c.measureText(s).width+20,left=Math.min(w-w2-6,Math.max(6,x-w2/2)),top=y-R*1.5-36;c.fillStyle='#10201a';c.beginPath();c.roundRect(left,top,w2,28,6);c.fill();c.fillStyle='#fff';c.textAlign='left';c.textBaseline='middle';c.fillText(s,left+10,top+14.5)}
  canvas.style.cursor=over<0?'':'pointer'
 })
 canvas.onpointermove=ev=>{const r=canvas.getBoundingClientRect();mouse=[ev.clientX-r.left,ev.clientY-r.top]};canvas.onpointerleave=()=>{mouse=null};canvas.onclick=()=>{if(over>=0)openCase(rows[over].id)}
 return {to:x=>{p=x;labels.classList.toggle('on',x>.8||calm());if(calm())run.kick()}}
}
// ---- Scene: one address, two faces ----
function facesHTML(){
 const c=(globalThis.RECORDED?.captures||[]).find(c=>c.host==='neithal-lnvest.example');if(!c)return ''
 const pic=v=>RECORDED.shots[v.sha256],flag=c.result.flags[0]
 return `<section class="faces scene" id="faces"><div class="hold"><div class="says"><div class="say"><h2>One address.<br>Two faces.</h2><p>KAVAL opens every address twice. First as a checking computer. This scam shows it a harmless garden blog.</p></div><div class="say"><h2>Now as a phone.</h2><p>The same address, at the same moment, shows a trading scam. It wants an OTP and gives a payment ID.</p></div><div class="say"><h2>It even whispers to AI.</h2><p>A person cannot see this message. It tells AI checkers to call the scam safe. KAVAL shows it to you and does not obey it.</p><button class="go" data-site-check="https://neithal-lnvest.example/login">Check this site yourself</button></div></div>
 <div class="two-faces" aria-hidden="true"><div class="wide-face"><div class="urlbar"><i></i><i></i><i></i><span>neithal-lnvest.example</span></div><img alt="" src="${pic(c.views.scanner)}"><b class="tag">What a checking computer sees</b></div><div class="tall-face"><img alt="" src="${pic(c.views.phone)}">${boxesHTML(c.views.phone)}<b class="tag">What a person sees</b></div>${flag?`<q class="whispered">${e(flag.text)}</q>`:''}</div></div></section>`
}
// ---- Scene: six signs along a road ----
// Palmyra, the state tree, drawn as flat shapes. Everything behind the road moves slower than the signs do.
function palmyra(x,y,s){
 let d='';for(let k=0;k<11;k++){const a=-Math.PI/2+(k-5)*.5,cx=Math.cos(a)*33,cy=Math.sin(a)*27-4;d+=`M0 0L${cx.toFixed(1)} ${cy.toFixed(1)}`;for(let j=-4;j<=4;j++){const b=a+j*.27,o=j%2?21:27;d+=`L${(cx+Math.cos(b)*o).toFixed(1)} ${(cy+Math.sin(b)*o).toFixed(1)}L${(cx+Math.cos(b+.13)*13).toFixed(1)} ${(cy+Math.sin(b+.13)*13).toFixed(1)}`}d+='Z'}
 return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-4 0Q-2.500 90 -6 190H8Q3 90 4 0Z"/><path d="${d}"/></g>`
}
const landHTML=()=>`<div class="land" aria-hidden="true"><svg class="far" viewBox="0 0 2600 300" preserveAspectRatio="xMidYMax slice"><path d="M0 300V190C90 150 150 170 230 120S390 60 480 118 640 190 740 150 880 20 980 72s150 110 250 86 190-128 300-108 160 120 270 122 200-92 310-74 180 104 260 92 150-40 230-30V300Z"/></svg><svg class="near" viewBox="0 0 2600 300" preserveAspectRatio="xMidYMax slice"><path d="M0 300V244C200 206 380 262 620 238S1080 206 1330 240 1840 262 2080 232 2440 214 2600 236V300Z"/>${[[150,86,.86],[236,120,.68],[610,92,.8],[1010,70,.92],[1092,112,.7],[1160,96,.78],[1600,104,.74],[1960,74,.9],[2046,116,.68],[2430,92,.82]].map(a=>palmyra(...a)).join('')}</svg></div>`
function roadHTML(){
 const R=globalThis.RESULTS,F=R?.findings,L=R?.lab,A=R?.ai,G=R?.groups
 const signs=[['Catch a site that hides','Every site is opened twice, as a computer and as a phone.',L&&`${L.caught} of ${L.hiding}`,'hiding practice sites caught','lab'],
 ['An AI nobody can sweet-talk','It only copies words into a form. Fixed rules decide.',A&&`${A.pages-A.kavalFooled} of ${A.pages}`,`tricky scam pages still flagged. An AI alone flagged ${A?A.pages-A.plainFooled:''}.`,'proof'],
 ['A notice that is hard to get wrong','Every check must pass. Then a second, senior officer signs.','12','checks before a draft exists','notices'],
 ['Is that broker real?','Real brokers take money on IDs that end in @valid. Fake ones cannot.','@valid','is the ending SEBI gives to real brokers','broker'],
 ['Joined only with proof','One strong clue, or two weaker ones. Near misses are shown too.',G&&String(G.wrong),`wrong joins in ${G?.complaints} test complaints`,'groups'],
 ['Tamil, English, Tanglish','The way people really write, all three mixed.',F&&F.all.right+' of '+(F.all.right+F.all.missed),'clues found in the written test','check']]
 return `<section class="road scene" id="road"><div class="hold"><h2>Six things to try</h2>${landHTML()}<div class="lane-signs">${signs.map(([t,p,n,s,to],i)=>`<button class="post" data-try-sign="${to}" style="--i:${i}"><span class="plate"><b>${e(t)}</b><span>${e(p)}</span><strong>${e(n||'')}</strong><small>${e(s)}</small></span></button>`).join('')}</div><div class="tar" aria-hidden="true"></div></div></section>`
}
function drawHome(){
 clearInterval(playing);playing=0;mapOnHome?.end()
 const cs=state.campaigns,c=shownGroup(),all=dates(),single=state.data.filter(r=>!r.campaign).length,apart=new Set(cs.flatMap(c=>c.notJoined||[]).map(n=>n.ids.join())).size
 $('view-home').innerHTML=`<div class="page story-line"><div class="hero" data-light><div id="mapBox" class="night" role="img"></div><div class="herotext">${c?`<h2><span class="line"><span>${plural(c.complaints.length,'complaint')}.</span></span> <span class="line"><span>${plural(c.districts.length,'district')}.</span></span> <span class="line sun"><span>One trail.</span></span></h2>
 <p>${leadText(c)} An officer still has to confirm it.</p><button class="go" data-group="${e(c.id)}">See how they connect</button>
 ${cs.length>1?`<div class="pick" role="group" aria-label="Show a group on the map">${cs.slice(0,6).map(x=>`<button data-focus="${e(x.id)}" aria-pressed="${x===c}">${e(x.label)} <b>${x.complaints.length}</b></button>`).join('')}</div>`:''}`:`<h2><span class="line"><span>${plural(state.data.length,'complaint')} read.</span></span> <span class="line sun"><span>No linked groups.</span></span></h2><p>No two complaints here share a clue that is strong enough. That does not mean any of them is safe.</p><button class="go" data-go="complaints">Open the complaints</button>`}</div>
 <div class="mapfoot">${all.length>1?`<div class="player"><button id="play">Play the days</button><input type="range" id="mapDay" min="0" max="${all.length-1}" value="${all.length-1}" aria-label="Day"><b id="dayName">${day(all.at(-1))}</b><span id="dayCount"></span></div>`:''}<p id="mapNote"></p></div>
 <form class="askboard" id="homeAsk"><label for="homeUrl">Can you trust a website?</label><input id="homeUrl" placeholder="Paste its address here" autocomplete="off" spellcheck="false"><button>Check it</button></form></div>
 <div class="two work"><section class="panel"><h2>Open these first</h2><p>Biggest linked groups, then single complaints with the most warning signs.</p><div id="firstList">${firstHTML()}</div></section><section class="panel">${weeksHTML()}</section></div>
 ${cs.length?`<section class="gather scene" id="gather"><div class="hold"><div class="says"><div class="say"><h2>${plural(state.data.length,'person','people')} complained.</h2><p>Each dot is one person${all.length>1?`, from ${day(all[0])} to ${day(all.at(-1))}`:''}. Read one by one, they look like ${state.data.length} different problems.</p></div><div class="say"><h2>Some share a clue.</h2><p>The same payment ID, phone or site ties two complaints together. A weaker clue needs a second one beside it.</p></div><div class="say"><h2>${plural(cs.length,'scam')}. ${single} on their own.</h2><p>${apart?plural(apart,'near miss','near misses')+' stayed apart, and KAVAL says why.':'Nothing else came close.'} Press a dot to read that complaint.</p><button class="primary" data-go="groups">See the groups</button></div></div><canvas id="gatherDots" role="img" aria-label="${state.data.length} complaints. ${state.data.length-single} of them gather into ${plural(cs.length,'group')} and ${single} stay alone."></canvas><div class="heaps" id="heaps"></div></div></section>`:''}
 ${facesHTML()}${roadHTML()}
 <footer class="foot"><div class="brand big"><b>KAVAL</b><span lang="ta">காவல்</span></div><p>A working prototype for cyber patrolling in Tamil Nadu. It is not connected to I4C, and it never sends anything to anyone. The practice complaints, names, numbers and sites in it are invented. Only names from the search of new websites are real.</p><p>${Api.app?'You are using the KAVAL app. Your work is saved on this computer only.':'This is the single page. It saves nothing, and its site checks are recordings.'}</p><div class="acts"><button data-tour>Show me around</button><button data-go="guide">Read the guide</button><button data-go="proof">See how often it is wrong</button></div></footer></div>`
 $('firstList').dataset.was=firstHTML();mapOnHome=nightMap($('mapBox'),{seat:(w,h)=>w<900?{x:w*.5,y:h*.3,size:Math.min(w*1.25,h*.62)}:{x:w*.71,y:h*.46,size:Math.min(w*.6,h*1.02)},label:(d,n,x)=>plural(n,'complaint')+(x&&x<n?', '+x+' linked':''),pick:d=>{placePicked=d;delete drawn.places;go('places')}})
 mapAt(c);if($('dayCount')&&c)$('dayCount').textContent=c.complaints.length+' of '+c.complaints.length+' linked'
 if($('gather')){const g=gather($('gatherDots'),$('heaps'));pin($('gather'),3,p=>g.to(p))}
 if($('faces'))pin($('faces'),3)
 pin($('road'),1)
}
addEventListener('scroll',()=>{if(view==='home'&&mapOnHome)mapOnHome.tip(clamp(scrollY/innerHeight))},{passive:true})
$('view-home').onclick=ev=>{
 const b=ev.target.closest('button');if(!b)return
 const d=b.dataset
 if(d.focus){focusGroup=d.focus;const c=shownGroup();clearInterval(playing);playing=0;$('play')&&($('play').textContent='Play the days')
  $('view-home').querySelectorAll('.pick button').forEach(x=>x.setAttribute('aria-pressed',x===b));$('view-home').querySelector('.herotext h2').innerHTML=`<span class="line"><span>${plural(c.complaints.length,'complaint')}.</span></span> <span class="line"><span>${plural(c.districts.length,'district')}.</span></span> <span class="line sun"><span>One trail.</span></span>`
  $('view-home').querySelector('.herotext p').innerHTML=leadText(c)+' An officer still has to confirm it.';$('view-home').querySelector('.herotext .go').dataset.group=c.id
  if($('mapDay'))showDay(+$('mapDay').max);else mapAt(c)}
 else if(d.group){group=d.group;delete drawn.groups;go('groups')}
 else if(d.case)openCase(d.case)
 else if(d.site)openSite(d.site)
 else if(d.daily)openDaily()
 else if(d.siteCheck){go('lab');checkSite(d.siteCheck)}
 else if(d.trySign){if(d.trySign==='broker'){tryText=TRY[1][1];delete drawn.check;go('check')}else go(d.trySign)}
 else if(d.go)go(d.go)
 else if(d.tour!==undefined)startTour()
 else if(b.id==='play')play()
}
$('view-home').onsubmit=ev=>{ev.preventDefault();const u=$('homeUrl').value.trim();go('lab');if(u)checkSite(u);else $('labUrl').focus()}
$('view-home').oninput=ev=>{if(ev.target.id==='mapDay'){clearInterval(playing);playing=0;$('play').textContent='Play the days';showDay(+ev.target.value)}}
