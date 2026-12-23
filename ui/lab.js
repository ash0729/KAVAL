// Check a website: read the address while it is typed, open the site twice, and say plainly what was found.
// Fixed rules give the verdict. The local AI may only read a name off the picture or copy words into a form.
let labSites=null,labCapture=null,labUrl='',labBusy='',labRun=null,labForm=null,labJob=null,labAsk='',labTurn=0,labPast=null,aiNow=null,aiAsked=false
const SHAPE={
 stop:'<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M36 3h48l33 33v48l-33 33H36L3 84V36z" fill="#fff"/><path d="M38 9h44l29 29v44l-29 29H38L9 82V38z" fill="#b9241a"/><text x="60" y="59" text-anchor="middle" class="en">STOP</text><text x="60" y="86" text-anchor="middle" class="ta">நில்</text></svg>',
 careful:'<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M60 8l54 98H6z" fill="#b9241a" stroke="#b9241a" stroke-width="9" stroke-linejoin="round"/><path d="M60 31l35 64H25z" fill="#fff" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><path d="M60 48v24" stroke="#10201a" stroke-width="9" stroke-linecap="round"/><circle cx="60" cy="85" r="5.500" fill="#10201a"/></svg>',
 real:'<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="56" fill="#fff"/><path class="tick" pathLength="1" d="M34 62l18 18 36-40" fill="none" stroke="#00704d" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 clear:'<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="51" fill="none" stroke="#10201a" stroke-width="9"/><path d="M36 60h48" stroke="#10201a" stroke-width="10" stroke-linecap="round"/></svg>',
 unknown:'<svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="51" fill="none" stroke="#fff" stroke-width="9"/><path d="M45 48a15 15 0 1 1 21 14c-4 2-6 5-6 9M60 86v.500" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/></svg>'}
