// Notices: every check must pass, a senior officer must approve, and nothing is ever sent.
let noticeFor='',form={},gateResult=null,ticket=null,gateTurn=0
const FIELDS=['url','ground','reviewer','approver','rank','reference']
const ready=()=>state.data.filter(r=>decisionOf(r)?.state==='Flagged'&&sitesOf(r).length)
function startNotice(id){noticeFor=id;openRef.notice='';form={};delete drawn.notices;go('notices')}
const noticeFix=i=>i.id==='fresh'&&can('lab')?'<button data-lab type="button">Check it now</button>':i.id==='sources'?'<button data-settle type="button">Settle it</button>':i.id==='kind'&&(can('decide')||!Api.app)?'<button data-kind type="button">Confirm the kind</button>':''
const gatesHTML=()=>gateResult?itemsHTML(gateResult,noticeFix):'<p>Checking</p>'
function verifyHTML(){
 return `<section class="panel"><h2>Is this paper real?</h2><p>A web company or another unit can phone the office, read out these two lines and get a clear answer.</p>${Api.app?`<form class="ask" id="verifyForm"><input id="vRef" aria-label="Reference" placeholder="KVL-20261222-ABC123" value="${e(openRef.notice&&paperData.notice?.code?openRef.notice:'')}" autocomplete="off"><input id="vCode" aria-label="Code" placeholder="ABCD-EFGH-JKLM" autocomplete="off"><button>Check</button></form><p id="vOut" role="status" style="margin-top:12px;font-size:17px"></p>`:'<p>Checking a code needs the KAVAL app, because the secret key stays on that computer.</p>'}</section>`
}
async function drawNotices(){
 const s=state,options=ready(),box=$('view-notices');let all=[]
 if(!box.firstChild)box.innerHTML='<div class="page"><p>Reading the notices</p></div>'
 if(Api.app)try{await readApprovers();all=await listed('notice');await refreshOpen('notice',all)}catch(err){fail(err)}
 if(s!==state)return
 if(!options.some(r=>r.id===noticeFor)){noticeFor=options[0]?.id||'';form={}}
 const r=noticeFor?caseOf(noticeFor):null
 if(r&&!form.url){const s=sitesOf(r),bad=(r.watchlist?.checks||[]).find(c=>c.status==='lookalike')?.host||s[0],full=r.findings.find(f=>f.kind==='url'&&f.value.includes(bad))?.value;form.url=full&&/^https?:/.test(full)?full:'https://'+bad+'/'}
 const select=(id,label,all)=>`<label>${label}<select id="n-${id}"><option value="">Choose</option>${all.map(x=>`<option ${form[id]===x?'selected':''}>${e(x)}</option>`).join('')}</select></label>`,input=(id,label,hint)=>`<label>${label}<input id="n-${id}" value="${e(form[id]||'')}" placeholder="${e(hint)}" autocomplete="off"></label>`
 const people=Api.app?approverSelect('n-approver',form.approver):input('reviewer','Officer who reviewed it','Name')+input('approver','Officer who approves it','A different name')+select('rank','Rank of the approving officer',Kaval.RANKS)
 box.innerHTML=`<div class="page">${openRef.notice?paperHTML(paperData.notice):''}${!can('notice')?'':r?`<div class="gate"><section class="panel"><h2>Prepare a takedown draft</h2><p>Asking for the wrong site to be blocked can harm honest people. So every check must pass first.</p><div class="fields" id="noticeForm">
 <label>Complaint<select id="n-case">${options.map(x=>`<option value="${e(x.id)}" ${x===r?'selected':''}>${e(x.id)}, ${e(x.district)}</option>`).join('')}</select></label>
 ${input('url','Exact web address','https://site.example/page')}${select('ground','Reason',Kaval.GROUNDS)}${people}${input('reference','Approval file number','File number')}
 <div class="actions" style="justify-content:flex-start"><button id="example" type="button">Fill in example details</button>${Api.app?'<button class="primary" id="makeDraft" type="button" disabled>Send for approval</button>':'<span class="soft">Making the files needs the KAVAL app, because two people must sign in.</span>'}</div></div></section>
 <section class="panel" id="gates" aria-live="polite">${gatesHTML()}</section></div>`:`<section class="panel"><h2>Nothing is ready for a notice yet</h2><p>First flag a complaint that names a website. Then it will appear here.</p><button class="primary" id="findOne">Show complaints with a look-alike site</button></section>`}${paperTable(all,'notice')}${verifyHTML()}</div>`
 if(r&&can('notice'))recheck()
}
async function recheck(){
 const r=caseOf(noticeFor),turn=++gateTurn;if(!r)return
 try{const g=await Api.checkNotice(state,{url:'',ground:'',reviewer:'',approver:'',rank:'',reference:'',...form},r);if(turn!==gateTurn||!$('gates'))return;gateResult=g;$('gates').innerHTML=gatesHTML();if($('makeDraft'))$('makeDraft').disabled=!g.ready}catch(err){fail(err)}
}
{let wait
const box=$('view-notices')
box.oninput=box.onchange=ev=>{
 const id=ev.target.id?.replace('n-','')
 if(ev.target.id==='n-case'){if(ev.type==='change'){noticeFor=ev.target.value;form={};drawNotices()}return}
 if(FIELDS.includes(id)){form[id]=ev.target.value;clearTimeout(wait);wait=setTimeout(recheck,180)}
}
box.onclick=async ev=>{
 if(await paperClick(ev,'notice',drawNotices))return
 const b=ev.target.closest('button');if(!b)return
 if(b.dataset.kind!==undefined){openSite((form.url||'').replace(/^https?:\/\/(www\.)?/i,'').split(/[\/?#]/)[0].toLowerCase()).then(()=>setTimeout(()=>$('jKind')?.scrollIntoView({behavior:calm()?'auto':'smooth',block:'start'}),900))}
 else if(b.dataset.lab!==undefined){const url=form.url;go('lab');checkSite(url)}
 else if(b.dataset.settle!==undefined){const host=(form.url||'').replace(/^https?:\/\/(www\.)?/i,'').split('/')[0].toLowerCase();clashShow='open';clashAt=(await others()).disagreements.find(d=>d.subject.value===host&&d.level==='stop'&&d.state!=='settled')?.id||'';delete drawn.conflicts;go('conflicts')}
 else if(b.id==='example'){Object.assign(form,{ground:Kaval.GROUNDS[/bank/i.test(form.url)?0:/job/i.test(form.url)?2:/saree|shop|store/i.test(form.url)?3:1],reference:'EXAMPLE/2026/01'},Api.app?{approver:(approvers||[]).find(a=>Kaval.SENIOR.includes(a.rank))?.id||''}:{reviewer:'Officer A (example)',approver:'Officer B (example)',rank:Kaval.SENIOR[0]});if(/^https?:\/\/[^\/]+\/?$/.test(form.url))form.url=form.url.replace(/\/?$/,'/login');drawNotices()}
 else if(b.id==='findOne'){$('search').value='';$('filter').value='site';go('complaints');refilter()}
 else if(b.id==='makeDraft'){b.disabled=true;$('msg').textContent='';try{const p=await Api.draft(state,form,caseOf(noticeFor));openRef.notice=p.ref;form={};note('Sent to '+p.approver+' for approval.');delete drawn.history;delete drawn.sources;await drawNotices();counts();box.querySelector('.desk')?.scrollIntoView({block:'nearest'})}catch(err){fail(err);recheck()}}
}
box.onsubmit=async ev=>{
 ev.preventDefault()
 if(ev.target.id==='handForm'){$('msg').textContent='';try{const p=await Api.delivered(paperData.notice,$('handTo').value);paperData.notice=await Api.paper(p.ref);note('Written down. The three-hour clock is running.');delete drawn.history;await drawNotices()}catch(err){fail(err)}return}
 if(ev.target.id!=='verifyForm')return
 try{const v=await Api.verify($('vRef').value,$('vCode').value);$('vOut').innerHTML=v.genuine?`<b class="teal">✓ Real ${v.kind==='package'?'package':'draft'}.</b> Approved on ${ist(v.at)} by ${e(v.approver)}, ${e(v.rank)}. It is about <span class="id">${e(v.url)}</span>. If the paper says anything else, do not act on it.`:'<b class="red">✕ Not real, or it was changed.</b> Do not act on it.'}catch(err){fail(err)}
}}
