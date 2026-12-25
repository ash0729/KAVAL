// Who is using KAVAL. The app asks before it shows anything. The single page saves nothing, so it has no sign-in.
let me=null,practising=[]
const can=right=>!Api.app||!!me?.can.includes(right)
let flat='',doorMap=null
const DOTS=()=>{if(!flat)for(let y=8,n=0;y<616;y+=10.4,n++)for(let x=(n%2)*6;x<500;x+=12)if(inside(x,y))flat+=`M${x} ${y.toFixed(1)}h0`;return flat}
const initials=n=>n.replace(/\(.*\)/,'').trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase()
function door(html){
 const first=!$('door').firstChild
 if(first)$('door').innerHTML='<div class="doorart" aria-hidden="true"><div class="night"></div></div><div class="doorin"></div>'
 $('door').querySelector('.doorin').innerHTML=`<div class="brand big"><b>KAVAL</b><span lang="ta">காவல்</span></div>${html}<p id="doorMsg" role="alert"></p>`
 $('door').hidden=false;$('top').inert=$('shell').inert=true
 if(first)doorMap=nightMap($('door').querySelector('.night'),{seat:(w,h)=>({x:w*.5,y:h*.5,size:Math.min(w*1.25,h*1.02)})})
 $('door').querySelector('input,button')?.focus()
}
const doorFail=err=>{$('doorMsg').textContent=err.message;$('door').querySelectorAll('button').forEach(b=>b.disabled=false)}
const field=(id,label,type='text',more='')=>`<label>${label}<input id="${id}" type="${type}" ${more} required></label>`
function drawDoor(s,why=''){
 practising=s.practice||[]
 if(s.locked)door(`<h1>${e(s.locked.name.replace(/ \(practice\)/,''))}, the screen is locked</h1><p>${s.locked.practice?'Nothing was lost. Press the button to go on.':'Type your password to go on. Nothing was lost.'}</p>${s.locked.practice?`<p><button class="go" data-open="${e(s.locked.username)}">Go on as ${e(s.locked.name)}</button></p>`:`<form id="unlockForm">${field('uPass','Password','password','autocomplete="current-password"')}<button class="go">Unlock</button></form>`}<p><button class="plain" data-door="other">Sign in as somebody else</button></p>`)
 else if(s.setup)door(`<h1>Who will use KAVAL?</h1><p>You choose this once.</p><div class="doors"><button data-door="practice"><b>Practice people</b><span>Five invented people, ready to use. Best for a demo or for learning.</span></button><button data-door="own"><b>Real accounts</b><span>You make the first administrator now, with your own password.</span></button></div>`)
 else if(practising.length)door(`<h1>Who are you today?</h1><p>${why||'These people are invented. Press one to sign in.'}</p><div class="cards">${practising.map(p=>`<button data-as="${e(p.username)}"><i aria-hidden="true">${e(initials(p.name))}</i><b>${e(p.name)}</b><em>${e(p.roleName)}</em><span>${e(p.about)}</span></button>`).join('')}</div><p class="fine">Practice sign-in. The practice password is public on purpose.</p>`)
 else door(`<h1>Sign in</h1><p>${why||'Your work is saved under your own name.'}</p><form id="doorForm">${field('dName','Sign-in name','text','autocomplete="username" autocapitalize="none" spellcheck="false"')}${field('dPass','Password','password','autocomplete="current-password"')}<button class="go">Sign in</button></form>`)
}
const ownForm=()=>door(`<h1>Make the first administrator</h1><p>This person adds everyone else. Use a password of 10 letters or more.</p><form id="ownForm">${field('oName','Full name','text','autocomplete="name"')}${field('oUser','Sign-in name, small letters','text','autocomplete="username" autocapitalize="none" spellcheck="false"')}${field('oPass','Password','password','autocomplete="new-password" minlength="10"')}<button class="go">Make the account</button><button type="button" class="plain" data-door="back">Back</button></form>`)
const passForm=must=>door(`<h1>${must?'Choose your own password':'Change your password'}</h1><p>${must?'The first password was only for getting in.':'Your other windows will be signed out.'} Use 10 letters or more.</p><form id="passForm">${field('pOld','Password you use now','password','autocomplete="current-password"')}${field('pNew','New password','password','autocomplete="new-password" minlength="10"')}<button class="go">Save it</button>${must?'':'<button type="button" class="plain" data-door="close">Cancel</button>'}</form>`)
const closeDoor=()=>{doorMap?.end();doorMap=null;$('door').hidden=true;$('door').innerHTML='';$('top').inert=$('shell').inert=false}
// Called after every successful sign-in. It keeps the page the person was on.
async function enter(s){
 // Another person: nothing the last one had open stays on the screen, not even while the new page is on its way.
 if(me?.id!==s.user.id){caseNow=caseForm=wholeNow=pfDraft=null;for(const v of document.querySelectorAll('.view:not(#view-complaints)'))v.replaceChildren()}
 lockAfter=s.lockAfter||30;usedAt=Date.now()
 me=s.user;if(me.mustChange)return passForm(true)
 closeDoor();practising=s.practice||practising;gateResult=null;packResult=null;approvers=null;paperData={notice:null,package:null};histAsk={person:'',kind:'',page:0};drawMe()
 try{const all=await Api.batches(),keep=state?.batchId&&all.some(b=>b.id===state.batchId)?state.batchId:all[0]?.id,sel=state?.selected;show(await(keep?Api.batch(keep):Api.set('demo')));if(sel&&caseOf(sel)){state.selected=sel;redraw()}}catch(err){fail(err)}
}
function drawMe(){
 $('me').hidden=!me;if(!me)return
 $('me').innerHTML=`<i aria-hidden="true">${e(initials(me.name))}</i><span><b>${e(me.name)}</b><small>${e(me.roleName)}${me.rank?', '+e(me.rank):''}</small></span>`
 $('meMenu').innerHTML=`${me.practice?'<h3>Switch person</h3>'+practising.filter(p=>p.username!==me.username).map(p=>`<button data-as="${e(p.username)}">${e(p.name)}<small>${e(p.roleName)}</small></button>`).join('')+'<h3>Account</h3>':''}${can('people')?'<button data-me="people">People and roles<small>Add, change or switch off accounts</small></button>':''}${me.practice?'':'<button data-me="password">Change password</button>'}<button data-me="lock">Lock the screen<small>Locks by itself after ${lockAfter} minutes without work</small></button><button data-me="out">Sign out</button>`
 document.querySelector('#rail [data-set=cases]').hidden=!can('case')
 $('importer').hidden=!can('source');$('sets').querySelector('h3').hidden=!can('source')
}
// Nobody touched the page for a while: it locks, so a person walking past reads nothing. What was open stays open behind the lock.
let lockAfter=30,usedAt=Date.now()
for(const k of ['pointerdown','pointermove','keydown','wheel','touchstart'])addEventListener(k,()=>{usedAt=Date.now()},{passive:true,capture:true})
if(Api.app)setInterval(()=>{if(me&&$('door').hidden&&Date.now()-usedAt>lockAfter*6e4)lockScreen()},5000)
const lockScreen=()=>Api.lock().catch(()=>{}).then(()=>onLocked())
globalThis.onLocked=()=>{if($('door').hidden)Api.session().then(s=>{if(s.user||!$('door').hidden)return;document.querySelectorAll('dialog[open]').forEach(d=>d.close());drawDoor(s,'You were signed out. Sign in to go on. Saved work is safe.')}).catch(fail)}
const unlocked=s=>{me=s.user;usedAt=Date.now();closeDoor();drawMe();mark()}
globalThis.onSignedOut=()=>{if($('door').hidden)Api.session().then(s=>{if(s.user||!$('door').hidden)return;me=null;drawMe();drawDoor(s,'You were signed out. Sign in to go on. Saved work is safe.')}).catch(fail)}
async function become(username){const p=practising.find(p=>p.username===username);await Api.signOut().catch(()=>{});await enter(await Api.signIn(p.username,p.password))}
$('door').onclick=async ev=>{
 const b=ev.target.closest('button');if(!b||b.type==='submit'&&b.form)return
 $('doorMsg').textContent=''
 try{
  if(b.dataset.door==='own')ownForm()
  else if(b.dataset.door==='back')drawDoor({setup:true})
  else if(b.dataset.door==='close')closeDoor()
  else if(b.dataset.door==='practice'){b.disabled=true;drawDoor(await Api.setup({mode:'practice'}))}
  else if(b.dataset.door==='other'){await Api.signOut();me=null;drawDoor(await Api.session())}
  else if(b.dataset.open){b.disabled=true;unlocked(await Api.unlock(practising.find(p=>p.username===b.dataset.open).password))}
  else if(b.dataset.as){b.disabled=true;await become(b.dataset.as)}
 }catch(err){doorFail(err)}
}
$('door').onsubmit=async ev=>{
 ev.preventDefault();const b=ev.target.querySelector('.go');b.disabled=true;$('doorMsg').textContent=''
 try{
  if(ev.target.id==='unlockForm')unlocked(await Api.unlock($('uPass').value))
  else if(ev.target.id==='doorForm')await enter(await Api.signIn($('dName').value,$('dPass').value))
  else if(ev.target.id==='ownForm')await enter(await Api.setup({mode:'own',name:$('oName').value,username:$('oUser').value,password:$('oPass').value}))
  else{const s=await Api.password($('pOld').value,$('pNew').value);me=s.user;await enter(s);note('Your password was changed.')}
 }catch(err){doorFail(err)}
}
$('meMenu').onclick=async ev=>{
 const b=ev.target.closest('button');if(!b)return
 $('meMenu').hidePopover()
 try{
  if(b.dataset.as)await become(b.dataset.as)
  else if(b.dataset.me==='out'){await Api.signOut();location.reload()}  // a reload also clears what was on the screen
  else if(b.dataset.me==='lock')await lockScreen()
  else if(b.dataset.me==='password')passForm(false)
  else if(b.dataset.me==='people')await drawPeople()
 }catch(err){fail(err)}
}

