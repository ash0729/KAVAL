// Set the rules: how much each warning sign counts, and what that would change for sites already checked.
// Two parts: the signs that decide the big answer, and the red flags that make up the percentage.
let ruleTab='signs'
const ruleTabs=()=>`<div class="shows big" role="group" aria-label="Which rules">${[['signs','The answer on the big sign'],['flags','The percentage and the red flags']].map(([k,t])=>`<button data-tab="${k}" aria-pressed="${ruleTab===k}">${t}</button>`).join('')}</div>`
let ruleNow=null,ruleWas=null,rulePast=null
const STRONG=['Ignore','Hint','Warning','Serious']
const points=n=>plural(+n,'point')
const rulesMoved=()=>Object.keys(ruleNow).filter(k=>ruleNow[k]!==ruleWas.weights[k])
function whatIf(){
 const seen=new Map;for(const c of rulePast||[])if(c.views&&!seen.has(c.host))seen.set(c.host,c)
 return [...seen.values()].slice(0,12).map(c=>({host:c.host,was:Kaval.judgeSite(c,ruleWas.weights),now:Kaval.judgeSite(c,ruleNow)}))
}
function sideHTML(){
 const moved=rulesMoved(),all=whatIf(),diff=all.filter(x=>x.was.verdict!==x.now.verdict)
 return `<section class="panel"><h2>${moved.length?diff.length?plural(diff.length,'answer')+' would change':'No answer would change':'What a change would do'}</h2>${all.length?`<ul class="whatif">${all.map(x=>`<li class="${x.was.verdict!==x.now.verdict?'moved':''}"><i class="dot v-${x.now.verdict}"></i><b class="id">${e(x.host)}</b><span>${x.was.verdict!==x.now.verdict?`<s>${e(x.was.title)}</s> ${e(x.now.title)}`:e(x.now.title)}</span></li>`).join('')}</ul>`:'<p>Check a few websites first. Then you can see here what a new number would do to them.</p>'}</section>
 <section class="panel"><h2>${moved.length?plural(moved.length,'change')+' not saved':'The rules file'}</h2>${moved.length&&Api.app&&can('tune')?'<div class="acts"><button class="primary" id="ruleSave">Save the new rules</button><button id="ruleBack">Put them back</button></div>':moved.length?`<p>${Api.app?'Only a supervisor or administrator can save rules. You can still try them here.':'This page saves nothing. In the KAVAL app a supervisor can save them.'}</p><button id="ruleBack">Put them back</button>`:`<p>KAVAL reads these numbers from a plain text file. You can open it in Notepad too.${ruleWas.file?` <span class="id">${e(ruleWas.file)}</span>`:''}</p>`}${ruleWas.wrong?.length?`<p class="answer bad"><b>${plural(ruleWas.wrong.length,'line')} in the file could not be read</b><span>${ruleWas.wrong.slice(0,5).map(n=>`Line ${n}: <span class="id">${e((ruleWas.text||'').split('\n')[n-1]||'')}</span>`).join('<br>')}<br>KAVAL uses the first value for these signs. Open the file and correct them.</span></p>`:''}<pre class="yaml" tabindex="0" aria-label="The rules file">${e(Kaval.weightsText(ruleNow))}</pre></section>`
}
async function drawRules(){
 if(ruleTab==='flags')return drawFlags()
 const box=$('view-rules');if(!box.firstChild)box.innerHTML='<div class="page"><p>Reading the rules</p></div>'
 try{[ruleWas,rulePast]=await Promise.all([Api.weights(),Api.captures().catch(()=>[])])}catch(err){return fail(err)}
 ruleNow={...ruleWas.weights}
 box.innerHTML=`<div class="page"><section class="lead"><div><h2>You decide how strict KAVAL is.</h2><p>Every warning sign has a strength. KAVAL adds them up the same way every time, so anyone can check its answer by hand.</p></div></section>${ruleTabs()}
 <div class="rules"><div class="stack"><section class="panel"><h2>When does it warn?</h2>${[['careful','Say “Be careful” from'],['stop','Say “Do not trust” from']].map(([k,t])=>`<label class="dial"><span>${t}</span><input type="range" min="1" max="12" name="${k}" value="${ruleNow[k]}"><output>${points(ruleNow[k])}</output></label>`).join('')}<p class="soft">A hint is 1 point, a warning is 2 and a serious sign is 3.</p></section>
 ${Object.entries(Kaval.SIGN_GROUPS).map(([g,name])=>`<section class="panel"><h2>${e(name)}</h2><div class="signrows">${Kaval.SIGN_LIST.filter(s=>s.group===g).map(s=>`<div class="signrow" role="radiogroup" aria-label="${e(s.label)}"><span>${e(s.label)}</span><div class="notch">${STRONG.map((t,n)=>`<label><input type="radio" name="${s.id}" value="${n}" ${ruleNow[s.id]===n?'checked':''}><span>${t}</span></label>`).join('')}</div></div>`).join('')}</div></section>`).join('')}</div><div class="stack side-stick" id="ruleSide">${sideHTML()}</div></div></div>`
}
{const box=$('view-rules')
box.oninput=ev=>{
 const t=ev.target;if(ruleTab==='flags')return flagInput(t);if(!(t.name in ruleNow))return
 ruleNow[t.name]=+t.value
 if(t.type==='range'){if(ruleNow.careful>ruleNow.stop){const other=t.name==='careful'?'stop':'careful';ruleNow[other]=+t.value;box.querySelector(`[name=${other}]`).value=t.value}box.querySelectorAll('.dial').forEach(d=>{const i=d.querySelector('input');d.querySelector('output').textContent=points(i.value)})}
 const at=$('ruleSide').querySelector('.yaml')?.scrollTop;$('ruleSide').innerHTML=sideHTML();$('ruleSide').querySelector('.yaml').scrollTop=at||0
}
box.onclick=async ev=>{
 const b=ev.target.closest('button');if(!b)return
 if(b.dataset.tab){ruleTab=b.dataset.tab;await drawRules();box.querySelector(`[data-tab=${ruleTab}]`)?.focus()}
 else if(ruleTab==='flags')flagPress(b)
 else if(b.id==='ruleBack')drawRules()
 else if(b.id==='ruleSave'){b.disabled=true;$('msg').textContent='';try{await Api.saveWeights(ruleNow);note('Saved. New checks use these rules from now on.');delete drawn.history;await drawRules()}catch(err){fail(err);b.disabled=false}}
}}
