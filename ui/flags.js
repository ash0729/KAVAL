// The second half of "Set the rules": how much each red flag counts, where the risk levels begin, and what the office adds itself.
let flagNow=null,flagWas=null,flagSites=null
const COUNTS=['Leave out','1','2','3'],OWN={flags:['flag','Your own red flags','A site gets this flag when its page has one of the words.','Name','Words, with commas between them'],types:['type','Your own kinds of website','KAVAL suggests this kind when a page with warnings has the words.','Name','Words, with commas between them'],gateways:['gateway','Payment companies you have checked','KAVAL then calls them identified.','Company','Its site names'],barred:['barred','Companies that are not approved','A page that uses one gets a red flag.','Company','Its site names']}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const flagsMoved=()=>[...Object.keys(flagNow.weights).filter(k=>flagNow.weights[k]!==flagWas.settings.weights[k]),...Object.keys(flagNow.levels).filter(k=>flagNow.levels[k]!==flagWas.settings.levels[k]),...Object.keys(OWN).filter(k=>!same(flagNow[k],flagWas.settings[k]))]
// The same sum as core/profile.js, from the saved yes and no of every check, so a new number can be tried before it is saved.
function levelWith(s,set){
 let got=0,most=0;for(const [id,m] of Object.entries(s.marks||{})){const own=set.flags.find(f=>Kaval.riskTools.slug(f.name)===id),w=own?own.weight:id.startsWith('own-')?0:set.weights[id];if(!w)continue;if(m==='y'||m==='l'){got+=m==='l'?1:w;most+=m==='l'?1:w}else if(m==='n')most+=w}
 const p=most?Math.round(100*got/most):null,L=set.levels;return {percent:p,level:p==null?'unknown':p>=L.critical?'critical':p>=L.high?'high':p>=L.medium?'medium':'low'}
}
const RANK=['unknown','low','medium','high','critical']
function flagIf(){
 return (flagSites||[]).filter(s=>s.opened&&s.percent!=null).map(s=>{const old=levelWith(s,flagWas.settings),now=levelWith(s,flagNow),floor=RANK.indexOf(s.level)>RANK.indexOf(old.level)?RANK.indexOf(s.level):0;return {host:s.host,was:{percent:s.percent,level:s.level},now:{percent:now.percent,level:RANK[Math.max(floor,RANK.indexOf(now.level))]}}}).slice(0,12)
}
function flagSideHTML(){
 const moved=flagsMoved(),all=flagIf(),diff=all.filter(x=>x.was.percent!==x.now.percent||x.was.level!==x.now.level)
 return `<section class="panel"><h2>${moved.length?diff.length?plural(diff.length,'website')+' would change':'No website would change':'What a change would do'}</h2>${all.length?`<ul class="flagif">${all.map(x=>`<li class="${diff.includes(x)?'moved':''}"><b class="id">${e(x.host)}</b>${shareBar(x.now.percent,x.now.level,Kaval.RISK_LEVELS[x.now.level])}${diff.includes(x)?`<span class="soft">Before: ${x.was.percent}%, ${e(Kaval.RISK_LEVELS[x.was.level].toLowerCase())}</span>`:''}</li>`).join('')}</ul>`:'<p>Check a few websites first. Then you can see here what a new number would do to them.</p>'}${flagNow.flags.length>flagWas.settings.flags.length?'<p class="soft">Your new red flag counts after you save. KAVAL then reads the pages again for its words.</p>':''}</section>
 <section class="panel"><h2>${moved.length?plural(moved.length,'change')+' not saved':'The settings file'}</h2>${moved.length?`<div class="acts">${Api.app?can('tune')?'<button class="primary" id="flagSave">Save the new rules</button>':'':'<button class="primary" id="flagTry">Use them on this page</button>'}<button id="flagBack">Put them back</button></div>${Api.app&&!can('tune')?'<p>Only a supervisor or administrator can save rules. You can still try them here.</p>':''}`:`<p>KAVAL reads these from a plain text file. You can open it in Notepad too.${flagWas.file?` <span class="id">${e(flagWas.file)}</span>`:''}</p>`}${flagWas.wrong?.length?`<p class="answer bad"><b>${plural(flagWas.wrong.length,'line')} in the file could not be read</b><span>Line ${flagWas.wrong.slice(0,5).join(', ')}. KAVAL uses the first value for ${flagWas.wrong.length===1?'it':'them'}.</span></p>`:''}<pre class="yaml" tabindex="0" aria-label="The settings file">${e(Kaval.riskText(flagNow))}</pre></section>`
}
const ownHTML=k=>{const [id,title,about,name,rest]=OWN[k],site=k==='gateways'||k==='barred',list=flagNow[k];return `<section class="panel" data-own="${k}"><h2>${title}</h2><p>${about}</p>${list.length?`<ul class="own">${list.map((x,i)=>`<li><b>${e(x.name)}</b>${x.weight!=null?`<span>${plural(x.weight,'point')}</span>`:''}<span class="soft ${site?'id':''}">${e((x.words||x.hosts).join(', '))}</span><button class="plain" data-drop="${i}">Remove</button></li>`).join('')}</ul>`:''}<form class="ownform"><label>${name}<input name="name" maxlength="60" autocomplete="off"></label>${k==='flags'?'<label>Counts<select name="weight"><option>1</option><option selected>2</option><option>3</option></select></label>':''}<label>${rest}<input name="rest" maxlength="600" autocomplete="off" placeholder="${site?'pay.example, pay2.example':'release fee, unlock charge'}"></label><button>Add</button></form></section>`}
async function drawFlags(){
 const box=$('view-rules')
 try{const [r,x]=await Promise.all([Api.risk(),Api.allSites(state).catch(()=>null)]);flagWas=r;flagSites=x?.sites||[]}catch(err){return fail(err)}
 flagNow=structuredClone(flagWas.settings);paintFlags(box)
}
function paintFlags(box){
 box.innerHTML=`<div class="page"><section class="lead"><div><h2>You decide what counts as a red flag.</h2><p>The percentage is simple: the points of the checks that raised a warning, out of the points of all checks that could be done. It is never a measure of guilt.</p></div></section>${ruleTabs()}
 <div class="rules"><div class="stack"><section class="panel"><h2>Where do the levels begin?</h2>${[['medium','Medium from'],['high','High from'],['critical','Critical from']].map(([k,t])=>`<label class="dial"><span>${t}</span><input type="range" min="1" max="100" name="level-${k}" value="${flagNow.levels[k]}"><output>${flagNow.levels[k]}%</output></label>`).join('')}</section>
 ${Object.entries(Kaval.RISK_PARTS).map(([p,name])=>`<section class="panel"><h2>${e(name)}</h2><div class="signrows">${Kaval.RISK_CHECKS.filter(c=>c.part===p).map(c=>`<div class="signrow" role="radiogroup" aria-label="${e(c.label)}"><span>${e(c.label)}</span><div class="notch">${COUNTS.map((t,n)=>`<label><input type="radio" name="flag-${c.id}" value="${n}" ${flagNow.weights[c.id]===n?'checked':''}><span>${t}</span></label>`).join('')}</div></div>`).join('')}</div></section>`).join('')}
 ${Object.keys(OWN).map(ownHTML).join('')}</div><div class="stack side-stick" id="ruleSide">${flagSideHTML()}</div></div></div>`
}
const flagSide=()=>{const at=$('ruleSide').querySelector('.yaml')?.scrollTop;$('ruleSide').innerHTML=flagSideHTML();$('ruleSide').querySelector('.yaml').scrollTop=at||0}
function flagInput(t){
 if(t.name?.startsWith('flag-'))flagNow.weights[t.name.slice(5)]=+t.value
 else if(t.name?.startsWith('level-')){
  const L=flagNow.levels,k=t.name.slice(6),o=['medium','high','critical'],i=o.indexOf(k);L[k]=+t.value
  for(let j=i-1;j>=0;j--)L[o[j]]=Math.min(L[o[j]],L[o[j+1]]);for(let j=i+1;j<3;j++)L[o[j]]=Math.max(L[o[j]],L[o[j-1]])
  for(const x of o){const r=$('view-rules').querySelector(`[name=level-${x}]`);r.value=L[x];r.closest('.dial').querySelector('output').textContent=L[x]+'%'}
 }else return
 flagSide()
}
async function flagPress(b){
 const box=$('view-rules')
 if(b.dataset.drop!==undefined){const k=b.closest('[data-own]').dataset.own;flagNow[k].splice(+b.dataset.drop,1);b.closest('[data-own]').outerHTML=ownHTML(k);flagSide()}
 else if(b.id==='flagBack')drawFlags()
 else if(b.id==='flagTry'){Api.tryRisk(structuredClone(flagNow));note('This page now uses your numbers. Reload it to go back.');changedSites();drawFlags()}
 else if(b.id==='flagSave'){b.disabled=true;$('msg').textContent='';try{await Api.saveRisk({settings:flagNow});note('Saved. Every website is counted again with these rules.');changedSites();delete drawn.history;await drawFlags()}catch(err){fail(err);b.disabled=false}}
}
const changedSites=()=>{for(const v of ['sites','lab','notices'])delete drawn[v];pfNow=null;siteCount()}
$('view-rules').addEventListener('submit',ev=>{
 const f=ev.target.closest('.ownform');if(!f)return
 ev.preventDefault();$('msg').textContent='';const k=f.closest('[data-own]').dataset.own,box=f.elements,x={name:box.name.value.trim()}
 if(k==='flags')x.weight=+box.weight.value
 if(k==='gateways'||k==='barred')x.hosts=box.rest.value.toLowerCase().split(/[\s,]+/).filter(Boolean);else x.words=box.rest.value.split(',').map(w=>w.trim()).filter(Boolean)
 const next={...flagNow,[k]:[...flagNow[k],x]},read=Kaval.parseRisk(Kaval.riskText(next))
 if(read.wrong.length||read[k].length!==next[k].length)return fail(Error(k==='gateways'||k==='barred'?'Write a name and at least one site name, such as pay.example.':'Write a name and at least one word of three letters or more.'))
 flagNow[k]=read[k];f.closest('[data-own]').outerHTML=ownHTML(k);flagSide();$('view-rules').querySelector(`[data-own=${k}] input`).focus()
})
