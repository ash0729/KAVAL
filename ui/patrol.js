// Patrol: reads a long list for one category and shows which targets to look at first, each with its reasons.
// The road is a drawing. Every number on the signs is a real count.
let beat={kind:'trading',list:'100000',file:null,amount:'some'},beatRun=null,beatNow=null,beatPast=null,beatOpen='',beatShow='look',beatMost=20,beatNo='',beatHosts=null,beatRoad=null,beatTall=0,beatAsk=false
const BEAT_PILES={'10000':'10,000','100000':'100,000','1000000':'1 million'},BEAT_SHOWS={look:'To look at',kept:'Kept',no:'Not a scam'},BEAT_LINES=4
const big=n=>Number(n||0).toLocaleString('en-GB'),many=(n,one,more=one+'s')=>big(n)+' '+(n===1?one:more),beatKind=id=>Kaval.patrolKinds().find(k=>k.id===id)
const inBeat=(t,k)=>k==='kept'?t.said?.state==='kept':k==='no'?t.said?.state==='rejected'&&!t.said.new.length:!t.said||t.said.state==='open'||t.said.state==='rejected'&&t.said.new.length>0
const beatWhere=t=>[t.posts?many(t.posts,'post'):'',t.names?many(t.names,'site name'):''].filter(Boolean).join(' and ')
// A search of the public record reads names. Everything else reads lines.
const fromRecord=p=>p?.source==='record',unitOf=p=>fromRecord(p)?'name':'line'
const levelHTML=w=>`<span class="weight ${HOWBAD[w][0]}">${HOWBAD[w][1]}</span>`

