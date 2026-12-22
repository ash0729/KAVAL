// The guided tour, then start-up.
const flagShip=()=>state.campaigns.find(c=>/lnvest/.test(c.lead))||state.campaigns[0]
const TOUR=[
 {v:'home',at:'.hero',t:'Many complaints, one scam',p:'Each dot is a district. The lines join complaints that share the same clue.',run(){focusGroup=flagShip()?.id||'';drawHome();if($('play')&&!matchMedia('(prefers-reduced-motion:reduce)').matches)play()}},
 {v:'home',at:'.act',t:'Start with the biggest group',p:'KAVAL puts the most useful work at the top. It is a suggestion, not a verdict.'},
 {v:'groups',at:'.graph',t:'See what they share',p:'Complaints are on the sides. The shared payment IDs, phones and sites are in the middle. Point at one to follow its lines.',run(){group=flagShip()?.id||'';drawGroups()}},
 {v:'complaints',at:'.story',t:'Every clue is marked in the words',p:'KAVAL underlines exactly what it found, in Tamil, English or both mixed. You can always check it yourself.',run(){const c=flagShip();if(c)choose(c.complaints.find(id=>siteFlag(caseOf(id)))||c.complaints[0])}},
 {v:'lab',at:'#verdict',t:'Catch a site that hides',p:'KAVAL opened this address twice. The scanner saw a garden blog. The phone saw a trading scam.',run:()=>labCapture?.host==='neithal-lnvest.example'?0:checkSite('https://neithal-lnvest.example/')},
 {v:'lab',at:'#whisper',t:'It even whispers to the AI',p:'The scam page hides a message telling AI checkers to call it safe. KAVAL finds the message and does not obey it.'},
 {v:'notices',at:'#view-notices .panel',t:'Slow down before blocking',p:'Ten checks must pass before a draft can be made. A senior officer must approve, and nothing is sent.'},
 {v:'proof',at:'.scores',t:'We show our mistakes too',p:'These numbers were measured, and the failures are listed beside them.'}]
let step=-1
function spot(sel){document.querySelectorAll('.spot').forEach(x=>x.classList.remove('spot'));const t=sel&&document.querySelector(sel);if(t){t.classList.add('spot');t.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}}
async function tourTo(n){
 const s=TOUR[n];step=s?n:-1
 if(!s){$('tour').hidden=true;spot();$('startTour').focus();return}
 go(s.v,false)
 $('tour').hidden=false
 $('tour').innerHTML=`<b>${e(s.t)}</b><p>${e(s.p)}</p><div class="actions"><span>${n+1} of ${TOUR.length}</span><button id="tourStop">Stop</button>${n?'<button id="tourBack">Back</button>':''}<button class="primary" id="tourNext">${n===TOUR.length-1?'Finish':'Next'}</button></div>`
 $('tourStop').onclick=()=>tourTo(-1);$('tourNext').onclick=()=>tourTo(step+1);if(n)$('tourBack').onclick=()=>tourTo(step-1)
 $('tourNext').focus({preventScroll:true})
 await s.run?.()
 if(step===n)spot(s.at)
}
async function startTour(){if(!state.campaigns.some(c=>/lnvest/.test(c.lead)))await open(()=>Api.set('demo'),'Opened the practice complaints for the tour.');tourTo(0)}
$('startTour').onclick=startTour
document.addEventListener('keydown',ev=>{
 if(step<0)return
 if(ev.key==='Escape')tourTo(-1)
 else if(/^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName))return
 else if(ev.key==='ArrowRight'||ev.key==='PageDown'){ev.preventDefault();tourTo(step+1)}
 else if((ev.key==='ArrowLeft'||ev.key==='PageUp')&&step>0){ev.preventDefault();tourTo(step-1)}
})
$('mode').textContent=Api.app?'KAVAL app':'Single page'
$('modeText').textContent=Api.app?'Saves on this computer only. Practice data.':'Nothing is saved. Practice data and recorded site checks.'
view=VIEWS[location.hash.slice(1)]?location.hash.slice(1):'home'
;(async()=>{
 if(!Api.app){show(Api.set('demo'));return}
 try{const all=await Api.batches();show(await(all.length?Api.batch(all[0].id):Api.set('demo')))}catch(err){fail(err)}
})()
