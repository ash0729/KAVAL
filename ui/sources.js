// Connections: every way information comes into KAVAL and goes out of it, with its state, on one page.
const DOT={working:'good',waiting:'warn',stopped:'warn',off:'',never:''},SRC_GO={complaints:'See complaints',lab:'Check a website',register:'Check a website',record:'Open Patrol',watch:'See it at work',ai:'Try it',i4c:'Look something up',places:'Open the map',package:'Open packages',accounts:'Follow the money',statements:'Follow the money',request:'Open bank requests',notice:'Open notices'}
function connHTML(c){
 return `<article class="conn ${c.state}" data-conn="${e(c.id)}"><h3>${e(c.name)}<em class="${DOT[c.state]}">${e(c.stateText)}</em></h3><p>${e(c.about)}</p>${c.text?`<p><b>${e(c.text)}</b></p>`:''}<p class="leaves">${e(c.leaves)}</p>
 ${c.state==='never'?'':`<div class="acts">${c.takesFile&&Api.app&&can('source')&&c.state!=='off'?`<button data-give="${e(c.id)}">Add a file</button><button data-play-file="${e(c.id)}">Use practice file</button>`:''}${c.takesFile&&Api.app?`<a href="/api/v1/sources/${e(c.id)}/sample.csv" data-file>Sample</a>`:''}${c.takesFile&&c.state==='working'?`<button class="plain" data-facts="${e(c.id)}">See the facts</button>`:''}${SRC_GO[c.id]?`<button class="plain" data-go="${e(c.page)}">${SRC_GO[c.id]}</button>`:''}${c.canSwitch&&can('switch')&&Api.app?`<button data-switch="${e(c.id)}" data-on="${c.state==='off'}">${c.state==='off'?'Switch on':'Switch off'}</button>`:''}</div>`}</article>`
}
let factsOf='',giveTo=''
async function drawSources(){
 const box=$('view-sources');let d,facts=[]
 if(!box.firstChild)box.innerHTML='<div class="page"><p>Checking the connections</p></div>'
 try{d=await Api.sources();if(factsOf)facts=await Api.facts(factsOf)}catch(err){return fail(err)}
 const side=k=>d.connections.filter(c=>c.side===k&&c.state!=='never').map(connHTML).join(''),files=d.connections.flatMap(c=>(c.files||[]).map(f=>({...f,from:c.name}))),live=d.connections.filter(c=>c.state==='working').length,all=d.connections.filter(c=>c.state!=='never').length,name=d.connections.find(c=>c.id===factsOf)?.name
 box.innerHTML=`<div class="page"><section class="lead"><div><h2>What comes in. What goes out.</h2><p>Every connection KAVAL has is on this page. If it is not here, KAVAL does not do it. Nothing goes out without a person pressing a button.</p></div><div class="big"><b>${live}</b><span>of ${all} connections working</span></div></section>
 <div class="flow"><div class="lane"><h2>Comes in</h2>${side('in')}</div><div class="lane mid"><h2>KAVAL checks</h2>${side('check')}</div><div class="lane"><h2>Goes out</h2>${side('out')}</div></div>
 ${factsOf?`<section class="panel" id="facts"><h2>${e(name)}: what KAVAL read</h2>${facts.length?`<div class="scroll"><table><tr><th>About</th><th>It says</th><th>Place</th><th>Reply</th></tr>${facts.slice(0,60).map(r=>`<tr><td class="id">${e(tidy(r.value))}</td><td>${e(r.word==='unknown'?'Status not clear':r.word[0].toUpperCase()+r.word.slice(1))}${r.since?`<br><span class="soft">from ${day(r.since)} ${r.since.slice(0,4)}</span>`:''}${r.until?`<br><span class="soft">until ${day(r.until)}</span>`:''}</td><td>${e(r.place||'')}</td><td>${e(r.ref)}<br><span class="soft">${day(r.on)}</span></td></tr>`).join('')}</table></div>`:'<p>Nothing yet.</p>'}<button data-facts="">Close</button></section>`:''}
 ${files.length?`<section class="panel"><h2>Files people added</h2><div class="scroll"><table><tr><th>File</th><th>Kind</th><th>Added by</th><th class="num">Facts</th><th>Left out</th><th></th></tr>${files.map(f=>`<tr><td>${e(f.name)}</td><td>${e(f.from)}</td><td>${e(f.person)}<br><span class="soft">${ist(f.at)}</span></td><td class="num">${f.records}</td><td>${f.left_out?`<details><summary>${plural(f.left_out,'line')}</summary>${f.warnings.slice(0,8).map(e).join('<br>')}</details>`:f.warnings.length?`<details><summary>None, but look</summary>${f.warnings.slice(0,8).map(e).join('<br>')}</details>`:'None'}</td><td>${can('source')?`<button data-remove="${e(f.id)}">Remove</button>`:''}</td></tr>`).join('')}</table></div></section>`:''}
 <section class="panel dashed"><h2>Left out on purpose</h2><ul class="why">${d.connections.filter(c=>c.state==='never').map(c=>`<li><b>${e(c.name)}</b>. ${e(c.about)}<br><span class="soft">${e(c.text)}</span></li>`).join('')}</ul></section><input type="file" id="giveFile" accept=".xlsx,.csv" hidden aria-label="Reply file"></div>`
}
{const box=$('view-sources')
async function took(get){
 $('msg').textContent=''
 try{const r=await get();note(r.repeat?'That file is already here.':`${plural(r.records,'fact')} read.${r.leftOut?' '+plural(r.leftOut,'line')+' left out: '+r.warnings[0]:''}`);changed('sources','places','conflicts','i4c','notices','packages','history')}catch(err){fail(err)}
}
box.onchange=ev=>{const f=ev.target.files?.[0];if(ev.target.id==='giveFile'&&f){const to=giveTo;if(f.size>5_000_000)fail(Error('This file is larger than 5 MB.'));else took(()=>Api.giveSource(to,f))}}
box.onclick=async ev=>{
 const b=ev.target.closest('button');if(!b)return
 const d=b.dataset
 if(d.give){giveTo=d.give;$('giveFile').value='';$('giveFile').click()}
 else if(d.playFile){b.disabled=true;await took(()=>Api.practiceSource(d.playFile))}
 else if(d.facts!==undefined){factsOf=d.facts;await drawSources();$('facts')?.scrollIntoView({block:'nearest'})}
 else if(d.go)go(d.go)
 else if(d.switch||d.remove){b.disabled=true;try{await(d.switch?Api.switchSource(d.switch,d.on==='true'):Api.removeSource(d.remove));note(d.remove?'Removed. The history still shows that it was here.':d.on==='true'?'Switched on.':'Switched off. Its facts are not used until you switch it on again.');changed('sources','places','conflicts','i4c','notices','packages','history')}catch(err){fail(err);b.disabled=false}}
}}