SHAPE.gone=SHAPE.unknown
const TA_SAYS={stop:'இந்தத் தளத்தை நம்பாதீர்கள்',careful:'கவனமாக இருங்கள்',real:'இது உண்மையான தளம்',clear:'வலுவான எச்சரிக்கை எதுவும் இல்லை',unknown:'சரிபார்க்க முடியவில்லை',gone:'தளம் பதில் தரவில்லை'}
const HOWBAD={3:['heavy','Serious'],2:['mid','Warning'],1:['light','Hint']}
const MARKED={pay:'Payment ID',app:'App file',secret:'Asks for a secret',password:'Password box'}
const judgedOf=c=>c.judged||Kaval.judgeSite(c)
// ---- The address, read aloud ----
function addressHTML(a){
 if(!a.ok)return `<p class="readsays">${e(a.why)}</p>`
 return `<p class="address" aria-label="${e(a.shown)}">${a.parts.map(p=>`<span class="p-${p.role}">${e(p.text.length>70?p.text.slice(0,69)+'…':p.text)}</span>`).join('')}</p>
 <p class="readsays">${a.owner?`<b class="yes">${e(a.owner.why)}</b>`:a.number?'This is a bare number. It says nothing about who owns the site.':`The owner's name is <b>${e(a.registeredShown)}</b>.${a.parts.some(p=>p.role==='sub'&&p.text!=='www.')?' Anything before it can be made up by anyone.':''}`}</p>
 ${a.signs.length?`<ul class="quick">${a.signs.map(s=>`<li><b>${e(s.label)}.</b> ${e(s.reason)}</li>`).join('')}</ul>`:''}`
}
const typed=u=>/[a-z0-9]\.[a-z0-9]|\/\/|:/i.test(u)
function readNow(){const u=labUrl.trim(),box=$('labRead');if(!box)return;box.innerHTML=u&&typed(u)?addressHTML(Kaval.inspectAddress(u)):'<p class="readsays">Paste any address, even a strange one. KAVAL reads it before anything is opened.</p>'}
// ---- The two pictures ----
function boxesHTML(v){
 if(!v?.marks?.length||!v.view)return ''
 const [w,h]=v.view;return `<div class="boxes">${v.marks.slice(0,9).map((m,i)=>`<i class="box ${m.kind}" style="left:${(m.x/w*100).toFixed(2)}%;top:${(m.y/h*100).toFixed(2)}%;width:${(m.w/w*100).toFixed(2)}%;height:${(m.h/h*100).toFixed(2)}%;--i:${i}"><span>${MARKED[m.kind]||'Look here'}</span></i>`).join('')}</div>`
}
function eyesHTML(c,job){
 const at=id=>job?.steps.find(s=>s.id===id),host=c?.host||job?.host||''
 const f=(who,v,frame,title,text)=>{const s=at(who),busy=job&&!c&&s?.state!=='ok'&&s?.state!=='warn';return `<figure class="${busy?'scanning':''}"><figcaption><b>${title}</b><span class="soft">${text}</span></figcaption><div class="${frame}"><div class="urlbar" aria-hidden="true">${frame==='screen'?'<i></i><i></i><i></i>':''}<span>${e(v?.ok?v.finalUrl.replace(/^https?:\/\/(www\.)?/,'').replace(/\/$/,'').slice(0,60):host)}</span></div><div class="glass" tabindex="${v?.ok?0:-1}">${v?.ok?`<div class="full"><img alt="Picture of the page shown to the ${who}: ${e(v.title)}" src="${e(Api.shot(v))}">${boxesHTML(v)}</div>`:`<div class="blank"><p>${busy?`Opening the page`:e(v?.error||s?.text||'This visit did not finish.')}</p></div>`}</div></div></figure>`}
 return `<div class="eyes">${f('scanner',c?.views.scanner,'screen','What a checking computer sees','A desktop that says it is a scanner')}${f('phone',c?.views.phone,'phone','What a person sees','The same address on an Android phone')}</div>`
}
// ---- While it runs ----
const TICK={wait:'<i class="lamp"></i>',now:'<i class="lamp now"></i>',ok:ICON.pass,warn:'<svg viewBox="0 0 24 24" aria-label="Look at this"><path d="M12 2.500l10.500 19H1.500z" fill="#ffc812" stroke="#10201a" stroke-width="1.600" stroke-linejoin="round"/><path d="M12 9v5.500M12 17.700v.300" stroke="#10201a" stroke-width="2.200" stroke-linecap="round"/></svg>',skip:'<i class="lamp skip"></i>'}
const stepsHTML=j=>`<ol class="live">${j.steps.map(s=>`<li class="${s.state}">${TICK[s.state]}<div><b>${e(s.label)}</b><span>${e(s.text||(s.state==='wait'?'Waiting':s.state==='now'?'Working on it':''))}</span></div></li>`).join('')}</ol>`
function busyHTML(j){return `<section class="running" aria-live="polite"><div class="runhead"><h2>Checking <span class="id">${e(j.host)}</span></h2><p>${j.real?'KAVAL is opening the real site twice. This takes 5 to 20 seconds.':'This practice site lives inside KAVAL. It takes about 5 seconds.'}</p>${stepsHTML(j)}</div>${eyesHTML(null,j)}</section>`}
function yesHTML(u){
 const a=Kaval.inspectAddress(u);return `<section class="consent" id="labYes"><h2>Open ${e(a.shown)}?</h2><div class="two"><div><h3>What happens</h3><ul class="why"><li>KAVAL opens the page twice in a closed test browser.</li><li>It takes a picture and reads the words.</li><li>It asks the public registers who registered the name, where it is hosted and where its mail goes.</li></ul></div><div><h3>What to know first</h3><ul class="why"><li>The site and the registers will see this computer's internet address.</li><li>KAVAL never types, signs in, pays or downloads.</li><li>If the site must not notice you, use a separate internet line.</li></ul></div></div><div class="acts"><button class="primary" id="labGo">Yes, open it twice</button><button id="labOnly">No, only read the address</button></div></section>`
}
// ---- The answer ----
function verdictHTML(j,sub){return `<section class="verdict v-${e(j.verdict)}" id="verdict" data-verdict="${e(j.verdict)}"><div class="swing"><div class="signface">${SHAPE[j.verdict]||SHAPE.unknown}<div><h2>${e(j.title)}</h2><p lang="ta">${j.title==='Not enough to tell'?'இப்போதே உறுதியாகச் சொல்ல முடியாது':TA_SAYS[j.verdict]||''}</p><p>${e(j.text)}</p>${sub?`<p class="sub">${sub}</p>`:''}</div></div></div></section>`}
// The AI sometimes answers with half a sentence. That is not a name.
const nameRead=pic=>{const n=pic?.status==='ok'?pic.name.trim():'';return n.split(/\s+/).length>6?'':n}
// What was looked at and was in order. Anything that could not be checked is never listed here.
function normalOf(c,j){
 const p=c.views?.phone,r=c.result,has=(...ids)=>j.signs.some(s=>ids.includes(s.id)),inPart=g=>j.signs.some(s=>Kaval.SIGN_LIST.find(x=>x.id===s.id)?.group===g),asks=(p?.asks||[]).map(x=>x.kind),out=[],add=(t,why)=>out.push([t,why])
 if(j.owner)add('The address is on the list of real sites',j.owner.why);else if(!inPart('address'))add('The address copies no name that KAVAL knows','Its letters were compared with banks, shops and offices.')
 if(c.age?.days>=183){const y=Math.floor(c.age.days/365);add(y?`The name is ${plural(y,'year')} old`:'The name is more than six months old','Scam names are often only days or weeks old.')}
 if(c.certificate?.ok)add('The secure connection is in order','Scam sites can have one too.')
 if(r?.status==='same')add('A computer and a phone got the same page','It did not hide one page from checkers.')
 if(p?.ok&&['same','differs','hiding'].includes(r?.status)){if(!asks.includes('secret')&&!asks.includes('password'))add('It asks for no PIN, OTP or password','On the page that was opened. Other pages were not visited.');if(!r.flags.length)add('No secret message to AI was found','KAVAL also reads text that people cannot see.')}
 const read=nameRead(c.picture),b=read&&Kaval.brandNamed(read),at=p?.finalUrl?Kaval.inspectAddress(p.finalUrl).host:c.host;if(b&&b.hosts.some(h=>Kaval.sameOwner(h,at)||Kaval.sameOwner(h,c.host))&&!has('brand'))add(`The picture says ${read}, and so does the address`,'The local AI read the picture. The rules compared the two.')
 return out
}
function normalHTML(c,j){
 const n=normalOf(c,j);if(!n.length)return ''
 const items=`<ul class="reasons fine">${n.map(([t,why],i)=>`<li data-in style="--i:${i}">${ICON.pass}<div><b>${e(t)}</b><p>${e(why)}</p></div></li>`).join('')}</ul>`
 return ['stop','careful'].includes(j.verdict)?`<details class="gapup"><summary>${plural(n.length,'other check')} found nothing odd</summary>${items}</details>`:`<h3>What was in order</h3>${items}`
}
function whyHTML(j,c){
 const by={};for(const s of j.signs)(by[Kaval.SIGN_LIST.find(x=>x.id===s.id)?.group||'page']||=[]).push(s)
 return j.signs.length?Object.entries(Kaval.SIGN_GROUPS).filter(([g])=>by[g]).map(([g,name])=>`<h3>${e(name)}</h3><ul class="reasons">${by[g].map((s,i)=>`<li data-in style="--i:${i}"><span class="weight ${HOWBAD[s.weight]?.[0]||'light'}">${HOWBAD[s.weight]?.[1]||'Hint'}</span><div><b>${e(s.label)}</b><p>${e(s.reason)}</p></div></li>`).join('')}</ul>`).join('')+(c?normalHTML(c,j):''):(c?normalHTML(c,j):'')+`<p class="${c?'gapup':''}">${j.verdict==='real'?'KAVAL knows who owns this address. Always read the address itself, because a copy can look the same.':j.wider?'The address and the page show no strong sign by themselves. The wider checks below did raise warnings.':'The rules found nothing odd. New tricks appear every day, so this is not proof that the site is safe.'}</p>`
}
function factsHTML(c,j){
 const rows=[],n=c.network,cert=c.certificate,mb=b=>b>1e6?(b/1e6).toFixed(1)+' MB':Math.round(b/1e3)+' KB',when=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',dateStyle:'long'})
 if(c.age?.on)rows.push(['Name registered',`${when(c.age.on)}${c.age.who?`<br><span class="soft">${/invented/.test(c.age.who)?'Invented for practice':'through '+e(c.age.who)}</span>`:''}`])
 if(cert)rows.push(['Secure connection',cert.ok?`Yes${cert.issuer?`, signed by ${e(cert.issuer)}`:''}`:e(cert.why||'No')])
 const p=c.views.phone;if(p.ok&&p.finalUrl)rows.push(['Ended at',`<span class="id">${e(p.finalUrl.slice(0,120))}</span>`])
 if(p.payments?.length)rows.push(['Payment ID on the page',`<span class="id">${e(p.payments.join(', '))}</span>`]);if(p.phones?.length)rows.push(['Phone on the page',`<span class="id">${e([...new Set(p.phones.map(tidy))].slice(0,4).join(', '))}</span>`])
 if(n)rows.push(['Computers it talked to',`${n.count} (${mb(n.bytes)})<details><summary>See them</summary><ul class="hosts">${n.hosts.slice(0,20).map(h=>`<li class="id">${e(h.name||h.host||'')}</li>`).join('')}</ul></details>`])
 const quiet=[...new Map(Object.values(c.views).flatMap(v=>v.hidden||[]).map(h=>[h.text,h])).values()];if(quiet.length)rows.push(['Text people cannot see',`${plural(quiet.length,'piece')}<details><summary>Read it yourself</summary><ul class="hosts">${quiet.slice(0,20).map(h=>`<li>“${e(h.text.slice(0,300))}” <span class="soft">${e(h.how)}</span></li>`).join('')}</ul></details>`])
 const here=state.data.filter(r=>sitesOf(r).includes(c.host));if(here.length)rows.push(['In these complaints',here.slice(0,6).map(r=>`<button class="plain" data-case="${e(r.id)}">${e(r.id)}</button>`).join(' ')+(here.length>6?` and ${here.length-6} more`:'')])
 return `<dl class="facts">${rows.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>${j.unknown.length?`<h3 class="gapup">What KAVAL could not find out</h3><ul class="why">${j.unknown.map(u=>`<li>${e(u)}</li>`).join('')}</ul>`:''}`
}
function formHTML(){
 const pays=labCapture?.views.phone.payments
 if(!labForm)return `<button id="readPage">${Api.app?'Fill the form with local AI':'Show the recorded AI answer'}</button>`
 if(labForm.busy)return '<p>Reading the page. This takes about ten seconds on a normal laptop.</p>'
 if(labForm.status!=='ok')return `<p>${e(labForm.reason)}</p>`
 const S={found:['good','On the page'],rejected:['bad','Thrown away'],empty:['','Nothing given']}
 return `<div class="scroll"><table class="form"><tr><th>Question</th><th>AI's answer</th><th>Checked</th></tr>${Object.entries(labForm.fields).map(([k,f])=>k==='payment_id'&&f.status!=='found'&&pays?.length?`<tr><td>${e(f.label)}</td><td>${e(f.value)||'<span class="soft">Empty</span>'}</td><td><em class="bad">AI missed it</em><br><span class="soft">The fixed rules found ${e(pays.join(', '))}</span></td></tr>`:`<tr><td>${e(f.label)}</td><td>${f.status==='rejected'?'<s>'+e(f.value)+'</s>':e(f.value)||'<span class="soft">Empty</span>'}</td><td><em class="${S[f.status][0]}">${S[f.status][1]}</em></td></tr>`).join('')}</table></div>`
}
const PAIRED={hiding:'It shows one page to a checking computer and another to a person.',same:'Both visits saw the same page. A fake site can show everyone the same fake page, so this alone proves nothing.',differs:'The two pages are not the same, but the difference may be innocent.',unknown:'The two pages could not be compared, so the answer is unknown.',gone:'There was no page to compare.'}
function resultHTML(c){
 if(c.only){const j=c.judged;return verdictHTML(j,'Only the address was read. The site was not opened.')+`<div id="siteTop"></div>`+`<section class="panel"><h2>Why KAVAL says this</h2>${whyHTML(j)}</section>${Api.app?'':'<p class="soft">This page cannot open real sites. Start the KAVAL app to do that.</p>'}<div id="siteMore" class="more"></div>`}
 const p=pfNow?.id===c.id?pfNow:null,r=c.result,flag=r.flags[0],pic=c.picture;let j=judgedOf(c)
 // The wider checks can be more worried than the signs alone. The big sign then says so.
 if(p&&p.verdict.id!==j.verdict)j={...j,verdict:p.verdict.id,title:p.verdict.title,text:`${plural(p.count,'of the wider checks','of the wider checks')} raised a warning. Read them below.`,wider:true}
 return `${verdictHTML(j,`${Api.app?'Checked':'Recorded'} ${ist(c.at)}. <span class="id">${e(c.host)}</span>`)}<div id="siteTop"></div><nav id="siteJump" aria-label="On this page"></nav>
 <div class="two why-row"><section class="panel" id="jWhy"><h2>Why KAVAL says this</h2>${whyHTML(j,c)}</section><section class="panel"><h2>Facts about the site</h2>${factsHTML(c,j)}</section></div>
 <section class="stagebox"><h2 class="${r.status==='hiding'?'sun':''}">${r.status==='hiding'?'This site is hiding something':e(r.title)}</h2><p>${PAIRED[r.status]} ${r.status==='hiding'||r.status==='differs'?e(r.reasons.join(' ')):''}</p>${eyesHTML(c)}</section>
 ${flag?`<section class="whisper" id="whisper"><h2>Hidden message found</h2><q>${e(flag.text)}</q><p>People cannot see this. It was ${e(flag.how)}. It tries to fool AI checkers. In KAVAL the AI never decides if a site is safe, so the trick has nothing to work on.</p></section>`:''}
 <div id="siteMore" class="more" aria-live="polite"><section class="panel adding"><p>Adding up all the checks</p></section></div>
 <div class="two"><section class="panel"><h2>What the AI may do</h2>${pic?.status==='ok'?nameRead(pic)?`<p>It looked at the picture and read the name <b>${e(nameRead(pic))}</b>. The rules then compared that name with the address.</p>`:'<p>It looked at the picture and found no clear name.</p>':'<p>It copies words into this form. Any answer that is not on the page is thrown away.</p>'}<div id="aiForm">${formHTML()}</div></section>
 <section class="panel"><h2>Fingerprints of the pictures</h2><p>If one dot of a picture changes, its fingerprint changes completely.</p>${Object.entries(c.views).filter(x=>x[1].ok).map(([w,v])=>`<h3>${w==='phone'?'Phone':'Computer'}</h3><p class="print">${v.sha256}</p>`).join('')||'<p class="soft">No picture was taken.</p>'}</section></div>`
}
// ---- The page ----
const AI_SAYS={ready:['on','Local AI is on'],waking:['now','Local AI is waking up'],off:['','Local AI is off'],missing:['','Local AI is not installed'],'no-model':['','The AI model is missing']}
function lampHTML(){
 if(!Api.app)return '<i class="lamp skip"></i><span>Site checks here are recordings</span>'
 const [k,t]=AI_SAYS[aiNow?.state]||['','Looking for the local AI'];return `<i class="lamp ${k}"></i><span>${t}</span>${aiNow?.state==='off'?'<button class="plain" id="aiOn">Turn on</button>':''}`
}
async function watchAI(start){
 if(!Api.app)return
 try{aiNow=await(start?Api.aiStart():Api.ai());if(aiNow.state==='off'&&!aiAsked&&can('lab')){aiAsked=true;aiNow=await Api.aiStart()}}catch{return}
 if($('aiLight'))$('aiLight').innerHTML=lampHTML()
 if(aiNow.state==='waking'&&view==='lab')setTimeout(()=>watchAI(),1500)
}
function pastHTML(){return labPast?.length?`<section class="past"><h2>Checked before</h2><ul>${labPast.slice(0,8).map(c=>{const j=judgedOf(c);return `<li><button data-past="${e(c.id)}"><i class="dot v-${j.verdict}"></i><b class="id">${e(c.host)}</b><span>${e(j.title)}</span><time>${ist(c.at)}</time></button></li>`}).join('')}</ul></section>`:''}
function labHTML(){return labJob&&!labCapture?busyHTML(labJob):labAsk?yesHTML(labAsk):labCapture?resultHTML(labCapture):pastHTML()}
function drawLab(){
 const stop=!can('lab')
 $('view-lab').innerHTML=`<div class="page"><section class="askbig"><h2>Can you trust this website?</h2><form class="ask" id="labAsk"><input id="labUrl" aria-label="Web address" placeholder="Paste a web address" value="${e(labUrl)}" autocomplete="off" autocapitalize="none" spellcheck="false"><button class="go" ${stop?'disabled title="Your role cannot do this"':''}>Check it</button></form><div id="labRead" aria-live="polite"></div>
 <div class="asknext"><div class="sites" id="labSites"></div><p id="aiLight" role="status">${lampHTML()}</p></div></section>
 <div id="labResult">${labHTML()}</div></div>`
 if(labCapture)pfNow&&pfNow.id===labCapture.id&&pfNow.host===labCapture.host?showMore():loadMore(labCapture.host)
 readNow();watchAI()
 const chips=()=>{if($('labSites'))$('labSites').innerHTML='<span>Practice sites:</span>'+(labSites||[]).map(s=>`<button data-site="${e(s.host)}" title="${e(s.note)}" ${stop?'disabled':''}>${e(s.host.replace('.example',''))}</button>`).join('')}
 if(labSites)chips();else Api.sites().then(s=>{labSites=s;chips()}).catch(fail)
 if(!labPast)readPast()
}
const readPast=()=>Api.captures().then(c=>{labPast=c.filter(x=>x.views);if(!labCapture&&!labJob&&!labAsk&&$('labResult'))$('labResult').innerHTML=labHTML()}).catch(()=>{})
// still: only a detail was added, so the big sign does not swing in again.
const showResult=still=>{const box=$('labResult');if(box){box.classList.toggle('still',still===true);box.innerHTML=labHTML();if(labCapture)pfNow&&pfNow.id===labCapture.id&&pfNow.host===labCapture.host?showMore(still===true):loadMore(labCapture.host,still===true)}}
// Only the parts that changed are drawn again, so the scanning light keeps moving.
function showStep(){
 const box=$('labResult');if(!box)return
 const live=box.querySelector('.live');if(!live||!labJob||labCapture)return showResult()
 live.outerHTML=stepsHTML(labJob);for(const [i,w] of ['scanner','phone'].entries()){const s=labJob.steps.find(s=>s.id===w),f=box.querySelectorAll('.eyes figure')[i];if(s.state==='ok'||s.state==='warn'){f.classList.remove('scanning');f.querySelector('.blank p').textContent=s.state==='ok'?'Picture taken':s.text}}
}
const isPractice=u=>{const a=Kaval.inspectAddress(u);return !a.ok||a.practice||/\.example$/.test(a.host||'')}
// A new address always wins. The older check still finishes and is kept under earlier checks, but it may not change this page any more.
function checkSite(url,yes=false){return labBusy===url?labRun:labRun=lookAt(url,yes)}
async function lookAt(url,yes){
 const turn=++labTurn;labBusy='';labUrl=url;labCapture=labForm=labJob=null;labAsk='';$('msg').textContent=''
 const a=Kaval.inspectAddress(url);if(!a.ok){fail(Error(a.why));drawLab();return}
 if(!isPractice(url)&&!yes){if(Api.app&&can('lab')){labAsk=url;drawLab();$('labGo').focus();return}return onlyAddress(url)}
 labBusy=url
 labJob={host:a.shown||url,real:!a.practice,steps:[{id:'address',label:'Reading the address',state:'now',text:''},{id:'scanner',label:'Opening it as a scanner',state:'wait',text:''},{id:'phone',label:'Opening it as a phone',state:'wait',text:''},{id:'compare',label:'Comparing the two pages',state:'wait',text:''}]};drawLab()
 try{
  await Api.check(url,yes,j=>{
   if(turn!==labTurn)return
   labJob=j;if(j.capture&&!labCapture){labCapture=j.capture;labBusy='';labPast=null;showResult();$('verdict')?.scrollIntoView({block:'nearest'})}
   else if(j.capture&&j.done&&(j.capture.picture||j.capture.judged?.verdict!==labCapture.judged?.verdict)){const same=j.capture.judged?.verdict===labCapture.judged?.verdict;labCapture=j.capture;pfNow=null;showResult(same)}
   else if(!labCapture)showStep()
  })
 }catch(err){if(turn===labTurn){labJob=null;fail(err)}}
 for(const v of ['notices','rules','history','sites'])delete drawn[v]
 siteCount()
 if(turn!==labTurn)return readPast()
 labBusy='';if(!labCapture){labJob=null;showResult()}
}
function onlyAddress(url){++labTurn;labBusy='';labAsk='';labCapture={only:true,url,host:Kaval.inspectAddress(url).host,judged:Kaval.judgeSite({url})};drawLab()}
{const box=$('view-lab')
box.onsubmit=ev=>{ev.preventDefault();const u=$('labUrl').value.trim();checkSite(u||'https://neithal-lnvest.example/')}
box.oninput=ev=>{if(ev.target.id==='labUrl'){labUrl=ev.target.value;readNow()}}
box.onclick=async ev=>{
 const b=ev.target.closest('button');if(!b)return
 if(b.dataset.site)checkSite('https://'+b.dataset.site+'/')
 else if(b.dataset.case)openCase(b.dataset.case)
 else if(b.dataset.past){++labTurn;labBusy='';labCapture=labPast.find(c=>c.id===b.dataset.past);labUrl=labCapture.url;labForm=null;labAsk='';drawLab();$('verdict').scrollIntoView({block:'nearest'})}
 else if(b.id==='labGo')checkSite(labAsk,true)
 else if(b.id==='labOnly')onlyAddress(labAsk)
 else if(b.id==='aiOn')watchAI(true)
 else if(b.id==='readPage'){
  const c=labCapture;labForm={busy:true};$('aiForm').innerHTML=formHTML()
  const got=await Api.read(c).catch(err=>({status:'error',reason:err.message}))
  if(labCapture?.id===c.id){labForm=got;if($('aiForm'))$('aiForm').innerHTML=formHTML()}
 }
}}
