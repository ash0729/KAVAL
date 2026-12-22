// Notice safety gate. Decides only whether a draft may be prepared, never whether it is lawful.
// The rank and ground lists are settings for police to approve, not legal advice.
(function(root){
const K=root.Kaval
const SENIOR=['Deputy Inspector General','Inspector General','Additional Director General','Director General']
const RANKS=['Inspector','Deputy Superintendent','Superintendent',...SENIOR]
const GROUNDS=['Impersonation of a bank or company','Cheating by a fake investment scheme','Cheating by a fake job offer','Sale of goods that do not exist','Collection of OTP, PIN or card details']
const PLATFORMS=['t.me','telegram.me','wa.me','whatsapp.com','instagram.com','facebook.com','youtube.com','x.com','google.com','play.google.com']
const FRESH_HOURS=24
function parseTarget(url){
 const m=/^(https?):\/\/([^\/?#\s@]+)(\/[^\s]*)?$/i.exec(String(url||'').trim())
 return m?{host:m[2].toLowerCase().replace(/^www\./,'').replace(/:\d+$/,''),path:m[3]||''}:null
}
// draft: what the officer typed. facts: what KAVAL itself recorded (decision, capture, complaints).
function checkNotice(draft,facts){
 const items=[],item=(id,label,status,reason)=>items.push({id,label,status,reason}),t=parseTarget(draft.url),now=Date.parse(facts.now)
 const c=facts.capture,age=c?(now-Date.parse(c.at))/36e5:null
 item('decision','An officer has flagged the complaint',facts.decision==='Flagged'?'pass':'block',facts.decision==='Flagged'?'Flagged by '+(facts.decidedBy||'an officer')+'.':'Open the complaint, check the evidence and press Flag for review.')
 item('url','The exact web address is given',!t?'block':t.path?'pass':'block',!t?'Type the full address, starting with https://':t.path?'Points to one page: '+t.host+t.path:'This names a whole site. Give the exact page, such as https://'+t.host+'/login')
 const genuine=t&&(facts.watchlist||[]).find(w=>w.list==='genuine'&&(t.host===w.host||t.host.endsWith('.'+w.host)))
 const platform=t&&PLATFORMS.find(p=>t.host===p||t.host.endsWith('.'+p))
 item('innocent','No innocent site would be blocked',!t?'unknown':genuine||platform&&t.path.length<2?'block':'pass',!t?'Needs the web address first.':genuine?t.host+' is the genuine site of '+genuine.name+'.':platform&&t.path.length<2?platform+' is a shared platform used by many people.':platform?'A single page on a shared platform.':'Not a listed genuine site or shared platform.')
 item('complaint','The address appears in the complaint',!t?'unknown':(facts.sites||[]).includes(t.host)?'pass':'block',!t?'Needs the web address first.':(facts.sites||[]).includes(t.host)?'Named in '+facts.complaintId+'.':t.host+' is not in '+(facts.complaintId||'the complaint')+'. Check for a typing mistake.')
 item('fresh','The site was checked in the last '+FRESH_HOURS+' hours',!c?'block':age>FRESH_HOURS||age<0?'block':'pass',!c?'Run the site in the Site lab first.':age>FRESH_HOURS?'The last check is '+Math.round(age)+' hours old. Run it again.':age<0?'The check has a time in the future. Run it again.':'Checked and saved with a fingerprint.')
 item('live','The site was still working when checked',!c?'unknown':c.live?'pass':'block',!c?'Unknown until the site is checked.':c.live?'It answered when checked.':'It did not answer. There may be nothing to take down.')
 item('ground','A reason in law is chosen',GROUNDS.includes(draft.ground)?'pass':'block',GROUNDS.includes(draft.ground)?draft.ground:'Choose one from the list.')
 item('rank','The approving officer is senior enough',SENIOR.includes(draft.rank)?'pass':'block',SENIOR.includes(draft.rank)?draft.rank+'.':draft.rank?draft.rank+' is below Deputy Inspector General.':'Must be Deputy Inspector General or above.')
 const by=String(draft.reviewer||'').trim(),ok=String(draft.approver||'').trim()
 item('people','Two different people have checked it',by&&ok&&by.toLowerCase()!==ok.toLowerCase()?'pass':'block',!by||!ok?'Name the officer who reviewed it and the officer who approves it.':by.toLowerCase()===ok.toLowerCase()?'The reviewer and approver must be different people.':by+' reviewed. '+ok+' approves.')
 const ref=String(draft.reference||'').trim()
 item('reference','The approval has a file number',ref.length>=4?'pass':'block',ref.length>=4?ref:'Type the file or approval number.')
 return {ready:items.every(i=>i.status==='pass'),items}
}
Object.assign(K,{checkNotice,RANKS,GROUNDS,SENIOR})
})(globalThis)