// ---- The signs over the road ----
// While a patrol runs, the signs show that patrol and never the last one.
const beatShown=()=>beatRun?null:beatNow,beatLabel=()=>beatKind(beatShown()?.category||beat.kind).label.toLowerCase()
function beatSigns(){
 const end=!!beatShown(),n=end?beatNow.counts:beatRun?.state,label=beatLabel(),rec=beatRun?beatRun.ask.search:fromRecord(beatNow)
 return [['Read',n&&n.read,rec?'names on new certificates':'every line of the list'],['About '+label,n&&n.fits,'by its words and names'],['With a warning',n&&n.warned,rec?'copied names, scam promises':'copied names, big promises'],['Targets',end?n.targets:null,rec?'names of one owner become one':'lines that share a clue become one'],['Look first',end?n.shown:null,'serious signs on top']]
}
function beatExits(){
 const n=beatShown()?.counts,label=beatLabel(),wait=n&&n.targets-n.shown
 return n?[`<b>${big(n.read-n.fits)}</b> are about something else`,`${n.waiting?`<b>${big(n.waiting)}</b> ${n.waiting===1?'waits':'wait'}. No strong sign, but not called safe.`:'Every one of them gave a sign.'}${n.advice?` <b>${big(n.advice)}</b> warn the public.`:''}`,fromRecord(beatNow)?'The same owner’s name joins them':'The same payment ID, phone or site joins them',wait?`<b>${big(wait)}</b> ${wait===1?'waits':'wait'} behind them`:'None is left waiting']
  :[`Not about ${label}? It leaves here.`,'No strong sign? It waits. KAVAL does not call it safe.','The same payment ID, phone or site joins them','The rest wait in the queue']
}
const gantryHTML=()=>`<ol class="gantry">${beatSigns().map(([l,n,s],i)=>`<li class="${n==null?'':'on'}"><b id="gate${i}">${n==null?'':big(n)}</b><span>${e(l)}</span><small>${e(s)}</small></li>`).join('')}</ol><div class="roadway"><canvas id="beatRoad" aria-hidden="true"></canvas><ul class="exits">${beatExits().map(t=>`<li>${t}</li>`).join('')}</ul></div>`
// Seen from above: lines of the list drive in on the left. At each sign some of them take the exit, and the road gets narrower.
function roadScene(canvas){
 const LANES=[1,.66,.42,.24,.15],cars=[];let flash=0,speed=.3,lamps=0
 const fresh=(p,x)=>{const u=Math.random(),out=u<.34?1:u<.6?2:u<.8?3:u<.9?4:5,a=out>4?0:LANES[out],b=out>4?LANES[4]:LANES[out-1];p.out=out;p.y=a+(b-a)*(.12+Math.random()*.76);p.x=x;p.v=.75+Math.random()*.6;return p}
 for(let i=0;i<340;i++)cars.push(fresh({},Math.random()*1.05-.05))
 return animate(canvas,(c,w,h,t,step,plain)=>{
  const top=6,room=h-24,run=!!beatRun,done=!!beatNow&&!run,edge=i=>top+room*LANES[i],soft=u=>u*u*(3-2*u),at=x=>{let y=edge(0);for(let i=1;i<5;i++)y=mix(y,edge(i),soft(clamp((x-w*i/5)/(w*.045))));return y}
  speed=mix(speed,run?1.9:done?.22:.34,Math.min(1,step*3));lamps=done?Math.min(1,lamps+step*.8):0
  c.clearRect(0,0,w,h)
  // exits first, so the road lies over them
  for(let i=1;i<5;i++){const x=w*i/5,a=edge(i),b=edge(i-1),g=c.createLinearGradient(0,a,0,h);g.addColorStop(0,'#1d2b25');g.addColorStop(1,'#1d2b2500');c.fillStyle=g;c.beginPath();c.moveTo(x-w*.012,b-1);c.quadraticCurveTo(x+w*.03,b+2,x+w*.04,h);c.lineTo(x+w*.075,h);c.quadraticCurveTo(x+w*.062,mix(a,h,.45),x+w*.045,a-2);c.lineTo(x-w*.012,a-2);c.fill()}
  c.fillStyle='#1d2b25';c.beginPath();c.moveTo(0,top);c.lineTo(w,top);c.lineTo(w,edge(4));for(let i=4;i>0;i--){const x=w*i/5;c.lineTo(x+w*.045,edge(i));c.bezierCurveTo(x+w*.022,edge(i),x+w*.022,edge(i-1),x,edge(i-1))}c.lineTo(0,edge(0));c.fill()
  c.strokeStyle='#dfeae4';c.lineWidth=2.5;c.beginPath();c.moveTo(0,top);c.lineTo(w,top);c.stroke()
  c.setLineDash([22,20]);c.lineDashOffset=-(t*(run?210:32))%42;c.lineWidth=1.5;for(let i=1;i<5;i++){c.strokeStyle=`rgba(223,234,228,${.34-.03*i})`;const y=edge(i);c.beginPath();c.moveTo(0,y);c.lineTo(w*i/5,y);c.stroke()}c.setLineDash([])
  // cameras on the signs
  flash+=step;for(let i=0;i<4;i++){const x=w*(i+.5)/5,k=run?.2+.12*Math.sin(flash*9+i*1.7):0;if(!k)break;const g=c.createLinearGradient(0,top,0,at(x));g.addColorStop(0,`rgba(255,200,18,${k})`);g.addColorStop(1,'rgba(255,200,18,0)');c.fillStyle=g;c.beginPath();c.moveTo(x-8,top);c.lineTo(x+8,top);c.lineTo(x+w*.04,at(x));c.lineTo(x-w*.04,at(x));c.fill()}
  const most=plain>1?90:plain?170:Math.min(340,Math.round(w/4)),show=run?most:Math.round(most*.55)
  c.lineCap='round'
  for(let i=0;i<show;i++){
   const p=cars[i];p.x+=p.v*step*speed*.24;const gone=w*Math.min(p.out,5)/5
   if(p.x>1.03||p.out<5&&p.x*w>gone+w*.1)fresh(p,-.02-Math.random()*.1)
   let x=p.x*w,y=top+room*p.y,a=1
   if(p.out<5&&x>gone-w*.01){const u=clamp((x-gone+w*.01)/(w*.1));x=gone-w*.01+w*.072*easeOut(u);y=mix(y,h+8,u**1.7);a=1-u*.8}
   if(p.out>4&&done&&x>w*.8)continue
   const hot=p.x>.62&&p.out>3,tail=(run?26:9)*p.v,col=hot?'255,200,18':p.x>.21?'231,247,239':'150,190,172'
   c.strokeStyle=`rgba(${col},${.3*a})`;c.lineWidth=2;c.beginPath();c.moveTo(x-tail,y);c.lineTo(x,y);c.stroke();c.fillStyle=`rgba(${col},${a})`;c.beginPath();c.arc(x,y,hot?2.8:2,0,7);c.fill()
  }
  // twenty lamps at the end of the road
  const n=beatNow?.counts.shown||0,gap=w*.17/9;for(let i=0;i<20;i++){const x=w*.815+(i%10)*gap,y=mix(top,edge(4),i<10?.3:.72),lit=done&&i<n&&lamps*22>i;if(lit){c.fillStyle='rgba(255,200,18,.2)';c.beginPath();c.arc(x,y,9,0,7);c.fill()}c.fillStyle=lit?'#ffc812':done&&i>=n?'#2c3d35':run||!done?'#33463d':'#33463d';c.beginPath();c.arc(x,y,4,0,7);c.fill()}
 })
}

