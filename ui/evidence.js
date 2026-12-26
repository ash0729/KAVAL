// Evidence that an officer adds beside a complaint or a website, and links that an officer takes out because they are wrong.
let proofOpen='',backOpen='',cutAsk=null
const proofHTML=(p,may)=>`<li class="${p.withdrawn?'struck':''}"><div><b>${p.sha256&&!p.withdrawn&&can('download')?`<a data-file href="${e(Api.proofUrl(p))}">${e(p.name)}</a>`:e(p.name||p.reference)}</b> <span class="soft">${p.sha256?`${e(p.kind)}, ${sizeText(p.bytes)}`:'Kept elsewhere'}</span></div><p>${e(p.note)}${p.name&&p.reference?`. Reference ${e(p.reference)}`:''}</p><p class="soft">${e(p.by)}, ${ist(p.at)}${p.sha256?` <span class="id" title="SHA-256 ${e(p.sha256)}">${e(p.sha256.slice(0,12))}…</span>`:''}</p>${p.withdrawn?`<p class="amber">Withdrawn by ${e(p.withdrawn.by)}: ${e(p.withdrawn.reason)}</p>`:!may?'':backOpen===p.id?`<form class="mark" data-back="${e(p.id)}"><label>Why is it withdrawn?<input name="reason" maxlength="300" autocomplete="off"></label><button class="primary">Withdraw it</button><button type="button" data-back-stop>Cancel</button></form>`:`<button class="plain" data-withdraw="${e(p.id)}">Withdraw</button>`}</li>`
// scope: 'site' or 'case'. The box carries what it belongs to, so the same box works on both pages.
function proofsHTML(scope,id,list,batch=''){
 const may=can('decide'),open=proofOpen===scope+id
 if(!Api.app||!may&&!list.length)return ''
 return `<section class="${scope==='site'?'panel ':''}proofs no-print" data-scope="${scope}" data-id="${e(id)}" data-batch="${e(batch)}">${scope==='site'?'<h2>Evidence you added</h2>':'<h3>Evidence you added</h3>'}${list.length?`<ul class="prooflist">${list.map(p=>proofHTML(p,may)).join('')}</ul>`:`<p>Nothing yet. A photo, a letter or a bank slip can be kept here${scope==='site'?' beside the site':''}.</p>`}
 ${!may?'':open?`<form class="mark" data-proof><label>File<input type="file" name="file" accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.txt,.csv,.xlsx,.docx,.eml,.msg,.json,.mp3,.wav,.m4a,.ogg,.opus,.mp4,.webm,.3gp"></label><label>Or where it is kept<input name="reference" maxlength="200" autocomplete="off" placeholder="General diary 14 of 2026"></label><label>What it shows<input name="note" maxlength="500" autocomplete="off" required></label><button class="primary">Add it</button><button type="button" data-proof-stop>Cancel</button></form>`:'<button data-proof-open>Add evidence</button>'}${scope==='site'&&can('download')?` <a class="button" data-file href="${e(Api.sitePackUrl(id))}">Save everything about this site</a>`:''}</section>`
}
function putProofs(box,list){
 const {scope,id,batch}=box.dataset;if(scope==='site'&&pfNow?.host===id)pfNow.proofs=list
 if(box.isConnected)box.outerHTML=proofsHTML(scope,id,list,batch)
}
// ---- Links an officer takes out ----
const cutWords=c=>c.what==='clue'?`<span class="id">${e(tidy(c.a.slice(c.a.indexOf('|')+1)))}</span> joins nobody`:c.what==='out'?`${e(c.a)} stands alone`:`${e(c.a)} and ${e(c.b)} are not joined`
function cutFormHTML(){
 const c=cutAsk;if(!c)return ''
 return `<form class="mark" id="cutForm"><p><b>${c.what==='clue'?`Take <span class="id">${e(tidy(c.a.slice(c.a.indexOf('|')+1)))}</span> out as a link`:c.what==='out'?'Take one complaint out of this group':`Take out the link between ${e(c.a)} and ${e(c.b)}`}</b></p>${c.ids?`<label>Complaint<select name="a">${c.ids.map(id=>`<option>${e(id)}</option>`).join('')}</select></label>`:''}<label>Why is it wrong?<input name="reason" maxlength="300" autocomplete="off" placeholder="${c.what==='clue'?'It is the number of a xerox shop':'She only passed the number on'}"></label><button class="primary">Take it out</button><button type="button" data-cut-stop>Cancel</button></form>`
}
const cutsHTML=()=>state.cuts?.length?`<section class="panel" id="cuts"><h2>Links taken out</h2><p>An officer said that these are wrong. KAVAL joins nothing through them.</p><ul class="why">${state.cuts.map(c=>`<li><b>${cutWords(c)}</b><br><span class="soft">${e(c.by||'An officer')}, ${ist(c.at)}: ${e(c.reason)}.${c.known?' It is remembered as known to be fine.':''}</span>${can('decide')&&!c.known?` <button class="plain" data-put-back="${e(c.what)}" data-a="${e(c.a)}" data-b="${e(c.b)}">Put back</button>`:''}</li>`.replace('..','.')).join('')}</ul></section>`:''
// The same file, worked out again: the place on the page and the decisions stay.
function takeBatch(next,said){
 const s=state;state={...next,selected:s.selected,decisions:s.decisions,others:null,money:null,known:null,knownNow:null,byId:null};marking=null;cutAsk=null
 for(const k in drawn)if(k!=='lab'&&k!=='check')delete drawn[k]
 note(said);render();counts();if(view!=='complaints')draw()
}
async function changeLink(d,back){
 const s=state,was=s.campaigns.find(c=>c.id===group)?.complaints||[];$('msg').textContent=''
 try{const next=await Api.changeLink(s,d,back);if(state!==s)return;group=next.campaigns.find(c=>c.complaints.some(id=>was.includes(id)&&id!==d.a))?.id||'';takeBatch(next,back?'The link is back. The groups were worked out again.':'Taken out. The groups were worked out again.')}catch(err){fail(err)}
}
// The list of links under the drawing of connected websites.
const tieCutHTML=p=>`${p.links.length&&can('decide')?`<details class="gapup"><summary>Is one of these links wrong?</summary><form class="mark" id="tieCut"><label>Website<select name="b">${p.links.map(l=>`<option>${e(l.host)}</option>`).join('')}</select></label><label>Why is it wrong?<input name="reason" maxlength="300" autocomplete="off"></label><button>Take it out</button></form></details>`:''}${p.cut?.length?`<h3 class="gapup">Links taken out</h3><ul class="why">${p.cut.map(c=>`<li><b class="id">${e(c.host)}</b><br><span class="soft">${e(c.by)}, ${ist(c.at)}: ${e(c.reason)}</span>${can('decide')?` <button class="plain" data-tie-back="${e(c.host)}">Put back</button>`:''}</li>`).join('')}</ul>`:''}`
async function changeTie(d,back){$('msg').textContent='';const h=pfNow.host;try{const p=await Api.changeLink(state,{what:'site',a:h,...d},back);if(pfNow?.host===h)putSite(p);note(back?'The link is back.':'Taken out. KAVAL no longer ties these two sites together.')}catch(err){fail(err)}}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('button');if(!b)return
 const box=b.closest('.proofs'),redo=()=>Api.proofs(box.dataset).then(l=>putProofs(box,l)).catch(fail)
 if(b.dataset.proofOpen!==undefined){proofOpen=box.dataset.scope+box.dataset.id;redo().then(()=>document.querySelector('.proofs [name=file]')?.focus())}
 else if(b.dataset.proofStop!==undefined){proofOpen='';redo()}
 else if(b.dataset.withdraw){backOpen=b.dataset.withdraw;redo().then(()=>document.querySelector('[data-back] input')?.focus())}
 else if(b.dataset.backStop!==undefined){backOpen='';redo()}
 else if(b.dataset.cut){cutAsk={what:b.dataset.cut,a:b.dataset.a,b:b.dataset.b||'',ids:b.dataset.cut==='out'?state.campaigns.find(c=>c.id===group)?.complaints:null};drawGroups();document.querySelector('#cutForm input').focus()}
 else if(b.dataset.cutStop!==undefined){cutAsk=null;drawGroups()}
 else if(b.dataset.putBack){b.disabled=true;changeLink({what:b.dataset.putBack,a:b.dataset.a,b:b.dataset.b},true)}
 else if(b.dataset.tieBack){b.disabled=true;changeTie({b:b.dataset.tieBack},true)}
})
document.addEventListener('submit',async ev=>{
 const f=ev.target;if(!f.matches('[data-proof],[data-back],#cutForm,#tieCut'))return
 ev.preventDefault();ev.stopImmediatePropagation();$('msg').textContent='';const reason=f.reason?.value.trim()
 if(f.id==='cutForm'||f.id==='tieCut'){
  if(reason.length<3)return fail(Error('Say why the link is wrong.'))
  return f.id==='tieCut'?changeTie({b:f.b.value,reason}):changeLink({...cutAsk,ids:undefined,a:f.a?.value||cutAsk.a,reason})
 }
 const box=f.closest('.proofs'),b=f.querySelector('.primary');b.disabled=true
 try{
  let l;if(f.dataset.back){l=await Api.withdrawProof(f.dataset.back,reason);backOpen='';note('Withdrawn. It stays in the history.')}
  else{l=await Api.addProof(box.dataset,{file:f.file.files[0],reference:f.reference.value,note:f.note.value});proofOpen='';note('Kept on this computer, with its fingerprint.')}
  putProofs(box,l);delete drawn.history
 }catch(err){b.disabled=false;fail(err)}
},true)
