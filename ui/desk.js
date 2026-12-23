// Two desks: looking clues up in I4C by hand, and settling the places where sources do not agree.
// KAVAL is not connected to I4C. A person looks on the official site and types what they saw.
const PLAY=()=>practising.filter(p=>p.username!==me?.username)
const playAs=(name,why)=>{const p=me?.practice&&practising.find(p=>p.name===name)||null;return p?`<button data-play="${e(p.username)}">${why} ${e(p.name)}</button>`:''}
document.addEventListener('click',ev=>{const b=ev.target.closest?.('[data-play]');if(b){b.disabled=true;become(b.dataset.play).catch(fail)}})
const CLUE={payment:'Payment ID',phone:'Phone number',site:'Site'},SAW={found:'It has a record','not found':'No record found','could not check':'I could not check'}
let i4cShow='todo',i4cAt='',i4cForm={outcome:'',ref:'',note:''},playSaid=null
const stage=c=>c.half?(c.half.byId===me?.id?'mine':'second'):c.i4c.state==='not checked'?'new':c.i4c.state==='differs'?'differs':c.i4c.old?'old':'done'
const STAGE={new:['','Not looked up'],second:['warn','Needs a second person'],mine:['warn','Waiting for someone else'],differs:['bad','Answers differ'],old:['warn','Look again, over 7 days old'],done:['good','Checked by two people']}
const I4C_FILTER={todo:['To do',c=>['new','second','differs','old'].includes(stage(c))],second:['Needs a second person',c=>stage(c)==='second'],done:['Checked',c=>['done','old'].includes(stage(c))],all:['All',()=>true]}
function answerHTML(c){
 const i=c.i4c,st=stage(c)
 if(st==='second')return `<p><b>${e(c.half.by)}</b> looked this up on ${ist(c.half.at)}. Their answer stays hidden until you save yours. That way you really look.</p>`
 if(st==='mine')return `<p>You did the first look-up on ${ist(c.half.at)}. A different person must do the second. ${playAs('DIG B (practice)','Practise as')||playAs('Officer A (practice)','Practise as')}</p>`
 if(i.state==='not checked')return ''
 return `<p class="answer ${i.state==='differs'?'bad':i.outcome==='found'?'warn':''}"><b>${i.state==='differs'?'The two answers differ':SAW[i.outcome]}</b>${i.ref?`<span class="id">${e(i.ref)}</span>`:''}<span>${e(i.by)}${i.second?' and '+e(i.second):''}, ${ist(i.at)}</span></p>${i.outcome==='not found'&&i.state==='confirmed'?'<p><b>No record does not mean safe.</b> The official list is not complete. It only holds what people reported.</p>':''}${i.outcome==='found'&&i.state==='confirmed'?'<p>A record means someone reported it. It is not proof that a person did wrong.</p>':''}`
}
function clueHTML(c){
 const st=stage(c),ask=!Api.app||st!=='mine'
 return `<section class="panel"><div class="cluehead"><div><p class="soft">${CLUE[c.kind]} in ${plural(c.count,'complaint')}</p><h2 class="id">${e(tidy(c.value))}</h2></div><button id="copyClue">Copy it</button></div>${answerHTML(c)}
 ${ask?`<ol class="steps"><li><b>Copy the clue.</b> Use the button above.</li><li><b>Open the official site yourself.</b> Type <span class="id">cybercrime.gov.in</span> in your browser and choose Report &amp; Check Suspect. KAVAL has no link on purpose, so nobody can swap it for a fake.</li><li><b>Write down what you saw.</b></li></ol>
 ${Api.app?can('i4c')?`<form id="i4cForm"><div class="choices" role="radiogroup" aria-label="What did you see?">${Object.entries(SAW).map(([k,t])=>`<label><input type="radio" name="outcome" value="${k}" ${i4cForm.outcome===k?'checked':''} required><span>${t}</span></label>`).join('')}</div>
 <div class="maps"><label id="refBox" ${i4cForm.outcome==='found'?'':'hidden'}>Record number you saw<input name="ref" value="${e(i4cForm.ref)}" autocomplete="off" maxlength="60"></label><label>${i4cForm.outcome==='could not check'?'Why not?':'Note, if you want'}<input name="note" value="${e(i4cForm.note)}" autocomplete="off" maxlength="500"></label></div><button class="primary">Save my answer</button></form>`:'<p class="soft">Your role can read this but not look things up.</p>':'<p class="soft">Saving an answer needs the KAVAL app, because two different people must sign in.</p>'}`:''}</section>
 <section class="panel dashed"><h2>No internet? Practise here</h2><p>This small register is invented. It is <b>not</b> I4C.</p><form class="ask small" id="playForm"><input name="q" aria-label="Clue to look up in the practice register" value="${e(tidy(playSaid?.asked||c.value))}" autocomplete="off"><button>Look it up</button></form><p id="playOut" role="status">${playSaid?playHTML(playSaid):''}</p></section>
 <section class="panel"><h2>Seen in</h2><div class="sites">${c.ids.slice(0,14).map(id=>`<button data-case="${e(id)}">${e(id)}, ${e(caseOf(id)?.district||'')}</button>`).join('')}</div>${c.says.length?`<h3 style="margin-top:16px">Other sources say</h3><ul class="why">${c.says.map(s=>`<li>${e(s.source)} ${e(s.ref)}: <b>${e(s.says)}</b>${s.place?', '+e(s.place):''}, ${day(s.on)}</li>`).join('')}</ul>`:''}</section>`
}
const playHTML=r=>r.status==='bad'?e(r.text):r.status==='found'?`Practice register: <b>it has a record</b>, number <span class="id">${e(r.ref)}</span>, reported ${plural(r.reports,'time')}.`:'Practice register: <b>no record found</b>.'
async function drawI4c(){
 const s=state,box=$('view-i4c');let x
 if(!box.firstChild)box.innerHTML='<div class="page"><p>Reading the clues</p></div>'
 try{x=await others(s)}catch(err){return fail(err)}
 if(s!==state)return
 const all=x.clues,n=k=>all.filter(I4C_FILTER[k][1]).length
 if(!n(i4cShow))i4cShow=n('todo')?'todo':'all'
 const some=all.filter(I4C_FILTER[i4cShow][1]).sort((a,b)=>(stage(b)==='second')-(stage(a)==='second')),c=all.find(c=>c.kind+'|'+c.value===i4cAt)||some[0]
 if(c)i4cAt=c.kind+'|'+c.value
 const twice=all.filter(c=>['done','old'].includes(stage(c))).length
 box.innerHTML=`<div class="page"><section class="lead"><div><h2>Two people look. Then we believe it.</h2><p>I4C is the national cyber crime centre. KAVAL is not connected to it. You look on the official site, and a second person looks again without seeing your answer.</p></div><div class="big"><b>${twice}</b><span>of ${all.length} clues checked twice</span></div></section>
 ${all.length?`<div class="groups"><div><div class="tabs" role="group" aria-label="Show">${Object.entries(I4C_FILTER).filter(([k])=>n(k)||k==='all').map(([k,[t]])=>`<button data-show="${k}" aria-pressed="${k===i4cShow}">${t} ${n(k)}</button>`).join('')}</div><div class="list tall" role="group" aria-label="Clues">${some.slice(0,60).map(q=>`<button data-clue="${e(q.kind+'|'+q.value)}" aria-pressed="${q===c}"><b class="id">${e(tidy(q.value))}</b><span class="soft">${CLUE[q.kind]}, ${plural(q.count,'complaint')}</span> <em class="${STAGE[stage(q)][0]}">${STAGE[stage(q)][1]}</em></button>`).join('')}${some.length>60?`<p class="soft">And ${some.length-60} more. Finish these first.</p>`:''}</div></div><div class="stack">${clueHTML(c)}</div></div>`:'<section class="panel"><h2>Nothing to look up</h2><p>These complaints name no phone number, payment ID or site of a suspect.</p></section>'}</div>`
}
{const box=$('view-i4c'),again=sel=>drawI4c().then(()=>box.querySelector(sel)?.focus({preventScroll:true}))
box.oninput=ev=>{const f=ev.target.name;if(!ev.target.closest('#i4cForm')||!(f in i4cForm))return;i4cForm[f]=ev.target.value;if(f==='outcome'){const why=ev.target.value==='could not check';$('refBox').hidden=ev.target.value!=='found';$('i4cForm').querySelector('[name=note]').parentElement.firstChild.data=why?'Why not?':'Note, if you want'}}
box.onclick=async ev=>{
 const b=ev.target.closest('button');if(!b)return
 if(b.dataset.show){i4cShow=b.dataset.show;i4cAt='';playSaid=null;i4cForm={outcome:'',ref:'',note:''};again(`[data-show="${i4cShow}"]`)}
 else if(b.dataset.clue){i4cAt=b.dataset.clue;playSaid=null;i4cForm={outcome:'',ref:'',note:''};again('.list [aria-pressed=true]')}
 else if(b.dataset.case)openCase(b.dataset.case)
 else if(b.id==='copyClue'){const v=i4cAt.split('|')[1];try{await navigator.clipboard.writeText(v);b.textContent='Copied'}catch{b.textContent='Select it and press Ctrl+C';getSelection().selectAllChildren(box.querySelector('.cluehead h2'))}}
}
box.onsubmit=async ev=>{
 ev.preventDefault()
 if(ev.target.id==='playForm'){const q=ev.target.q.value;playSaid={...Kaval.practiceRegister(q),asked:q};$('playOut').innerHTML=playHTML(playSaid);return}
 const [kind,value]=i4cAt.split('|'),b=ev.target.querySelector('.primary');b.disabled=true;$('msg').textContent=''
 try{
  const c=await Api.answer({kind,value,...i4cForm});i4cForm={outcome:'',ref:'',note:''};playSaid=null
  note(c.state==='waiting'?'Saved. Your answer stays hidden until a second person has looked.':c.state==='confirmed'?'Both answers match. It is confirmed.':'The two answers do not match. KAVAL added it to Disagreements.');changed('conflicts','places','packages','history','sources')
 }catch(err){fail(err);b.disabled=false}
}}

