// Linked groups: complaints on both sides, the clues they share in the middle.
let group='',boardAll=false
const cut=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s
const NAME=k=>Kaval.KEY_LABEL[k]||k
function boardHTML(c){
 const keys=c.keys.slice(0,7).map(k=>({...k,ids:new Set(k.ids)}))
 for(const p of c.weakLinks)if(!keys.some(k=>k.ids.has(p.a)&&k.ids.has(p.b))&&keys.length<8)keys.push({type:'weak',value:p.basis.map(b=>NAME(b.kind)).join(' + '),label:'Two weaker clues',ids:new Set([p.a,p.b])})
 // Keep complaints that share the same clue next to each other, so lines cross less.
 const rank=id=>{const i=keys.findIndex(k=>k.ids.has(id));return i<0?99:i},max=boardAll?80:22
 const ids=[...c.complaints].sort((a,b)=>rank(a)-rank(b)),shown=ids.slice(0,max),slim=innerWidth<640,half=slim?shown.length:Math.ceil(shown.length/2),rows=Math.max(half,keys.length*2)
 const H=Math.max(170,rows*31+16),W=slim?372:860,cx=slim?W-98:W/2,wide=slim?98:118,yk=i=>(i+.5)*H/keys.length,at={} // on a phone: one column of complaints, one of clues
 shown.forEach((id,i)=>{if(slim){at[id]={x:78,y:(i+.5)*H/half};return}const right=i%2,n=right?shown.length-half:half;at[id]={x:right?W-168:168,y:((i>>1)+.5)*H/n,right}})
 const lines=keys.flatMap((k,i)=>shown.filter(id=>k.ids.has(id)).map(id=>{const p=at[id],x=p.right?cx+wide:cx-wide,m=(p.x+x)/2;return `<path pathLength="1" data-a="${e(id)}" data-k="${i}" d="M${p.x} ${p.y.toFixed(1)}C${m} ${p.y.toFixed(1)} ${m} ${yk(i).toFixed(1)} ${x} ${yk(i).toFixed(1)}"/>`}))
 return `<div class="graph${slim?' slim':''}"><svg viewBox="0 0 ${W} ${H}" role="group" aria-label="${e(plural(c.complaints.length,'complaint')+' joined by '+plural(keys.length,'shared clue')+'. The table below lists them.')}">${lines.join('')}
 ${shown.map(id=>{const p=at[id],r=caseOf(id);return `<g class="node" tabindex="0" role="button" data-case="${e(id)}" aria-label="Open ${e(id)}, ${e(r.district)}"><rect x="${p.right?p.x-10:0}" y="${p.y-15}" width="${slim?p.x+10:178}" height="30" fill="transparent"/><circle cx="${p.x}" cy="${p.y}" r="6"/><text x="${p.right?p.x+14:p.x-14}" y="${p.y+4.5}" text-anchor="${p.right?'start':'end'}">${e(cut(id,slim?8:14))}${slim?'':`<tspan fill="#46584f"> ${e(cut(r.district,16))}</tspan>`}</text></g>`}).join('')}
 ${keys.map((k,i)=>`<g class="hub" tabindex="0" data-key="${i}" aria-label="${e(k.label+' '+k.value+', in '+plural(k.ids.size,'complaint'))}"><rect x="${cx-wide}" y="${yk(i)-21}" width="${wide*2}" height="42" rx="9"/><text class="t" x="${cx}" y="${yk(i)-5}" text-anchor="middle">${e(k.label)} · ${k.ids.size}</text><text x="${cx}" y="${yk(i)+12}" text-anchor="middle">${e(cut(tidy(k.value),slim?23:26))}</text><title>${e(k.value)}</title></g>`).join('')}</svg></div>
 ${ids.length>shown.length?`<button id="boardAll">Show all ${ids.length} complaints</button>`:''}${ids.length>80?`<p class="soft">The drawing stops at 80. The complaint list has them all.</p>`:''}`
}
function daysHTML(c){
 if(!c.first)return '<p>Unknown. These complaints have no dates.</p>'
 const D=864e5,a=Date.parse(c.first),n=Math.min(60,Math.round((Date.parse(c.last)-a)/D)+1),count=Array.from({length:n},(_,i)=>{const d=new Date(a+i*D).toISOString().slice(0,10);return {d,n:c.complaints.filter(id=>caseOf(id).date===d).length}}),top=Math.max(...count.map(x=>x.n))
 return `<div class="daybar" role="img" aria-label="Complaints each day: ${e(count.filter(x=>x.n).map(x=>day(x.d)+' '+x.n).join(', '))}">${count.map(x=>`<i class="${x.n?'':'none'}" style="height:${x.n/top*100}%" title="${day(x.d)}: ${plural(x.n,'complaint')}"></i>`).join('')}</div><div class="dayends"><span>${day(c.first)}</span><span>Most in one day: ${top}</span><span>${day(c.last)}</span></div>`
}
function drawGroups(){
 const cs=state.campaigns,c=cs.find(c=>c.id===group)||cs[0],box=$('view-groups')
 if(!c){box.innerHTML=`<div class="page"><section class="panel"><h2>No linked groups here</h2><p>KAVAL joins complaints when they share one strong clue, such as a payment ID, or two different weaker ones. No two complaints in this set do.</p></section>${cutsHTML()}</div>`;return}
 group=c.id
 const left=c.complaints.filter(id=>!decisionOf(caseOf(id))).length,not=c.notJoined,more=(c.notJoinedCount??not.length)-5,mayCut=can('decide')
 box.innerHTML=`<div class="page"><div class="groups"><div class="list" role="group" aria-label="Linked groups">${cs.slice(0,30).map(x=>`<button data-pick="${e(x.id)}" aria-pressed="${x===c}"><b>${e(tidy(x.lead))}</b><span class="soft">${e(x.label)}. ${plural(x.complaints.length,'complaint')}</span></button>`).join('')}</div>
 <div style="display:grid;gap:22px;min-width:0"><section class="panel"><h2>${plural(c.complaints.length,'complaint')} linked to <span class="id">${e(tidy(c.lead))}</span></h2><p>${e(c.label)}. ${e(list(c.districts.slice(0,8)))}${c.districts.length>8?' and '+(c.districts.length-8)+' more':''}. Point at a clue to see who shares it. Press a complaint to open it.</p>${boardHTML(c)}
 <div class="actions" style="justify-content:flex-start;margin-top:12px">${left&&!can('decide')?`<span class="soft">${plural(left,'complaint')} still to review.</span>`:left?`<button class="primary" id="flagAll">Flag ${left===c.complaints.length?'all '+left:'the other '+left} for review</button>`:'<b class="teal">✓ All reviewed</b>'}</div></section>
 <section class="panel moneyline" id="groupMoney" hidden></section>
 <div class="two"><div style="display:grid;gap:22px;align-content:start;min-width:0"><section class="panel"><h2>When they came in</h2><p>Complaints each day.</p>${daysHTML(c)}</section>
 <section class="panel"><h2>Shared clues</h2><div class="scroll"><table><tr><th>Kind</th><th>Clue</th><th class="num">Complaints</th>${mayCut?'<th></th>':''}</tr>${c.keys.map(k=>`<tr><td>${e(k.label)}</td><td class="id">${e(tidy(k.value))}</td><td class="num">${k.ids.length}</td>${mayCut?`<td><button class="plain" data-cut="clue" data-a="${e(k.type+'|'+k.value)}">Wrong link</button></td>`:''}</tr>`).join('')}${c.weakLinks.slice(0,8).map(p=>`<tr><td>Two weaker clues</td><td>${e(p.basis.map(b=>NAME(b.kind)+': '+b.value).join('. '))}</td><td class="num">2</td>${mayCut?`<td><button class="plain" data-cut="pair" data-a="${e(p.a)}" data-b="${e(p.b)}">Wrong link</button></td>`:''}</tr>`).join('')}</table></div>${cutAsk?cutFormHTML():mayCut?'<button data-cut="out" class="gapup">A complaint does not belong here</button>':''}</section>${cutsHTML()}</div>
 <section class="panel"><h2>Kept apart on purpose</h2><p>Things that look alike but were not enough to join.</p>${not.length?`<ul class="why">${not.slice(0,5).map(n=>`<li><b>${e(n.ids.length>4?n.ids.length+' complaints':list(n.ids))}</b><br><span class="soft">${e(n.reason)}</span></li>`).join('')}</ul>${more>0?`<p class="soft">And ${more.toLocaleString('en-IN')} more.</p>`:''}`:'<p>Nothing else came close to this group.</p>'}</section></div>
</div></div></div>`
 moneyLine('groupMoney',c.complaints)
}
function light(t){
 const g=document.querySelector('.graph');if(!g)return
 g.querySelectorAll('.on').forEach(x=>x.classList.remove('on'));g.classList.toggle('lit',!!t)
 if(!t)return
 t.classList.add('on')
 const mine=[...g.querySelectorAll('path')].filter(p=>t.dataset.key?p.dataset.k===t.dataset.key:p.dataset.a===t.dataset.case)
 for(const p of mine){p.classList.add('on');g.querySelector(`[data-key="${p.dataset.k}"]`).classList.add('on');[...g.querySelectorAll('.node')].find(n=>n.dataset.case===p.dataset.a).classList.add('on')}
}
{const box=$('view-groups'),find=ev=>ev.target.closest?.('.node,.hub')
box.onpointerover=ev=>light(find(ev));box.onpointerleave=()=>light()
box.addEventListener('focusin',ev=>light(find(ev)))
box.onkeydown=ev=>{const n=find(ev);if(n?.dataset.case&&(ev.key==='Enter'||ev.key===' ')){ev.preventDefault();openCase(n.dataset.case)}}
box.onclick=ev=>{
 const n=find(ev),b=ev.target.closest('button')
 if(n?.dataset.case)openCase(n.dataset.case)
 else if(b?.dataset.pick){group=b.dataset.pick;boardAll=false;cutAsk=null;drawGroups();box.querySelector('[aria-pressed=true]').focus()}
 else if(b?.id==='boardAll'){boardAll=true;drawGroups()}
 else if(b?.id==='flagAll'){const c=state.campaigns.find(c=>c.id===group);b.disabled=true;decide(c.complaints.filter(id=>!decisionOf(caseOf(id))),'Flagged','Flagged with its linked group')}
}}
matchMedia('(max-width:639px)').addEventListener('change',()=>{delete drawn.groups;if(view==='groups')draw()})
