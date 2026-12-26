// What KAVAL knows from before about the clues of the open file, complaints that came a second time, and the lines a file left out.
const knownOf=(s=state)=>s.known||=Api.known(s).then(k=>{s.knownNow=k;return k}).catch(err=>{s.known=null;throw err})
const clueNow=key=>state.knownNow?.clues[key]
// The strongest word about any clue of one complaint, for the list on the left.
function rowKnownHTML(r){
 const again=state.earlier?.[r.id],k=state.knownNow,mine=(k?.of[r.id]||[]).map(x=>k.clues[x].status.id),hard=['clash','blacklisted','actioned','watching'].find(x=>mine.includes(x))
 return (mine.length?`<span class="site ${hard?'red':'amber'}">${{clash:'Sources disagree about a clue',blacklisted:'A clue is blacklisted',actioned:'A clue was acted on before',watching:'A clue you watch for',undefined:'A clue was reported before'}[hard]}</span>`:'')+(again?`<span class="site">In an earlier file</span>`:'')
}
function clueKnownHTML(f){
 const key=Kaval.clueKey(f),c=key&&clueNow(key);if(marking?.what==='remember'&&marking.key===key)return `<form class="mark" id="rememberClue"><label>What should KAVAL remember?<select name="state"><option value="watch">Watch for it in later files</option><option value="genuine" ${marking.state==='genuine'?'selected':''}>It is known to be fine</option></select></label><label>Why<input name="reason" maxlength="300" autocomplete="off" placeholder="The bank's own payment ID, from its letter"></label><button class="primary">Remember it</button><button type="button" data-mark-stop>Cancel</button></form>`
 if(!c)return ''
 return `<div class="known">${plateHTML(c.status,true)}${c.status.also.map(s=>plateHTML(s,true)).join('')}<span>${e(c.status.why)}</span></div>${c.seen.length?`<ul class="elsewhere no-print">${c.seen.map(x=>`<li><button class="plain" data-far="${e(x.batch)}" data-far-id="${e(x.id)}">${e(x.id)}</button> <span class="soft">in ${e(x.name)}, ${ist(x.at)}</span></li>`).join('')}${c.more?`<li class="soft">And ${c.more} more</li>`:''}</ul>`:''}`
}
const rememberHTML=f=>{const key=Kaval.clueKey(f);if(!key||key.startsWith('site|')||f.status==='excluded'||f.status==='unknown')return '';return clueNow(key)?.said?`<button data-forget="${e(key)}">Stop remembering</button>`:`<button data-remember="${e(key)}">Remember it</button>`}
// The same complaint can come again the next day. Then the earlier answer is shown, and nothing is decided by itself.
function againHTML(r){
 const x=state.earlier?.[r.id];if(!x)return ''
 return `<section id="again"><h3>In an earlier file</h3><p>${e(r.id)} was already in ${e(x.name)}, opened ${ist(x.at)}. ${x.same?'The words are the same.':'<b class="amber">The words are different now.</b> Read it again.'} ${x.state?`${x.state==='Flagged'?'Flagged for review':'Dismissed'} there by ${e(x.by)}${x.reason?': '+e(x.reason):''}.`:'Nobody decided about it there.'}</p><button class="no-print" data-far="${e(x.batch)}" data-far-id="${e(r.id)}">Open it there</button></section>`
}
function openFar(batch,id){open(()=>Api.batch(batch).then(s=>{setTimeout(()=>{if(state.batchId===batch)openCase(id)});return s}))}
async function rememberClue(key,value,reason){
 const at=key.indexOf('|'),s=state,joins=value==='genuine'||clueNow(key)?.said?.state==='genuine';$('msg').textContent=''
 try{const k=await Api.sayKnown(s,{kind:key.slice(0,at),value:key.slice(at+1),state:value,reason,expectedVersion:clueNow(key)?.said?.version||0});if(s!==state)return;delete drawn.history;delete drawn.home
  const told=value==='clear'?'KAVAL no longer remembers it.':value==='watch'?'KAVAL will point at it in every file.':'Remembered as known to be fine. It no longer joins complaints.'
  if(joins){const next=await Api.again(s);if(s===state)takeBatch(next,told);return}
  s.knownNow=k;s.known=Promise.resolve(k);marking=null;note(told);render()}catch(err){if(err.status===409)s.known=null;fail(err)}
}
// ---- Lines a file left out ----
const leftText=n=>n===1?'1 line was left out':n.toLocaleString('en-IN')+' lines were left out'
function showLeft(){
 const l=state.leftOut,d=$('mapping'),most=200
 d.innerHTML=`<form method="dialog"><h2 id="mapTitle">${leftText(l.length)}</h2><p>${state.data.length===1?'The other complaint is':'The other '+state.data.length.toLocaleString('en-IN')+' complaints are'} open. Correct these lines in your file and open it again. Complaints that KAVAL already has will be marked.</p>
 <div class="scroll left-lines"><table><tr><th class="num">Row</th><th>Complaint</th><th>What is wrong</th><th>What to do</th></tr>${l.slice(0,most).map(x=>`<tr><td class="num">${x.row}</td><td class="id">${e(x.id)||'<span class="soft">None</span>'}</td><td>${e(x.why)}</td><td>${e(x.todo)}</td></tr>`).join('')}</table></div>${l.length>most?`<p class="soft">And ${l.length-most} more in the list you can save.</p>`:''}
 <div class="actions">${!Api.app?'<button type="button" id="saveLeft">Save this list</button>':can('download')?`<a class="button" data-file href="${e(Api.leftUrl(state))}">Save this list</a>`:''}<button class="primary" value="cancel">Go on</button></div></form>`
 if(!d.open)d.showModal()
 if($('saveLeft'))$('saveLeft').onclick=()=>save('KAVAL-lines-left-out.csv','\uFEFF'+[['Row in the file','Complaint number','What is wrong','What to do'],...l.map(x=>[x.row,x.id,x.why,x.todo])].map(r=>r.map(v=>{const t=String(v);return '"'+(/^[=+\-@\t\r]/.test(t)?"'"+t:t).replace(/"/g,'""')+'"'}).join(',')).join('\r\n'))
}