// ---- The board: what to patrol for, and which list ----
const radio=(name,value,on,head,text='')=>`<label class="choice"><input type="radio" name="${name}" value="${value}" ${on?'checked':''}><span><b>${head}</b>${text?`<small>${text}</small>`:''}</span></label>`
function beatBoardHTML(){
 if(beatRun)return `<div class="beatboard going" role="group" aria-label="Patrol under way"><p id="beatDoing">${e(beatDoing())}</p><progress id="beatBar" max="1" value="0" aria-label="Part of the list read"></progress><div class="acts"><button id="beatStop" type="button" ${beatRun.ctl.stopped?'disabled':''}>Stop</button><span id="beatClock"></span></div></div>`
 if(!can('lab'))return `<div class="beatboard"><p>Your role can read a patrol, but not start one.</p></div>`
 if(beatAsk)return `<form class="beatboard" id="beatYes"><h3>This goes online</h3><p>KAVAL reads the names of new websites from a public record. Let’s Encrypt keeps it and can see this computer’s internet address, but not what KAVAL looks for. KAVAL opens none of those websites.</p><fieldset><legend>How much to read</legend><div class="choices stacked">${Object.entries(DAILY_SIZES).map(([k,[a,b]])=>radio('amount',k,beat.amount===k,a,b[0].toUpperCase()+b.slice(1))).join('')}</div></fieldset><div class="boardend"><button class="go">Yes, read the names</button><button type="button" class="again" id="beatNotNow">Not now</button></div></form>`
 return `<form class="beatboard" id="beatForm"><fieldset><legend>Patrol for</legend><div class="choices two-up six">${Kaval.patrolKinds().map(k=>radio('kind',k.id,k.id===beat.kind,e(k.label),e(k.about))).join('')}</div></fieldset>
 <fieldset><legend>Read</legend><div class="choices">${Object.entries(BEAT_PILES).map(([v,l])=>radio('list',v,beat.list===v,l)).join('')}${radio('list','own',beat.list==='own','Your own list')}${Api.app?radio('list','new',beat.list==='new','New websites, live'):''}</div>
 </fieldset><div class="boardend"><button class="${beatNow?'again':'go'}">${beatNow?'Patrol again':'Start the patrol'}</button><p id="beatHint">${beatHint()}</p></div></form>`
}
const beatHint=()=>beat.list==='new'?'Names of websites that got a certificate in the last 24 hours. KAVAL goes online for this and asks you first.':beat.list!=='own'?'Invented posts and site names, made on this computer.':beat.file?`<b class="id">${e(beat.file.name)}</b>, ${beat.file.size>1e6?big(Math.round(beat.file.size/1e6))+' MB':big(Math.max(1,Math.round(beat.file.size/1e3)))+' KB'}. <button type="button" class="plain" id="beatPick">Choose another</button>`:'<button type="button" class="plain" id="beatPick">Choose a CSV or text file</button>, one name or post on each line, up to 1 million lines.'
function beatDoing(){
 const s=beatRun.state;if(beatRun.ask.search)return beatRun.ctl.stopped?'Stopping. KAVAL keeps what it has read.':!s?.of?'Finding the last 24 hours in the record':s.waiting?'The record is busy. KAVAL waits.':s.at>=s.of?'Putting the names in order':'Reading new website names'
 return beatRun.ctl.stopped?'Stopping':!s?'Getting the list ready':s.copied!=null?'Copying your file into KAVAL':s.read>=(s.of||Infinity)||s.at>=s.of&&s.of?'Joining the lines that belong together':`Reading ${beatRun.name}`}
function beatTick(s){
 const run=beatRun;if(!run)return
 run.state=s.copied!=null?{...run.state,...s}:s;if(view!=='patrol'||!$('beatBar'))return
 const n=run.state,part=n.copied!=null&&n.read==null?n.copied/n.of:n.of?(n.at??n.read)/n.of:0
 $('beatDoing').textContent=beatDoing();$('beatBar').value=clamp(part||0);$('beatClock').textContent=beatTime((performance.now()-run.began)/1000,run.ask.search?part:0)
 if(n.read!=null)[n.read,n.fits,n.warned].forEach((v,i)=>{const b=$('gate'+i);b.parentElement.classList.add('on');roll(b,v)})
}
const beatTime=(s,part)=>(s<100?Math.round(s)+' s':Math.round(s/60)+' min')+(part>.03&&part<1?`, about ${s*(1-part)/part<90?'a minute':Math.round(s*(1-part)/part/60)+' minutes'} left`:'')
// Numbers glide from one report to the next.
function roll(el,to){
 const from=el.rolled||0,t0=performance.now(),turn=el.turn=(el.turn||0)+1;if(calm()){el.rolled=to;el.textContent=big(to);return}
 const go=t=>{if(el.turn!==turn||!el.isConnected)return;const p=clamp((t-t0)/260);el.rolled=Math.round(mix(from,to,p));el.textContent=big(el.rolled);if(p<1)requestAnimationFrame(go)};requestAnimationFrame(go)
}