// ---- Disagreements ----
const GRADE={stop:['bad','Settle this first'],check:['warn','Please check'],note:['','Good to know']}
let clashAt='',clashShow='open',clashForm={trust:'',reason:''}
function clashHTML(d){
 const sure=d.state==='settled',may=Api.app&&can('settle')&&(d.level!=='stop'||can('settle-serious')),mark=c=>sure&&d.settled.trust===c.source?'trusted':sure&&d.settled.trust!=='None of them'?'faded':''
 return `<section class="panel"><p><em class="${GRADE[d.level][0]}">${GRADE[d.level][1]}</em> <span class="soft">${d.subject.kind==='complaint'?'Complaint':CLUE[d.subject.kind]}</span></p><h2 class="clashname">${e(d.title)}</h2><p class="id clashid">${e(tidy(d.subject.value))}</p>
 <div class="versus">${d.claims.map(c=>`<div class="${mark(c)}"><span>${e(c.source)}</span><b>${e(c.says)}</b><small>${[c.source.includes(c.ref)?'':c.ref,c.on&&day(c.on)].filter(Boolean).map(e).join(', ')||'&nbsp;'}</small>${mark(c)==='trusted'?'<em class="good">Trusted</em>':''}</div>`).join('<i aria-hidden="true">≠</i>')}</div>
 <p class="reason">${e(d.reason)}</p><p><b>What to do:</b> ${e(d.next)}</p>
 ${d.state==='changed'?`<p class="answer warn"><b>A source changed after this was settled</b><span>${e(d.settled.by)} had trusted: ${e(d.settled.trust)}. Please look again.</span></p>`:''}
 ${sure?`<p class="answer good"><b>${d.settled.trust==='None of them'?'None of them is trusted':'Trusted: '+e(d.settled.trust)}</b><span>${e(d.settled.reason)}</span><span>${e(d.settled.by)}, ${ist(d.settled.at)}</span></p>${may?'<button id="reopen">Open it again</button>':''}`
 :may?`<form id="clashForm"><h3>Which one do you trust?</h3><div class="choices" role="radiogroup" aria-label="Which one do you trust?">${[...new Set(d.claims.map(c=>c.source)),'None of them'].map(t=>`<label><input type="radio" name="trust" value="${e(t)}" ${clashForm.trust===t?'checked':''} required><span>${e(t)}</span></label>`).join('')}</div><div class="fields"><label>How do you know?<input name="reason" value="${e(clashForm.reason)}" maxlength="500" autocomplete="off" placeholder="Phoned the bank branch and asked" required minlength="5"></label></div><button class="primary">Settle it</button></form>`
 :`<p class="soft">${!Api.app?'Settling needs the KAVAL app, because your name goes with the answer.':d.level==='stop'&&can('settle')?'This one is serious, so a supervisor must settle it. '+playAs('DIG B (practice)','Practise as'):'Your role can read this but not settle it.'}</p>`}
 <h3 style="margin:18px 0 0">Complaints it touches</h3><div class="sites">${d.complaints.slice(0,14).map(id=>`<button data-case="${e(id)}">${e(id)}, ${e(caseOf(id)?.district||'')}</button>`).join('')}${d.complaints.length>14?`<span class="soft">and ${d.complaints.length-14} more</span>`:''}</div></section>`
}
async function drawConflicts(){
 const s=state,box=$('view-conflicts');let x
 if(!box.firstChild)box.innerHTML='<div class="page"><p>Comparing the sources</p></div>'
 try{x=await others(s)}catch(err){return fail(err)}
 if(s!==state)return
 const all=x.disagreements,open=all.filter(d=>d.state!=='settled'),done=all.filter(d=>d.state==='settled');if(clashShow==='open'&&!open.length||clashShow==='done'&&!done.length)clashShow=open.length?'open':'done'
 const some=clashShow==='open'?open:done,d=some.find(d=>d.id===clashAt)||some[0];clashAt=d?.id||''
 box.innerHTML=`<div class="page"><section class="lead"><div><h2>Two sources. Two stories.</h2><p>KAVAL shows both sides and never picks the winner. You do, and you say how you know.</p></div><div class="big"><b>${open.filter(d=>d.level==='stop').length}</b><span>must be settled before a notice or package</span></div></section>
 ${d?`<div class="groups"><div><div class="tabs" role="group" aria-label="Show"><button data-show="open" aria-pressed="${clashShow==='open'}">Open ${open.length}</button><button data-show="done" aria-pressed="${clashShow==='done'}" ${done.length?'':'disabled'}>Settled ${done.length}</button></div><div class="list tall" role="group" aria-label="Disagreements">${some.slice(0,80).map(q=>`<button data-clash="${e(q.id)}" aria-pressed="${q===d}"><b>${e(q.title)}</b><span class="soft id">${e(tidy(q.subject.value))}</span> <em class="${q.state==='settled'?'good':GRADE[q.level][0]}">${q.state==='settled'?'Settled':q.state==='changed'?'Changed, look again':GRADE[q.level][1]}</em></button>`).join('')}</div></div><div class="stack">${clashHTML(d)}</div></div>`:`<section class="panel"><h2>Nothing disagrees</h2><p>${x.records.length?'Every source KAVAL has tells the same story about these complaints.':'KAVAL has no other sources yet. Add a reply from a bank or phone company under <a href="#sources">Connections</a>.'}</p></section>`}</div>`
}
{const box=$('view-conflicts'),again=sel=>drawConflicts().then(()=>box.querySelector(sel)?.focus({preventScroll:true}))
box.oninput=ev=>{if(ev.target.name in clashForm)clashForm[ev.target.name]=ev.target.value}
async function settle(trust,reason){
 $('msg').textContent=''
 try{const d=(await others()).disagreements.find(d=>d.id===clashAt),r=await Api.settle(state,d,trust,reason);clashForm={trust:'',reason:''};note(r.state==='settled'?'Settled. Your name and reason are saved with it.':'It is open again.');if(r.state!=='settled')clashShow='open'}catch(err){fail(err);if(err.status!==409&&err.status!==404)return}
 changed('conflicts','notices','packages','history')
}
box.onclick=ev=>{
 const b=ev.target.closest('button');if(!b)return
 if(b.dataset.clash){clashAt=b.dataset.clash;clashForm={trust:'',reason:''};again('.list [aria-pressed=true]')}
 else if(b.dataset.show){clashShow=b.dataset.show;clashAt='';again('.tabs [aria-pressed=true]')}
 else if(b.dataset.case)openCase(b.dataset.case)
 else if(b.id==='reopen')settle('','')
}
box.onsubmit=ev=>{ev.preventDefault();settle(clashForm.trust,clashForm.reason)}}
