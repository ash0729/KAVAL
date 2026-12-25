// The guided tour, then start-up.
const flagShip=()=>state.campaigns.find(c=>/lnvest/.test(c.lead))||state.campaigns[0]
function lookFirst(){if(labCapture?.host!=='neithal-lnvest.example')return checkSite('https://neithal-lnvest.example/')}
const TOUR=[
 {v:'home',at:'#mapBox',t:'Many complaints, one scam',p:'Each post is a district. The yellow lines join districts that share the same clue. Move the mouse to steer the light.',run(){focusGroup=flagShip()?.id||'';drawHome();if($('play')&&!calm())play()}},
 {v:'home',at:'.act',t:'Start with the biggest group',p:'KAVAL puts the most useful work at the top. It is a suggestion, not a verdict.'},
 {v:'groups',at:'.graph',t:'See what they share',p:'Complaints are on the sides. The shared payment IDs, phones and sites are in the middle. Point at one to follow its lines.',run(){group=flagShip()?.id||'';drawGroups()}},
 {v:'money',at:'.yard',t:'Follow the money',p:'Different payment IDs can fill the same bank account. No complaint can show that. KAVAL reads the answer the bank gives you and puts the IDs together.',run:async()=>{moneyAt='';await drawMoney();if(!Api.app&&$('moneyPlay'))await bring(()=>Api.practiceAnswers())}},
 {v:'cases',at:'.caseTop',t:'Ask one case anything',p:'An officer keeps the call records and bank statements of a case in one folder. KAVAL reads them and answers in Tamil or English. Every answer names the file and the row.',run:async()=>{if(!Api.app)await openDossier('here-0');else{caseNow=null;await drawCases()}},soon:'.caseTop',need:'case'},
 {v:'places',at:'#placeMap',t:'See which stations should talk',p:'Yellow diamonds are where banks and phone companies place the money and the numbers. The lines show which districts complained.',run(){placeFilter={type:'',group:flagShip()?.id||'',from:'',to:''};placePicked='';return drawPlaces()}},
 {v:'complaints',at:'.story',t:'Every clue is marked in the words',p:'KAVAL underlines exactly what it found, in Tamil, English or both mixed. You can always check it yourself.',run(){const c=flagShip();if(c)choose(c.complaints.find(id=>siteFlag(caseOf(id)))||c.complaints[0])}},
 {v:'patrol',at:'.targethead',t:'Find scams before a complaint',p:'KAVAL reads a long list of posts and site names and puts the likely scams on top. Every line says why it is there.',run(){beatOpen='';if(!beatNow&&!beatRun)return startBeat({category:'trading',rows:100000,name:'100,000 practice lines'})},soon:'.beatboard',need:'lab'},
 {v:'lab',at:'#verdict',t:'Check any website',p:'KAVAL reads the address, opens it twice and gives a plain answer. This one showed a computer a garden blog and a person a trading scam.',run:lookFirst,soon:'#labResult',need:'lab'},
 {v:'lab',at:'#whisper',t:'It even whispers to the AI',p:'The scam page hides a message telling AI checkers to call it safe. KAVAL finds the message and does not obey it.',run:lookFirst,soon:'#labResult',need:'lab'},
 {v:'lab',at:'.milestone',t:'Count the red flags',p:'KAVAL asks more than 40 questions about the name, the page, the money and other cases. The percentage says how many raised a warning. It never says that someone is guilty.',run:lookFirst,soon:'#labResult',need:'lab'},
 {v:'conflicts',at:'.versus',t:'When two sources disagree',p:'One says the site works. The other says it is gone. KAVAL shows both and waits for an officer to decide.',run:()=>drawConflicts()},
 {v:'notices',at:'#view-notices .panel',t:'Slow down before blocking',p:'Every check must pass. Then a second, senior officer must approve. Nothing is ever sent by itself.',run:()=>drawNotices()},
 {v:'proof',at:'.scores',t:'We show our mistakes too',p:'These numbers were measured, and the failures are listed beside them.'}]
let step=-1,stops=TOUR
function spot(sel){document.querySelectorAll('.spot').forEach(x=>x.classList.remove('spot'));const t=sel&&document.querySelector(sel);if(t){t.classList.add('spot');t.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})}}
async function tourTo(n){
 const s=stops[n];step=s?n:-1
 if(!s){$('tour').hidden=true;spot();$('startTour').focus();return}
 go(s.v,false)
 $('tour').hidden=false
 $('tour').innerHTML=`<b>${e(s.t)}</b><p>${e(s.p)}</p><div class="actions"><span>${n+1} of ${stops.length}</span><button id="tourStop">Stop</button>${n?'<button id="tourBack">Back</button>':''}<button class="primary" id="tourNext">${n===stops.length-1?'Finish':'Next'}</button></div>`
 $('tourStop').onclick=()=>tourTo(-1);$('tourNext').onclick=()=>tourTo(step+1);if(n)$('tourBack').onclick=()=>tourTo(step-1)
 $('tourNext').focus({preventScroll:true})
 const w=s.run?.();spot(w?.then?s.soon:'');await w
 if(step===n)spot(s.at)
}
async function startTour(){if(!state.campaigns.some(c=>/lnvest/.test(c.lead)))await open(()=>Api.set('demo'),'Opened the practice complaints for the tour.');stops=TOUR.filter(s=>!s.need||can(s.need));tourTo(0)}
$('startTour').onclick=startTour
document.addEventListener('keydown',ev=>{
 if(step<0)return
 if(ev.key==='Escape')tourTo(-1)
 else if(/^(INPUT|SELECT|TEXTAREA)$/.test(ev.target.tagName))return
 else if(ev.key==='ArrowRight'||ev.key==='PageDown'){ev.preventDefault();tourTo(step+1)}
 else if((ev.key==='ArrowLeft'||ev.key==='PageUp')&&step>0){ev.preventDefault();tourTo(step-1)}
})
$('mode').textContent=Api.app?'Saved on this computer':'Nothing is saved here'
$('mode').title=Api.app?'You are using the KAVAL app.':'This is the single page. Its site checks are recordings.'
view=VIEWS[location.hash.slice(1)]?location.hash.slice(1):'home'
;(async()=>{
 if(!Api.app){show(Api.set('demo'));return}
 try{const s=await Api.session();if(s.user){practising=s.practice||[];await enter(s)}else drawDoor(s)}catch(err){fail(err)}
})()
