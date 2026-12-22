// Notices: ten checks that must all pass before a draft can be made. Nothing is ever sent.
let noticeFor='',form={},gateResult=null,ticket=null,verifyResult=null,gateTurn=0
const FIELDS=['url','ground','reviewer','approver','rank','reference']
const ready=()=>state.data.filter(r=>decisionOf(r)?.state==='Flagged'&&sitesOf(r).length)
function startNotice(id){noticeFor=id;ticket=null;form={};delete drawn.notices;go('notices')}
function gatesHTML(){
 if(!gateResult)return '<p>Checking</p>'
 const ok=gateResult.items.filter(i=>i.status==='pass').length,n=gateResult.items.length
 return `<div class="lock"><b>${ok} of ${n} checks passed</b></div><div class="meter" aria-hidden="true"><i style="width:${ok/n*100}%"></i></div><ul class="gates" style="margin-top:14px">${gateResult.items.map(i=>`<li data-check="${e(i.id)}" data-status="${e(i.status)}">${ICON[i.status]}<div><b>${e(i.label)}</b><p>${e(i.reason)}</p>${(i.id==='fresh'||i.id==='live')&&i.status!=='pass'&&i.id==='fresh'?'<button data-lab type="button">Check it now</button>':''}</div></li>`).join('')}</ul>`
}
function ticketHTML(){
 return ticket?`<section class="ticket" id="ticket"><div>${ticket.qr}</div><div><h2>Draft ${e(ticket.ref)} is ready</h2><p>It is marked as a draft and has not been sent to anyone. The code shows that this KAVAL made it. Checking the code brings up the true address and officer, so an edited copy is easy to spot.</p><p class="code">${e(ticket.code)}</p><a class="button" href="${e(Api.docUrl(ticket.ref))}" download id="docx">Download Word file</a></div></section>`:''
}
function verifyHTML(){
 return `<section class="panel"><h2>Is this notice real?</h2><p>A web company can phone the office, read out these two lines and get a clear answer.</p>${Api.app?`<form class="ask" id="verifyForm"><input id="vRef" aria-label="Reference" placeholder="KVL-20261222-ABC123" value="${e(ticket?.ref||'')}" autocomplete="off"><input id="vCode" aria-label="Code" placeholder="ABCD-EFGH-JKLM" autocomplete="off"><button>Check</button></form><p id="vOut" role="status" style="margin-top:12px;font-size:17px"></p>`:'<p>Checking a code needs the KAVAL app, because the secret key stays on that computer.</p>'}</section>`
}
function drawNotices(){
 const options=ready(),box=$('view-notices')
 if(!options.some(r=>r.id===noticeFor)){noticeFor=options[0]?.id||'';form={}}
 const r=noticeFor?caseOf(noticeFor):null
 if(r&&!form.url){const s=sitesOf(r),bad=(r.watchlist?.checks||[]).find(c=>c.status==='lookalike')?.host||s[0],full=r.findings.find(f=>f.kind==='url'&&f.value.includes(bad))?.value;form.url=full&&/^https?:/.test(full)?full:'https://'+bad+'/'}
 const select=(id,label,all)=>`<label>${label}<select id="n-${id}"><option value="">Choose</option>${all.map(x=>`<option ${form[id]===x?'selected':''}>${e(x)}</option>`).join('')}</select></label>`,input=(id,label,hint)=>`<label>${label}<input id="n-${id}" value="${e(form[id]||'')}" placeholder="${e(hint)}" autocomplete="off"></label>`
 box.innerHTML=`<div class="page">${ticketHTML()}${r?`<div class="gate"><section class="panel"><h2>Prepare a takedown draft</h2><p>Asking for the wrong site to be blocked can harm honest people. So every check must pass first.</p><div class="fields" id="noticeForm">
 <label>Complaint<select id="n-case">${options.map(x=>`<option value="${e(x.id)}" ${x===r?'selected':''}>${e(x.id)}, ${e(x.district)}</option>`).join('')}</select></label>
 ${input('url','Exact web address','https://site.example/page')}${select('ground','Reason',Kaval.GROUNDS)}${input('reviewer','Officer who reviewed it','Name')}${input('approver','Officer who approves it','A different name')}${select('rank','Rank of the approving officer',Kaval.RANKS)}${input('reference','Approval file number','File number')}
 <div class="actions" style="justify-content:flex-start"><button id="example" type="button">Fill in example details</button>${Api.app?'<button class="primary" id="makeDraft" type="button" disabled>Make the draft</button>':'<span class="soft">Making the Word file needs the KAVAL app.</span>'}</div></div></section>
 <section class="panel" id="gates" aria-live="polite">${gatesHTML()}</section></div>`:`<section class="panel"><h2>Nothing is ready for a notice yet</h2><p>First flag a complaint that names a website. Then it will appear here.</p><button class="primary" id="findOne">Show complaints with a look-alike site</button></section>`}${verifyHTML()}</div>`
 if(r)recheck()
}
async function recheck(){
 const r=caseOf(noticeFor),turn=++gateTurn;if(!r)return
 try{const g=await Api.checkNotice(state,{url:'',ground:'',reviewer:'',approver:'',rank:'',reference:'',...form},r);if(turn!==gateTurn||!$('gates'))return;gateResult=g;$('gates').innerHTML=gatesHTML();if($('makeDraft'))$('makeDraft').disabled=!g.ready}catch(err){fail(err)}
}
{let wait
const box=$('view-notices')
box.oninput=box.onchange=ev=>{
 const id=ev.target.id?.replace('n-','')
 if(ev.target.id==='n-case'){if(ev.type==='change')startNotice(ev.target.value),drawNotices();return}
 if(FIELDS.includes(id)){form[id]=ev.target.value;clearTimeout(wait);wait=setTimeout(recheck,180)}
}
box.onclick=async ev=>{
 const b=ev.target.closest('button');if(!b)return
 if(b.dataset.lab!==undefined){const url=form.url;go('lab');checkSite(url)}
 else if(b.id==='example'){Object.assign(form,{ground:Kaval.GROUNDS[/bank/i.test(form.url)?0:/job/i.test(form.url)?2:/saree|shop|store/i.test(form.url)?3:1],reviewer:'Officer A (example)',approver:'Officer B (example)',rank:Kaval.SENIOR[0],reference:'EXAMPLE/2026/01'});if(/^https?:\/\/[^\/]+\/?$/.test(form.url))form.url=form.url.replace(/\/?$/,'/login');drawNotices()}
 else if(b.id==='findOne'){$('search').value='';$('filter').value='site';go('complaints');refilter()}
 else if(b.id==='makeDraft'){b.disabled=true;try{ticket=await Api.draft(state,form,caseOf(noticeFor));$('msg').textContent='';drawNotices();$('ticket').scrollIntoView({block:'nearest'})}catch(err){fail(err);recheck()}}
}
box.onsubmit=async ev=>{
 ev.preventDefault()
 try{const v=await Api.verify($('vRef').value,$('vCode').value);$('vOut').innerHTML=v.genuine?`<b class="teal">✓ Real draft.</b> Made on ${ist(v.at)} for <span class="id">${e(v.url)}</span>, approved by ${e(v.approver)}, ${e(v.rank)}. If the paper says anything else, do not act on it.`:'<b class="red">✕ Not real, or it was changed.</b> Do not act on it.'}catch(err){fail(err)}
}}
