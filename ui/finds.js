// Findings that an officer kept from a patrol. Each has its own number, and a complaint that comes later can be linked to it.
let findList=null
const loadFinds=()=>Api.app?Api.finds().then(l=>{findList=l;return l}):Promise.resolve(findList=[])
const findIn=(x,r)=>x.links.some(l=>l.id===r.id&&l.batch===state.batchId)?'linked':x.suggest.some(l=>l.id===r.id&&l.batch===state.batchId)?'maybe':''
const linkButton=(x,l,on)=>`<button type="button" data-find="${e(x.number)}" data-id="${e(l.id)}" data-batch="${e(l.batch)}" data-on="${on?1:''}">${on?`Link to ${e(l.id)}`:'Undo'}</button>`
const findMeta=x=>`${e(x.label)}, kept by ${e(x.by)}, ${ist(x.at)}`
// On the Patrol page: every kept finding, and the complaints that came after it.
function findsHTML(){
 if(!Api.app||!findList?.length)return ''
 return `<section class="panel" id="finds"><h2>Kept findings</h2><p>Each one has its own number. It is not a complaint number. When a complaint names the same site, phone or payment ID later, KAVAL offers the link here.</p><ul class="findlist">${findList.map(x=>{const more=x.suggest.filter(s=>!x.links.some(l=>l.id===s.id&&l.batch===s.batch));return `<li><b class="num">${e(x.number)}</b><div><b class="id">${e(spacedValue(x.lead))}</b><p class="soft">${findMeta(x)}${x.state==='rejected'?'. Later said to be no scam':x.state==='open'?'. Later put back on the list':''}</p></div><div class="findlinks">${x.links.map(l=>`<span><b class="teal">Linked to ${e(l.id)}</b> <small>${e(l.by)}, ${ist(l.at)}</small>${can('decide')?' '+linkButton(x,l,false).replace('<button','<button class="plain"'):''}</span>`).join('')}${more.slice(0,3).map(s=>can('decide')?linkButton(x,s,true):`<span>Also in ${e(s.id)}</span>`).join('')}${more.length>3?`<small>and ${more.length-3} more</small>`:''}${!x.links.length&&!more.length?'<span class="soft">No complaint yet</span>':''}</div></li>`}).join('')}</ul></section>`
}
// Beside a complaint: a patrol saw this before the complaint came.
function foundBeforeHTML(r){
 const l=(findList||[]).filter(x=>findIn(x,r));if(!l.length)return ''
 return `<section class="moneyline"><h3>Found on patrol</h3>${l.map(x=>{const linked=findIn(x,r)==='linked';return `<p><b>${e(x.number)}</b> <span class="id">${e(spacedValue(x.lead))}</span><br><span class="soft">${findMeta(x)}</span></p>${can('decide')?`<p>${linked?'<b class="teal">Linked.</b> ':''}${linkButton(x,{id:r.id,batch:state.batchId},!linked)}</p>`:linked?'<p><b class="teal">Linked.</b></p>':''}`}).join('')}</section>`
}
document.addEventListener('click',async ev=>{
 const b=ev.target.closest('[data-find]');if(!b)return
 b.disabled=true;$('msg').textContent=''
 try{findList=await Api.linkFind(b.dataset.find,{id:b.dataset.id,batchId:b.dataset.batch,on:!!b.dataset.on});delete drawn.history;delete drawn.sites
  note(b.dataset.on?`${b.dataset.find} is linked to ${b.dataset.id}.`:'The link was taken back.')
  if($('finds'))$('finds').outerHTML=findsHTML();const r=view==='complaints'&&caseOf(state.selected);if(r&&$('caseFinds'))$('caseFinds').innerHTML=foundBeforeHTML(r)}catch(err){b.disabled=false;fail(err)}
})