// ---- People and roles, for the administrator ----
async function drawPeople(message=''){
 const d=$('people'),{people,roles,ranks,lock,locks}=await Api.people(),pick=(name,all,on,none)=>`<select name="${name}" aria-label="${name==='role'?'Role':'Rank'}">${none?`<option value="">${none}</option>`:''}${all.map(x=>`<option value="${e(x.id??x)}" ${(x.id??x)===on?'selected':''}>${e(x.name??x)}</option>`).join('')}</select>`
 d.innerHTML=`<h2 id="peopleTitle">People and roles</h2><p>Nobody can approve their own paper, whatever their role.</p>${message?`<p class="good" role="status">${message}</p>`:''}<p id="peopleMsg" class="red" role="alert"></p>
 <div class="scroll"><table><tr><th>Name</th><th>Role</th><th>Rank</th><th>Account</th></tr>${people.map(p=>`<tr data-person="${e(p.id)}"><td><b>${e(p.name)}</b><br><span class="soft">${e(p.username)}</span></td><td>${pick('role',roles,p.role)}</td><td>${pick('rank',ranks,p.rank,'None')}</td><td><button data-act="switch" aria-pressed="${p.active}">${p.active?'Switch off':'Switch on'}</button> ${p.practice?'':'<button data-act="reset">New password</button>'}</td></tr>`).join('')}</table></div>
 <p><label>Lock a screen after <select id="lockTime">${locks.map(n=>`<option value="${n}" ${n===lock?'selected':''}>${n} minutes</option>`).join('')}</select> without work</label></p>
 <h3>What each role may do</h3><ul class="why">${roles.map(r=>`<li><b>${e(r.name)}</b>. ${e(r.about)}</li>`).join('')}</ul>
 <h3>Add a person</h3><form id="newPerson" class="maps"><label>Name<input name="name" required></label><label>Sign-in name<input name="username" required autocapitalize="none" autocomplete="off"></label><label>Role${pick('role',roles,'officer')}</label><label>Rank${pick('rank',ranks,'','None')}</label><label>First password<input name="password" type="password" minlength="10" required autocomplete="new-password"></label><button class="primary">Add</button></form>
 <div class="actions"><button data-act="close">Close</button></div>`
 if(!d.open)d.showModal()
}
const peopleFail=err=>{$('peopleMsg').textContent=err.message}
$('people').onclick=async ev=>{
 const act=ev.target.closest('[data-act]')?.dataset.act;if(!act)return
 if(act==='close')return $('people').close()
 const id=ev.target.closest('[data-person]').dataset.person
 try{const p=await Api.changePerson(id,act==='reset'?{reset:true}:{active:ev.target.getAttribute('aria-pressed')!=='true'});await drawPeople(p.temporary?`New password for ${e(p.name)}: <b class="id">${e(p.temporary)}</b>. Tell them in person. It is shown only now, and they must change it.`:'Saved.')}catch(err){peopleFail(err)}
}
$('people').onchange=async ev=>{if(ev.target.id==='lockTime'){try{lockAfter=(await Api.lockTime(+ev.target.value)).minutes;drawMe();await drawPeople('Saved. It holds for everyone from their next step.')}catch(err){peopleFail(err)}return}const row=ev.target.closest('[data-person]');if(!row)return;try{await Api.changePerson(row.dataset.person,{role:row.querySelector('[name=role]').value,rank:row.querySelector('[name=rank]').value});await drawPeople('Saved.')}catch(err){peopleFail(err)}}
$('people').onsubmit=async ev=>{ev.preventDefault();try{const p=await Api.addPerson(Object.fromEntries(new FormData(ev.target)));await drawPeople(e(p.name)+' was added. They choose their own password at the first sign-in.')}catch(err){peopleFail(err)}}