// ---- The list ----
const clueName={payment:'Payment ID',phone:'Phone',telegram:'Telegram',site:'Website',bank_account:'Bank account',account:'Bank account',crypto:'Crypto wallet'}
function markedHTML(x){let at=0,out='';for(const m of x.marks){out+=e(x.text.slice(at,m.start))+`<mark class="${m.kind==='words'?'oddword':''}">${e(x.text.slice(m.start,m.end))}</mark>`;at=m.end}return out+e(x.text.slice(at))}
const siteOf=h=>siteList?.sites.find(s=>s.host===h&&s.opened)
function siteButton(h,lead){const s=siteOf(h),own=/\.example$/.test(h)&&!beatHosts?.has(h);return `<button type="button" data-beat-site="${e(h)}">${s?'Open the last check':own?'Read this address':h===lead?'Check this website':`Check <span class="id">${e(h)}</span>`}</button>`}
// The site worth opening: one that KAVAL can visit, before one that exists only in the practice list.
const siteToOpen=t=>{const l=t.lead.kind==='site'?[t.lead.value,...t.sites]:t.sites;return l.find(h=>siteOf(h)||!/\.example$/.test(h)||beatHosts?.has(h))||l[0]}
function saidLine(t){
 const s=t.said;if(!s||s.state==='open')return ''
 return s.state==='kept'?`<p class="saidline"><b class="teal">Kept for checking${s.number?` as ${e(s.number)}`:''}</b> by ${e(s.by)}, ${ist(s.at)}${s.reason?`. ${e(s.reason)}`:''}</p>`:`<p class="saidline"><b>Not a scam</b>, said ${e(s.by)}, ${ist(s.at)}. ${e(s.reason)}${s.new.length?` <b class="amber">New since then: ${e(list(s.new).toLowerCase())}.</b>`:''}</p>`
}
function targetHTML(t,i){
 const open=t.id===beatOpen,site=t.lead.kind==='site'?siteOf(t.lead.value):null,more=t.signs.length-BEAT_LINES+1,signs=t.signs.length>BEAT_LINES?t.signs.slice(0,BEAT_LINES-1):t.signs
 const other=t.clues.filter(c=>c.value!==t.lead.value&&!c.common),odd=t.clues.filter(c=>c.common),web=fromRecord(beatNow)&&t.names<=3?[]:t.sites.filter(h=>h!==t.lead.value),rest=other.filter(c=>c.kind!=='site')
 return `<li class="target ${open?'open':''}" data-target="${e(t.id)}"><button class="targethead" aria-expanded="${open}"><span class="rank">${i+1}</span><span class="who"><b class="id">${e(spacedValue(t.lead))}</b><span>${beatWhere(t)}</span>${t.known.length?`<em class="warn">In complaint ${e(t.known[0])}${t.known.length>1?` and ${t.known.length-1} more`:''}</em>`:''}${site?`<em>Checked before${site.percent==null?'':`, ${site.percent}% of checks warned`}</em>`:''}${t.said?.state==='rejected'&&t.said.new.length?'<em class="warn">Back with a new reason</em>':''}${t.before?'<em>Found before</em>':''}</span><span class="whys">${signs.map(s=>`<span>${levelHTML(s.weight)}${e(s.label)}</span>`).join('')}${t.signs.length>BEAT_LINES?`<span class="soft">and ${many(more,'more reason')}</span>`:''}</span></button>
 ${open?`<div class="targetbody"><div><h3>Why it is on the list</h3><ul class="reasons">${t.signs.map(s=>`<li>${levelHTML(s.weight)}<div><b>${e(s.label)}</b><p>${e(s.reason)}${t.rows>1?` <span class="rowsof">${s.rows===t.rows?`In all of its ${unitOf(beatNow)}s.`:`In ${big(s.rows)} of ${many(t.rows,unitOf(beatNow))}.`}</span>`:''}</p></div></li>`).join('')}</ul></div>
 <div><h3>${fromRecord(beatNow)?'Names on the record':'What the list says'}</h3>${t.examples.slice(0,3).map(x=>`<blockquote><p>${markedHTML(x)}</p>${fromRecord(beatNow)?'':`<footer>Entry ${big(x.n)} in the list</footer>`}</blockquote>`).join('')}
 ${rest.length||web.length||odd.length?`<h3>Used by the same target</h3><ul class="same">${rest.map(c=>`<li><span>${clueName[c.kind]||'Clue'}</span><b class="id">${e(spacedValue(c))}</b><small>${many(c.rows,'line')}</small></li>`).join('')}${web.slice(0,6).map(h=>`<li><span>Website</span><b class="id">${e(h)}</b></li>`).join('')}${odd.map(c=>`<li class="soft"><span>${clueName[c.kind]||'Clue'}</span><b class="id">${e(spacedValue(c))}</b><small>shared by many, joins nothing</small></li>`).join('')}</ul>${t.alike?'<p class="soft">These names differ only by a number. That does not prove that one person owns them.</p>':''}`:''}</div>
 <div class="targetacts">${saidLine(t)}${beatNo===t.id?`<form class="beatno"><label>Why is it not a scam?<input name="reason" maxlength="500" autocomplete="off" placeholder="For example: a real shop, I called them"></label><button class="primary">Save</button><button type="button" data-beat-no="">Cancel</button></form>`
 :`<div class="acts">${can('decide')?t.said&&t.said.state!=='open'&&!inBeat(t,'look')?'<button type="button" data-beat-say="open">Put it back on the list</button>':`<button type="button" class="primary" data-beat-say="kept">Keep for checking</button><button type="button" data-beat-no="${e(t.id)}">Not a scam</button>`:''}${t.sites.length||t.lead.kind==='site'?siteButton(siteToOpen(t),t.lead.value):''}</div>`}</div></div>`:''}</li>`
}
const spacedValue=c=>c.kind==='phone'?tidy(c.value):c.value
function listHTML(){
 const p=beatNow,all=p.targets,rows=all.map((t,i)=>[t,i]).filter(([t])=>inBeat(t,beatShow)),n=k=>all.filter(t=>inBeat(t,k)).length,seen=rows.slice(0,beatShow==='look'?beatMost:rows.length),fresh=seen.filter(([t])=>!t.known.length).length
 if(!all.length)return `<section class="panel"><h2>No target in this list</h2><p>KAVAL read ${many(p.counts.read,unitOf(p))} and found no strong sign of a ${e(p.label.toLowerCase())} scam. That does not mean the list is safe.</p></section>`
 if(!seen.some(([t])=>t.id===beatOpen))beatOpen=seen[0]?.[0].id||''
 return `<section class="panel targets"><div class="targetshead"><div><h2>${beatShow==='look'?'Look at these first':beatShow==='kept'?'Kept for checking':'Not a scam, an officer said'}</h2><p>${beatShow==='look'?`${fresh===seen.length?`None of these ${big(seen.length)} is`:`<b>${big(fresh)} of these ${big(seen.length)}</b> ${fresh===1?'is':'are'}`} in ${fresh===seen.length?'any complaint yet':'no complaint yet'}. Serious signs come first, then the targets ${fromRecord(p)?'with the most reasons':'that fill the most lines'}.`:beatShow==='kept'?'These stay kept when the next patrol finds them again.':'They stay off the list until a patrol finds a new reason.'}</p></div>
 <div class="shows" role="group" aria-label="Show">${Object.entries(BEAT_SHOWS).map(([k,l])=>k==='look'||n(k)||k===beatShow?`<button type="button" data-beat-show="${k}" aria-pressed="${k===beatShow}">${l} <span>${big(k==='look'?p.counts.targets-n('kept')-n('no'):n(k))}</span></button>`:'').join('')}</div></div>
 ${seen.length?`<ol class="targetlist">${seen.map(([t,i])=>targetHTML(t,i)).join('')}</ol>`:'<p class="empty">Nothing here.</p>'}
 ${beatShow!=='look'?'':rows.length>seen.length?`<p class="acts"><button type="button" id="beatMore">Show ${Math.min(20,rows.length-seen.length)} more</button><span class="soft">${big(p.counts.targets-n('kept')-n('no')-seen.length)} more wait. KAVAL has not said that they are safe.</span></p>`:p.counts.targets>p.counts.kept?`<p class="soft">${many(p.counts.targets-p.counts.kept,'more target')} were counted. KAVAL keeps the first ${p.counts.kept} in full.${fromRecord(p)?'':' Patrol a shorter list to see the others.'}</p>`:''}</section>`
}
// The practice list has an answer key, so it can be marked like an exam.
function beatMarkHTML(p){
 const m=p.marked;if(!m)return ''
 const lost=Math.max(0,m.planted-m.found-m.quiet),label=p.label.toLowerCase(),dots=[...Array(m.found).fill('got'),...Array(lost).fill('lost'),...Array(m.quiet).fill('quiet')]
 return `<section class="panel marked"><h2>${big(m.found)} of ${big(m.planted)} hidden gangs found</h2><p>The practice list has an answer key that the patrol cannot see.</p><div class="dots" aria-hidden="true">${dots.map((d,i)=>`<i class="${d}" style="--i:${i}"></i>`).join('')}</div>
 <ul class="why">${m.quiet?`<li><b>${big(m.quiet)} could not be found.</b> They never wrote a phone number, a payment ID or a site.</li>`:''}${lost?`<li><b class="red">${big(lost)} ${lost===1?'was':'were'} missed.</b> ${lost===1?'It':'They'} left a clue, but the words gave no strong sign in this list.</li>`:''}<li><b>${m.wrong?`${many(m.wrong,'honest person','honest people')} ${m.wrong===1?'is':'are'} on the list by mistake.`:'No honest person is on the list.'}</b> ${m.wrong?`${e(beatKind(p.category).wrong)} That is why an officer looks first.`:''}</li><li><b>${m.mixed?`${many(m.mixed,'target')} ${m.mixed===1?'mixes':'mix'} two gangs.`:'No two gangs were mixed up.'}</b></li></ul>
 <p class="soft">We wrote this list and the rules, so this is an easy exam for ${e(label)}. The Proof page has a harder one.</p></section>`
}
const commonHTML=p=>p.common.length?`<section class="panel"><h2>Shared by too many</h2><p>${p.common.length===1?'This turns up in three or more kinds of scam, so it is probably a payment company or a link shortener. KAVAL did not use it to join anyone.':'These turn up in three or more kinds of scam, so they are probably payment companies or link shorteners. KAVAL did not use them to join anyone.'}</p><ul class="same">${p.common.map(c=>`<li><span>${clueName[c.kind]||'Clue'}</span><b class="id">${e(spacedValue(c))}</b><small>${many(c.rows,'line')}</small></li>`).join('')}</ul></section>`:''
// What part of the public record was read, said plainly.
function recordHTML(p){
 const r=p.record,n=shareText(r.certs,r.of);return `<section class="panel"><h2>What was read</h2><ul class="why"><li><b>${big(p.counts.read)} names</b> from ${big(r.certs)} new certificates${r.from?`, written down between ${ist(r.from)} and ${ist(r.to)}`:''}.</li><li>${n==='every one of them'?'That is every certificate this record took in during that time.':`That is <b>${n}</b> that this record took in during that time. The others were not read.`}</li>${r.part?`<li><b class="amber">${r.part==='stopped'?'An officer stopped the search early.':'The record stopped answering before the end.'}</b> What was read until then is an even share of the day.</li>`:''}${r.lost?`<li>${many(r.lost,'small file')} of the record could not be read.</li>`:''}<li>Websites renew their certificate every few weeks. So a name here can belong to a new site or to an old one.</li><li>Let’s Encrypt keeps this record. Websites with another company’s certificate may be missing.</li></ul></section>`
}
const readHTML=p=>fromRecord(p)?recordHTML(p):p.practice?'':`<section class="panel"><h2>What was read</h2><ul class="why"><li><b class="id">${e(p.name)}</b>, ${many(p.counts.read,'line')}${p.column?`, from ${/^column/.test(p.column)?e(p.column):`the column <b>${e(p.column)}</b>`}`:''}.</li>${p.more?`<li><b class="amber">The list is longer than 1 million lines.</b> The rest was not read. Split the file and patrol each part.</li>`:''}${p.warning?`<li><b class="amber">${e(p.warning)}</b></li>`:''}${Api.app?'<li>KAVAL deleted its copy of the file after reading. The list of targets is saved.</li>':'<li>Your file stayed in this page. Nothing is saved.</li>'}</ul></section>`
const rulesHTML=k=>`<section class="panel"><h2>How to tell a real ${e(k.real)}</h2><ul class="why">${k.anchor.map(a=>`<li>${e(a)}</li>`).join('')}<li><b>The strongest sign:</b> ${e(k.strong[0].toLowerCase()+k.strong.slice(1))}</li></ul></section>`
const PROMISES='<section class="panel"><h2>What a patrol does not do</h2><ul class="why"><li>It opens no website and contacts nobody. Only the search of new websites goes online, and it reads nothing but the public record of names.</li><li>It files no complaint and makes no notice.</li><li>If the patrol says nothing about a site, that does not mean the site is safe.</li></ul></section>'
const beatPastHTML=()=>Api.app&&beatPast?.length?`<section class="panel"><h2>Earlier patrols</h2><ul class="pastbeats">${beatPast.slice(0,12).map(p=>`<li><button type="button" data-beat-past="${e(p.id)}" ${p.id===beatNow?.id?'aria-current="true"':''}><b>${e(beatKind(p.category)?.label||p.category)}</b><span>${e(p.name)}, ${many(p.counts.read,unitOf(p))}</span><span>${many(p.counts.targets,'target')}</span><time>${ist(p.at)}, ${e(p.by)}</time></button></li>`).join('')}</ul></section>`:''

