// Minutes saved, measured on the person who is using it. The same kind of complaint is read once by hand and
// once with the clues already marked. Only real timings count. Nothing is estimated.
const RACE=[
 {text:'Naan September la oru WhatsApp group la join panninen. Admin 90000 71101 number la irundhu daily profit nu screenshot anuppuvaanga. First 5,000 rupees kurunji.fund@ybl ku anuppinen. Apparam website kurunji-gain.example la account la 48,000 kaaminchadhu. Withdraw panna 12,000 tax kekkuranga.',want:{phone:'9000071101',upi:'kurunji.fund@ybl',site:'kurunji-gain.example'}},
 {text:'I got a call from 90000 71202 saying my parcel was stopped at the airport. The caller asked me to check the case on parcel-clear.example and pay a fine of Rs 9,400 to customs.fine2@okaxis within one hour. My son told me to stop, but I had already paid.',want:{phone:'9000071202',upi:'customs.fine2@okaxis',site:'parcel-clear.example'}},
 {text:'முகநூலில் வேலை விளம்பரம் பார்த்தேன். 90000 71303 என்ற எண்ணில் பேசினேன். பதிவுக் கட்டணம் ₹2,300 mullai.jobs@okicici க்கு அனுப்பச் சொன்னார்கள். விவரம் mullai-careers.example தளத்தில் இருக்கும் என்றார்கள். பணம் அனுப்பிய பிறகு யாரும் பேசவில்லை.',want:{phone:'9000071303',upi:'mullai.jobs@okicici',site:'mullai-careers.example'}},
 {text:'Instagram la saree offer paathen, link neela-silks.example nu irundhuchu. 1,850 rupees neela.store@ybl ku GPay panninen. Order number kekka 90000 71404 ku call panna block pannittaanga. Innum saree varala, refund um illa.',want:{phone:'9000071404',upi:'neela.store@ybl',site:'neela-silks.example'}}]
const RACE_ASK={phone:'Phone number',upi:'Payment ID',site:'Website'}
let race=null,raceTurn=0,raceTick=0
const secs=s=>s<60?s.toFixed(1)+' s':Math.floor(s/60)+' min '+Math.round(s%60)+' s'
function raceSum(all){
 const of=w=>all.filter(t=>t.way===w),mean=a=>a.reduce((n,t)=>n+t.seconds,0)/a.length,h=of('hand'),k=of('kaval');if(!h.length&&!k.length)return '<p><b>Not measured yet.</b> Try one each way.</p>'
 const row=(t,a)=>`<div><b>${a.length?secs(mean(a)):'Not tried'}</b><span>${t}${a.length?`, ${plural(a.length,'try','tries')}, ${plural(a.reduce((n,x)=>n+x.wrong,0),'mistake')}`:''}</span></div>`
 return `<div class="racesum">${row('by hand',h)}${row('with KAVAL',k)}</div>${h.length&&k.length?`<p>${mean(h)>mean(k)?`On this computer KAVAL saved <b>${secs(mean(h)-mean(k))}</b> for each complaint.`:'KAVAL was not faster here. Try a few more.'}</p>`:''}`
}
async function drawRace(box=$('race')){
 if(!box)return
 let all=[];try{all=await Api.trials()}catch(err){fail(err)}
 if(!race){box.innerHTML=`<h2>How much time does it save? Time yourself.</h2><p>Find the phone number, payment ID and website in a complaint. First by hand, then with KAVAL's marks.</p>${can('decide')?'<div class="acts"><button class="primary" data-race="hand">Start by hand</button><button class="primary" data-race="kaval">Start with KAVAL</button></div>':'<p class="soft">Your role can look at the times but not add one.</p>'}${raceSum(all)}`;return}
 const r=RACE[race.n],row={story:r.text,contact:'',role:'unknown'},found=race.way==='kaval'?Kaval.extractFindings(row):[],first=k=>found.find(f=>k==='phone'?/phone|whatsapp/.test(f.kind):k==='upi'?f.kind==='upi':f.kind==='domain')?.value||''
 box.innerHTML=`<h2>${race.way==='hand'?'By hand':'With KAVAL'} <span id="raceClock">0.0 s</span></h2><p>${race.way==='hand'?'Read it and type the three clues.':'KAVAL has marked and copied them. Check each one, then press Done.'}</p><p class="story">${race.way==='kaval'?storyHTML(r.text,groupFindings(found)):e(r.text)}</p><form id="raceForm" class="maps">${Object.entries(RACE_ASK).map(([k,t])=>`<label>${t}<input name="${k}" value="${e(race.way==='kaval'?tidy(first(k)):'')}" autocomplete="off" spellcheck="false"></label>`).join('')}<div class="acts"><button class="primary">Done</button><button type="button" data-race="stop">Stop</button></div></form>`
 clearInterval(raceTick);raceTick=setInterval(()=>{if(!$('raceClock')||!race)return clearInterval(raceTick);$('raceClock').textContent=secs((performance.now()-race.from)/1000)},100)
 box.querySelector(race.way==='hand'?'input':'.primary').focus({preventScroll:true})
}
const plainClue=v=>v.toLowerCase().replace(/^\+?91(?=[\d ]{10,})/,'').replace(/[\s-]/g,m=>m==='-'?'-':'').replace(/^https?:\/\/(www\.)?/,'').replace(/\/$/,'')
{const box=$('view-proof')
box.addEventListener('click',ev=>{const w=ev.target.closest?.('[data-race]')?.dataset.race;if(!w)return;race=w==='stop'?null:{way:w,n:raceTurn++%RACE.length,from:performance.now()};drawRace()})
box.addEventListener('submit',async ev=>{
 if(ev.target.id!=='raceForm')return
 ev.preventDefault();const seconds=(performance.now()-race.from)/1000,want=RACE[race.n].want,wrong=Object.keys(want).filter(k=>plainClue(ev.target[k].value)!==want[k]),way=race.way;race=null
 try{await Api.addTrial({way,seconds,wrong:wrong.length,case:'practice'});note(wrong.length?`${secs(seconds)}. Not right yet: ${list(wrong.map(k=>RACE_ASK[k].toLowerCase()))}.`:`${secs(seconds)}. All three are right.`)}catch(err){fail(err)}
 delete drawn.history;drawRace()
})}
