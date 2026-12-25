// The daily search: names of new websites, read from a public record. This strip on the Patrol page shows the plan, the progress and what was found.
// Going online needs a person's yes, here or on the board. The page itself never goes online. The app does the reading.
let dailyNow=null,dailyOpen=false,dailyDrawn='',dailyTick=0
const DAILY_SIZES={some:['1 million certificates','2 to 5 minutes, 25 MB'],more:['5 million certificates','12 to 25 minutes, 130 MB'],all:['Everything from the last day','about an hour, 450 MB']}
const dayIn=t=>new Date(t).toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'}),hourIn=t=>new Date(t).toLocaleTimeString('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit'})
const nearTime=at=>{const n=Math.round((Date.parse(dayIn(at))-Date.parse(dayIn(Date.now())))/864e5);return n===0?'today at '+hourIn(at):n===1?'tomorrow at '+hourIn(at):n===-1?'yesterday at '+hourIn(at):ist(at)}
const hourText=h=>String(h).padStart(2,'0')+':00',dailyRuns=()=>dailyNow?.job&&!dailyNow.job.done?dailyNow.job:null
const dailyNews=()=>{const l=dailyNow?.last;return Api.app&&l&&!l.seen&&l.fresh?l:null}
const freshest=l=>[...l.kinds].sort((a,b)=>b.fresh-a.fresh)[0].id
const shareText=(certs,of)=>{const n=Math.round(of/Math.max(1,certs));return n<2?'every one of them':`about 1 of every ${big(n)}`}
function dailyFormHTML(){
 const p=dailyNow.plan
 return `<form id="dailyForm"><h2>Let KAVAL search once a day</h2><div class="two even"><div><h3>What happens</h3><ul class="why"><li>When a website gets a certificate, its name is written in a public record. KAVAL goes online and reads the new names there.</li><li>It lists the names that copy an Indian bank or broker, or that make a scam promise, and says why.</li><li>It opens none of those websites and tells nobody. One search downloads between 25 and 450 MB.</li></ul></div><div><h3>What to know first</h3><ul class="why"><li>Let’s Encrypt keeps the record. It can see this computer’s internet address, but not what KAVAL looks for.</li><li>The search runs only while KAVAL is open. If KAVAL was closed at that hour, it searches soon after you open it.</li><li>A name on the list is a reason to look. It is not proof.</li></ul></div></div>
 <div class="dailyset"><label>Start at <select name="hour">${[...Array(24).keys()].map(h=>`<option value="${h}" ${h===p.hour?'selected':''}>${hourText(h)}</option>`).join('')}</select></label><label>Read <select name="amount">${Object.entries(DAILY_SIZES).map(([k,[a,b]])=>`<option value="${k}" ${k===p.amount?'selected':''}>${a}, ${b.split(',')[0]}</option>`).join('')}</select></label><fieldset><legend>Patrol for</legend>${Kaval.patrolKinds().map(k=>`<label class="agree"><input type="checkbox" name="kinds" value="${k.id}" ${p.kinds.includes(k.id)?'checked':''}> ${e(k.label)}</label>`).join('')}</fieldset></div>
 <label class="agree"><input type="checkbox" name="yes"> Yes, KAVAL may go online for this once a day, until somebody turns it off.</label><div class="acts"><button class="primary">${p.on?'Save':'Turn on'}</button><button type="button" id="dailyNo">Cancel</button></div></form>`
}
function dailyJobHTML(j){
 const n=Object.values(j.state||{})[0]?.read,part=j.of?j.read/j.of:0
 return `<div><h2>${j.daily?'The daily search is running':'Reading new website names'}</h2><p>${j.stopping?'Stopping. KAVAL keeps what it has read.':j.waiting?'The record is busy, so KAVAL waits a moment.':!j.of?'Finding where the last 24 hours begin.':`${n?`<b>${big(n)}</b> names read`:'Starting'}, ${Math.floor(part*100)}% done. You can keep working.`}</p><progress max="1" value="${part}" aria-label="Part of the record read"></progress></div><div class="acts">${can('lab')?`<button id="dailyStop" ${j.stopping?'disabled':''}>Stop</button>`:''}</div>`
}
function lastHTML(){
 const l=dailyNow.last,t=dailyNow.trouble;let out=''
 if(l)out+=`<p>Last search: ${nearTime(l.at)}, ${big(l.names)} names. ${l.kinds.map(k=>`<button type="button" class="plain" data-daily-see="${e(k.id)}">${e(k.label)}: ${many(k.targets,'target')}</button>`).join(' ')}</p>`
 if(t)out+=`<p><b class="amber">The daily search did not work ${nearTime(t.at)}.</b> ${e(t.why)} ${t.again&&dailyNow.plan.on?`KAVAL tries again ${nearTime(t.again)}.`:dailyNow.plan.on?'KAVAL tries again on the next day.':''}</p>`
 return out
}
function dailyHTML(){
 if(!Api.app)return '<div><h2>New websites, every day</h2><p>This page never goes online. The KAVAL app can read the names of new websites from a public record once a day and patrol them.</p></div>'
 const d=dailyNow,j=dailyRuns(),news=dailyNews();if(!d)return '<div><h2>New websites, every day</h2></div>'
 if(j)return dailyJobHTML(j)
 if(dailyOpen)return dailyFormHTML()
 const p=d.plan,may=can('lab')&&!d.off
 return `<div>${news?`<h2><span class="newmark">New</span> ${big(news.fresh)} ${news.fresh===1?'name':'names'} to look at</h2>`:p.on?`<h2>KAVAL searches every day at ${hourText(p.hour)}</h2>`:'<h2>New websites, every day</h2>'}<p>${d.off?'An administrator switched this connection off, so KAVAL does not read the record.':p.on?`Next search: ${nearTime(d.next)}. ${e(p.by)} turned it on.`:'Once a day KAVAL can read the names of new websites from a public record and list the ones that copy a bank or a broker.'}</p>${lastHTML()}</div>
 <div class="acts">${news?`<button class="go" data-daily-see="${e(freshest(news))}">See them</button>`:''}${may?p.on?'<button id="dailySet">Change</button><button id="dailyOff">Turn off</button>':`<button id="dailySet" class="${news?'':'primary'}">Set up the daily search</button>`:''}</div>`
}
function drawDaily(){
 const box=$('daily');if(!box)return
 const news=dailyRuns()||beatRun?null:dailyNews();$('dailyTop').innerHTML=news?`<p class="herald"><span class="newmark">New</span> The search of new websites found ${many(news.fresh,'name')} to look at. <button type="button" class="plain" data-daily-see="${e(freshest(news))}">See ${news.fresh===1?'it':'them'}</button></p>`:''
 box.hidden=!!beatRun?.ask.search;const h=dailyHTML();if(dailyDrawn===h&&box.firstChild)return
 dailyDrawn=h;box.classList.toggle('fresh',!!dailyNews()&&!dailyRuns()&&!dailyOpen);box.innerHTML=h
}
function dailyMark(){
 const n=dailyNews()?.fresh||0;$('navPatrol').textContent=n||'';dot('patrol',n,n?`${n} new from the search of new websites`:'')
}
function dailyPull(){
 if(!Api.app)return Promise.resolve()
 return Api.daily().then(d=>{
  const was=dailyNow,ran=dailyRuns(),more=was&&d.last?.at!==was.last?.at;dailyNow=d;const news=dailyNews();dailyMark();if(!(dailyOpen&&$('dailyForm')))drawDaily()
  if($('firstList')){const h=firstHTML();if($('firstList').dataset.was!==h){$('firstList').dataset.was=h;$('firstList').innerHTML=h}}
  if(!beatRun?.ask.search&&(more||ran&&!dailyRuns())){delete drawn.history;beatPast=null;if(d.job?.error&&!d.job.daily)fail(Error(d.job.error));else if(more)note(news?`The search of new websites found ${many(news.fresh,'new target')}. See Patrol.`:'The search of new websites is done. It found nothing new.');if(view==='patrol')beatPastLoad()}
 }).catch(()=>{})
}
async function seeDaily(id){
 try{const p=await Api.patrol(id);go('patrol');showBeat(p);if(dailyNews()&&can('decide')){dailyNow=await Api.sawDaily();dailyMark();drawDaily();delete drawn.home}}catch(err){fail(err)}
}
const openDaily=()=>seeDaily(freshest(dailyNow.last))
async function sendDaily(d,after){
 $('msg').textContent='';try{dailyNow=await Api.setDaily(d);dailyOpen=false;delete drawn.history;delete drawn.sources;drawDaily();note(after());$('dailySet')?.focus({preventScroll:true})}catch(err){fail(err)}
}
// On the Patrol page the strip follows a running search. Otherwise it looks every few seconds there, and every half minute on the other pages for the menu.
setInterval(()=>{dailyTick++;if(Api.app&&!document.hidden&&typeof me!=='undefined'&&me&&(view==='patrol'&&dailyRuns()&&!beatRun?.ask.search||dailyTick%(view==='patrol'?3:15)===0))dailyPull()},2000)
