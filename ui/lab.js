// Site lab: the same address opened twice, once as a scanner and once as a phone, shown side by side.
let labSites=null,labCapture=null,labUrl='',labBusy=false,labForm=null
const LOOK={hiding:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.500 12S6 6 12 6s9.500 6 9.500 6-3.500 6-9.500 6-9.500-6-9.500-6zM4 20L20 4" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round"/><circle cx="12" cy="12" r="2.800" fill="currentColor"/></svg>',same:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h10v9H3zM15 8h6v11h-6zM6 17h4" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linejoin="round"/></svg>'}
LOOK.unknown=LOOK.gone='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.500" fill="none" stroke="currentColor" stroke-width="1.700"/><path d="M9.300 9.500a2.700 2.700 0 1 1 3.700 2.500c-.700.300-1 .800-1 1.600M12 16.600v.100" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round"/></svg>'
const EXTRA={same:'The two pages match. That does not make the site safe. A fake site can show everyone the same fake page.',unknown:'KAVAL could not compare the pages, so the answer is unknown. It does not guess.',gone:'There is nothing to compare. This does not clear the site.',hiding:'It shows one thing to a checking computer and another to a person on a phone.'}
function eyesHTML(c){
 const f=(who,v,frame,title,text)=>`<figure><figcaption><b>${title}</b><span class="soft">${text}</span></figcaption><div class="${frame} ${labBusy?'scanning':''}">${v?.ok?`<img alt="Picture of the page shown to the ${who}: ${e(v.title)}" src="${e(Api.shot(v))}">`:`<div class="blank">${labBusy?'Opening the page':'This visit did not finish.'}</div>`}</div></figure>`
 return `<div class="eyes">${f('scanner',c?.views.scanner,'screen','What a scanner sees','A desktop computer that says it is a scanner')}${f('phone',c?.views.phone,'phone','What a person sees','The same address on an Android phone')}</div>`
}
function formHTML(){
 const pays=labCapture?.views.phone.payments
 if(!labForm)return `<button id="readPage">${Api.app?'Fill the form with local AI':'Show the recorded AI answer'}</button>`
 if(labForm.busy)return '<p>Reading the page. This takes about ten seconds on a normal laptop.</p>'
 if(labForm.status!=='ok')return `<p>${e(labForm.reason)}</p>`
 const S={found:['good','On the page'],rejected:['bad','Thrown away'],empty:['','Nothing given']}
 return `<div class="scroll"><table class="form"><tr><th>Question</th><th>AI's answer</th><th>Checked</th></tr>${Object.entries(labForm.fields).map(([k,f])=>k==='payment_id'&&f.status!=='found'&&pays?.length?`<tr><td>${e(f.label)}</td><td>${e(f.value)||'<span class="soft">Empty</span>'}</td><td><em class="bad">AI missed it</em><br><span class="soft">The fixed rules found ${e(pays.join(', '))}</span></td></tr>`:`<tr><td>${e(f.label)}</td><td>${f.status==='rejected'?'<s>'+e(f.value)+'</s>':e(f.value)||'<span class="soft">Empty</span>'}</td><td><em class="${S[f.status][0]}">${S[f.status][1]}</em></td></tr>`).join('')}</table></div>`
}
function resultHTML(c){
 const r=c.result,flag=r.flags[0],p=c.views.phone,signs=p.signs||[]
 return `<section class="verdict ${e(r.status)}" id="verdict">${LOOK[r.status]}<h2>${e(r.title)}</h2><ul>${r.reasons.map(x=>`<li>${e(x)}</li>`).join('')}</ul></section><p>${EXTRA[r.status]} <span class="soft">${Api.app?'Checked':'Recorded'} ${ist(c.at)}.</span></p>
 ${eyesHTML(c)}
 ${flag?`<section class="whisper" id="whisper"><h2>Hidden message found</h2><q>${e(flag.text)}</q><p>People cannot see this. It was ${e(flag.how)}. It tries to fool AI checkers. In KAVAL the AI never decides if a site is safe, so the trick has nothing to work on.</p></section>`:''}
 <div class="two"><section class="panel"><h2>Warning signs on the phone page</h2>${signs.length?`<ul class="signs">${signs.map(s=>`<li><b class="${s.strength==='strong'?'red':'amber'}">${e(s.label)}</b><span class="soft">${e(s.reason.replace('The complaint says','The page says'))}</span></li>`).join('')}</ul>`:'<p>The fixed rules found none. That does not prove the page is safe.</p>'}${p.payments?.length?`<p>Payment ID shown: <span class="id">${e(p.payments.join(', '))}</span></p>`:''}</section>
 <section class="panel"><h2>What the AI may do</h2><p>It copies words into this form. Any answer that is not on the page is thrown away.</p><div id="aiForm">${formHTML()}</div></section></div>
 <details class="panel"><summary><b>Fingerprints of what was saved</b></summary><p class="soft">If one dot of a picture changes, its fingerprint changes completely.</p>${Object.entries(c.views).filter(x=>x[1].ok).map(([w,v])=>`<p><b>${w==='phone'?'Phone':'Scanner'} picture</b><br><span class="print">${v.sha256}</span></p>`).join('')}</details>`
}
function drawLab(){
 $('view-lab').innerHTML=`<div class="page"><section><h2 style="font-size:clamp(25px,2.6vw,37px);margin-bottom:14px">Does this site show police the same page as the victim?</h2><form class="ask" id="labAsk"><input id="labUrl" aria-label="Web address" placeholder="https://neithal-lnvest.example/" value="${e(labUrl)}" autocomplete="off" spellcheck="false"><button class="primary" ${labBusy||!can('lab')?'disabled title="Your role cannot do this"':''}>${labBusy?'Checking':Api.app?'Check it twice':'Show recording'}</button></form>
 <div class="sites" id="labSites"></div><p class="soft" style="margin-top:10px">${Api.app?'These are practice sites stored inside KAVAL. Visits to real sites are switched off.':'You are seeing recordings of practice sites. Start the KAVAL app to run the check yourself.'}</p></section>
 <div id="labResult" style="display:grid;gap:22px" aria-live="polite">${labBusy?eyesHTML(null):labCapture?resultHTML(labCapture):''}</div></div>`
 const chips=()=>{if($('labSites'))$('labSites').innerHTML=(labSites||[]).map(s=>`<button data-site="${e(s.host)}" title="${e(s.note)}" ${labBusy||!can('lab')?'disabled':''}>${e(s.host)}</button>`).join('')}
 if(labSites)chips();else Api.sites().then(s=>{labSites=s;chips()}).catch(fail)
}
async function checkSite(url){
 if(labBusy)return
 labUrl=url;labBusy=true;labCapture=labForm=null;$('msg').textContent='';drawLab()
 try{labCapture=await Api.visit(url)}catch(err){fail(err)}
 labBusy=false;delete drawn.notices;drawLab()
}
$('view-lab').onsubmit=ev=>{ev.preventDefault();const u=$('labUrl').value.trim()||'https://neithal-lnvest.example/';checkSite(u)}
$('view-lab').onclick=async ev=>{
 const b=ev.target.closest('button')
 if(b?.dataset.site)checkSite('https://'+b.dataset.site+'/')
 else if(b?.id==='readPage'){
  const c=labCapture;labForm={busy:true};$('aiForm').innerHTML=formHTML()
  const got=await Api.read(c).catch(err=>({status:'error',reason:err.message}))
  if(labCapture===c){labForm=got;if($('aiForm'))$('aiForm').innerHTML=formHTML()}
 }
}