function footHTML(){const p=beatRun?null:beatNow,k=beatKind(p?.category||beat.kind),left=p?beatMarkHTML(p)+readHTML(p):'';return `<div class="two even"><div class="stack">${left||rulesHTML(k)}</div><div class="stack">${left?commonHTML(p)+rulesHTML(k):''}${PROMISES}</div></div>${findsHTML()}${beatPastHTML()}`}

// ---- The page ----
function headHTML(){
 const p=beatNow;if(!p||beatRun)return `<h2>Find them before anyone complains.</h2><p>KAVAL reads a long list of posts and site names. It picks the ones that look like a scam and tells you why. It opens nothing.</p>`
 return `<h2>${p.counts.targets?`<span>${many(p.counts.targets,'target')}.</span> <span>Start with ${p.counts.shown===p.counts.targets?p.counts.shown===1?'this one':'these':'these '+p.counts.shown}.</span>`:'Nothing stands out.'}</h2><p>KAVAL read ${many(p.counts.read,unitOf(p))}${fromRecord(p)?' of new websites':''} in ${p.seconds<1?'less than a second':p.seconds<100?p.seconds+' seconds':many(Math.round(p.seconds/60),'minute')} and looked for ${e(p.label.toLowerCase())} scams. It opened nothing.</p>${p.counts.targets?`<button class="go" id="beatGo">See the list</button>`:''}`
}
function drawPatrol(){
 const box=$('view-patrol')
 box.innerHTML=`<div class="page"><section class="beat ${beatRun?'busy':''}"><div class="beattop" ${beatRun&&beatTall?`style="min-height:${beatTall}px"`:''}><div class="beattext">${headHTML()}<div id="dailyTop"></div></div><div id="beatBoard">${beatBoardHTML()}</div></div>${gantryHTML()}</section><p class="sr" role="status" id="beatSay"></p><input type="file" hidden id="beatFile" accept=".csv,.tsv,.txt" aria-label="List for the patrol">
 <section class="panel daily" id="daily" aria-label="Daily search"></section><div id="beatList">${beatNow&&!beatRun?listHTML():''}</div><div class="beatfoot">${footHTML()}</div></div>`
 dailyDrawn='';drawDaily();if(!dailyNow)dailyPull()
 beatRoad?.end();beatRoad=roadScene($('beatRoad'));if(beatRun?.state)beatTick(beatRun.state)
 if(!beatHosts)Api.sites().then(l=>{beatHosts=new Set(l.map(s=>s.host));for(const b of box.querySelectorAll('.target.open [data-beat-site]')){const t=beatNow?.targets.find(t=>t.id===b.closest('.target').dataset.target);if(t)b.outerHTML=siteButton(siteToOpen(t),t.lead.value)}}).catch(()=>{})
 if(Api.app&&!beatRun)loadFinds().then(l=>{if(l.length&&!beatRun)box.querySelector('.beatfoot').innerHTML=footHTML()}).catch(()=>{})
 if(!beatPast&&Api.app){beatPast=[];Api.patrols().then(x=>{beatPast=x.patrols;if(x.running[0]&&!beatRun){const j=x.running[0];startBeat({category:j.category,job:j,name:j.rows?many(j.rows,'practice line'):j.name})}else if(!beatRun)box.querySelector('.beatfoot').innerHTML=footHTML()}).catch(fail)}
}
const drawList=()=>{$('beatList').innerHTML=listHTML()}
// The list of earlier patrols, fetched again after a search has added to it.
const beatPastLoad=()=>Api.patrols().then(x=>{beatPast=x.patrols;const f=$('view-patrol').querySelector('.beatfoot');if(f&&!beatRun)f.innerHTML=footHTML()}).catch(()=>{})
function showBeat(p){beatNow=p;beatAsk=false;beatOpen=beatNo='';beatShow='look';beatMost=20;drawPatrol();scrollTo({top:0,behavior:calm()?'auto':'smooth'})}
async function startBeat(ask){
 const run=beatRun={ask,name:ask.name,state:null,began:performance.now(),ctl:{}},was=beatNow;beatTall=$('view-patrol').querySelector('.beattop')?.offsetHeight||0;$('msg').textContent='';note('');beat.kind=ask.category;drawPatrol();if(view==='patrol'){scrollTo({top:0,behavior:calm()?'auto':'smooth'});if($('tour').hidden)$('beatStop')?.focus({preventScroll:true});$('beatSay').textContent='The patrol has started.'}
 try{const p=await (ask.search?Api.runSearch:Api.runPatrol)(state,ask,s=>{if(beatRun===run)beatTick(s)},run.ctl);beatRun=null;beatNow=p;beatOpen='';beatShow='look';beatMost=20;beatNo='';beatPast=null}
 catch(err){beatRun=null;beatNow=was;run.ctl.stopped?note(err.message):fail(err)}
 delete drawn.history;if(view!=='patrol'){delete drawn.patrol;if(beatNow!==was)note(`The patrol is done: ${many(beatNow.counts.targets,'target')}. See Patrol.`);return}
 if(ask.search){if(beatNow!==was)await Api.sawDaily().then(d=>{dailyNow=d}).catch(()=>{});await dailyPull()}
 drawPatrol();if(beatNow!==was){$('beatSay').textContent=`The patrol is done. ${many(beatNow.counts.targets,'target')}.`;if($('tour').hidden)$('title').focus({preventScroll:true})}
}
async function sayBeat(t,d){
 const i=beatNow.targets.findIndex(x=>x.id===t.id)
 try{beatNow.targets[i]=await Api.sayTarget(beatNow,t,d);beatNo='';delete drawn.history;delete drawn.sites;$('msg').textContent='';if(Api.app)loadFinds().then(()=>{const f=$('view-patrol').querySelector('.beatfoot');if(f&&!beatRun)f.innerHTML=footHTML()}).catch(()=>{});note(d.state==='kept'?`${spacedValue(t.lead)} is kept for checking${beatNow.targets[i].said?.number?` as ${beatNow.targets[i].said.number}`:''}.`:d.state==='rejected'?`${spacedValue(t.lead)} is off the list. It comes back if a patrol finds a new reason.`:`${spacedValue(t.lead)} is back on the list.`);beatOpen='';drawList();$('view-patrol').querySelector('.targethead[aria-expanded=true]')?.focus({preventScroll:true})}
 catch(err){if(err.status===409){beatNow=await Api.patrol(beatNow.id).catch(()=>beatNow);beatNo='';drawList()}fail(err)}
}
function takeFile(f){
 if(!f)return
 $('msg').textContent='';if(/\.(?:xlsx?|ods|docx?|pdf|zip)$/i.test(f.name))return fail(Error('KAVAL patrols CSV and text files. Save this file as CSV first.'))
 if(!f.size)return fail(Error('This file is empty.'));if(f.size>4e8)return fail(Error('This file is larger than 400 MB. Split it and patrol each part.'))
 beat.list='own';beat.file=f;$('beatBoard').innerHTML=beatBoardHTML()
}
{const box=$('view-patrol')
box.onchange=ev=>{
 const x=ev.target;if(x.id==='beatFile'){takeFile(x.files[0]);x.value='';return}
 if(x.name==='kind'){beat.kind=x.value;if(!beatNow){const k=box.querySelector('.gantry li:nth-child(2) span'),l=beatKind(x.value).label.toLowerCase();k.textContent='About '+l;box.querySelector('.exits li').innerHTML=beatExits()[0];box.querySelector('.beatfoot').innerHTML=footHTML()}}
 if(x.name==='list'){beat.list=x.value;$('beatHint').innerHTML=beatHint();if(x.value==='own'&&!beat.file)$('beatFile').click()}
}
box.onsubmit=ev=>{
 ev.preventDefault();if(ev.target.className==='beatno'){const t=beatNow.targets.find(t=>t.id===beatNo);return sayBeat(t,{state:'rejected',reason:ev.target.reason.value})}
 if(ev.target.id==='dailyForm'){const f=new FormData(ev.target),kinds=f.getAll('kinds');if(!kinds.length)return fail(Error('Choose at least one kind of scam.'));if(!f.get('yes'))return fail(Error('Tick the yes first. The search goes online once a day.'));return sendDaily({on:true,yes:true,hour:+f.get('hour'),amount:f.get('amount'),kinds},()=>`Saved. The next search is ${nearTime(dailyNow.next)}. Leave KAVAL open for it.`)}
 if(ev.target.id==='beatYes'){beat.amount=ev.target.amount.value;beatAsk=false;return startBeat({category:beat.kind,search:beat.amount,name:'new website names'})}
 if(beat.list==='new'){beatAsk=true;$('beatBoard').innerHTML=beatBoardHTML();return box.querySelector('#beatYes input:checked').focus()}
 if(beat.list==='own'&&!beat.file)return $('beatFile').click()
 startBeat(beat.list==='own'?{category:beat.kind,file:beat.file,name:beat.file.name}:{category:beat.kind,rows:+beat.list,name:BEAT_PILES[beat.list]+' practice lines'})
}
box.ondragover=ev=>{if(ev.dataTransfer?.types.includes('Files')){ev.preventDefault()}}
box.ondrop=ev=>{if(!ev.dataTransfer?.files.length)return;ev.preventDefault();if(!beatRun&&can('lab'))takeFile(ev.dataTransfer.files[0])}
box.onclick=ev=>{
 const b=ev.target.closest('button');if(!b)return;const id=b.closest('.target')?.dataset.target,t=id&&beatNow.targets.find(t=>t.id===id)
 if(b.id==='beatGo')$('beatList').scrollIntoView({behavior:calm()?'auto':'smooth',block:'start'})
 else if(b.id==='beatPick')$('beatFile').click()
 else if(b.id==='beatStop'){b.disabled=true;beatRun.ctl.stop?.();beatRun.ctl.stopped=true;$('beatDoing').textContent='Stopping'}
 else if(b.id==='beatNotNow'){beatAsk=false;$('beatBoard').innerHTML=beatBoardHTML();box.querySelector('#beatForm .boardend button').focus()}
 else if(b.id==='dailySet'){dailyOpen=true;drawDaily();$('daily').querySelector('select').focus()}
 else if(b.id==='dailyNo'){dailyOpen=false;drawDaily();$('dailySet')?.focus()}
 else if(b.id==='dailyOff'){b.disabled=true;sendDaily({on:false},()=>'The daily search is off. KAVAL does not go online by itself any more.')}
 else if(b.id==='dailyStop'){b.disabled=true;Api.stopDaily().then(d=>{dailyNow=d;drawDaily()}).catch(fail)}
 else if(b.dataset.dailySee)seeDaily(b.dataset.dailySee)
 else if(b.id==='beatMore'){beatMost+=20;drawList()}
 else if(b.dataset.beatShow){beatShow=b.dataset.beatShow;beatOpen=beatNo='';drawList();box.querySelector(`[data-beat-show=${beatShow}]`).focus({preventScroll:true})}
 else if(b.classList.contains('targethead')){const y=b.getBoundingClientRect().top;beatOpen=beatOpen===id?'none':id;beatNo='';for(const li of box.querySelectorAll('.target')){const x=beatNow.targets.findIndex(t=>t.id===li.dataset.target);if(li.classList.contains('open')||li.dataset.target===beatOpen)li.outerHTML=targetHTML(beatNow.targets[x],x)}const h=box.querySelector(`[data-target="${CSS.escape(id)}"] .targethead`);scrollBy(0,h.getBoundingClientRect().top-y);h.focus({preventScroll:true})}
 else if(b.dataset.beatSay)sayBeat(t,{state:b.dataset.beatSay,reason:''})
 else if(b.dataset.beatNo!=null){beatNo=b.dataset.beatNo;drawList();beatNo?box.querySelector('.beatno input').focus():box.querySelector('[data-beat-no]')?.focus()}
 else if(b.dataset.beatSite){const h=b.dataset.beatSite;siteOf(h)||/\.example$/.test(h)&&!beatHosts?.has(h)?openSite(h):(go('lab'),checkSite('https://'+h+'/'))}
 else if(b.dataset.beatPast){b.disabled=true;Api.patrol(b.dataset.beatPast).then(showBeat).catch(fail)}
}}
