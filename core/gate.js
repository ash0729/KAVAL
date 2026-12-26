// Notice safety gate. Decides only whether a draft may be prepared, never whether it is lawful.
// The rank and ground lists are settings for police to approve, not legal advice.
(function(root){
const K=root.Kaval
const SENIOR=['Deputy Inspector General','Inspector General','Additional Director General','Director General']
const RANKS=['Inspector','Deputy Superintendent','Superintendent',...SENIOR]
// Each reason with one plain sentence about the page, and the kinds of website it fits. Placeholder wording for the Wing to approve.
const REASONS=[
 ['Impersonation of a bank or company','The page presents itself as a bank or company that does not own this address, so that people trust it.',['bank','impersonation','support']],
 ['Cheating by a fake investment scheme','The page invites people to put money into an investment with promises that no honest adviser makes.',['investment']],
 ['Cheating by a fake job offer','The page offers work and asks people to pay before they are hired.',['job']],
 ['Sale of goods that do not exist','The page takes payment for goods. According to the complaint, they do not arrive.',['shop','payment']],
 ['Collection of OTP, PIN or card details','The page asks visitors for secrets, such as an OTP, a PIN or card details.',['phishing','social']],
 ['Impersonation of a government office','The page presents itself as a government office, although this address does not belong to one.',['government']],
 ['Cheating by a fake loan offer','The page offers a loan and asks for money or personal details first.',['loan']],
 ['Spreading a harmful app or file','The page offers an app file or a download outside the official app stores.',['malware']],
 ['Cheating through cryptocurrency','The page asks people to send cryptocurrency, which is very hard to get back.',['crypto']],
 ['Online betting or gambling','The page offers betting or gambling.',['betting']],
 ['Other online cheating','The page is used to cheat people in the way the complaint describes.',['fake','service','landing','illegal','other','suspicious']]
]
const GROUNDS=REASONS.map(r=>r[0]),groundFor=type=>REASONS.find(r=>r[2].includes(type))?.[0]||(type&&type!=='genuine'?'Other online cheating':'')
const noticeWords=(ground,kind)=>({heading:'Reason for the request under Section 79(3)(b)',text:[REASONS.find(r=>r[0]===ground)?.[1]||'',kind?`An officer confirmed it as: ${kind}.`:'','The service that carries the page is asked to remove it or to stop access to it, and to keep its records.'].filter(Boolean)})
const PLATFORMS=['t.me','telegram.me','wa.me','whatsapp.com','instagram.com','facebook.com','youtube.com','x.com','google.com','play.google.com']
const FRESH_HOURS=24
function parseTarget(url){
 const m=/^(https?):\/\/([^\/?#\s@]+)(\/[^\s]*)?$/i.exec(String(url||'').trim())
 return m?{host:m[2].toLowerCase().replace(/^www\./,'').replace(/:\d+$/,''),name:K.siteName(url),page:K.sharedPage(url),path:m[3]||''}:null
}
// draft: what the officer typed. facts: what KAVAL itself recorded (decision, capture, complaints).
function checkNotice(draft,facts){
 const items=[],item=(id,label,status,reason)=>items.push({id,label,status,reason}),t=parseTarget(draft.url),now=Date.parse(facts.now)
 const c=facts.capture,age=c?(now-Date.parse(c.at))/36e5:null
 item('decision','An officer has flagged the complaint',facts.decision==='Flagged'?'pass':'block',facts.decision==='Flagged'?'Flagged by '+(facts.decidedBy||'an officer')+'.':'Open the complaint, check the evidence and press Flag for review.')
 item('url','The exact web address is given',!t?'block':t.path?'pass':'block',!t?'Type the full address, starting with https://':t.path?'Points to one page: '+t.host+t.path:'This names a whole site. Give the exact page, such as https://'+t.host+'/login')
 const genuine=t&&!t.page&&(facts.watchlist||[]).find(w=>w.list==='genuine'&&(t.host===w.host||t.host.endsWith('.'+w.host)))
 const platform=t&&(t.page?t.page.service:K.sharedHosts().includes(K.bareHost(t.host))?t.host:PLATFORMS.find(p=>t.host===p||t.host.endsWith('.'+p))),wide=platform&&!t.page&&(t.path.length<2||K.sharedHosts().includes(K.bareHost(t.host)))
 item('innocent','No innocent site would be blocked',!t?'unknown':genuine||wide?'block':'pass',!t?'Needs the web address first.':genuine?t.host+' is the genuine site of '+genuine.name+'.':wide?platform+' is a shared platform used by many people.':t.page?`Only one ${t.page.word}. The rest of ${t.page.service} stays as it is.`:platform?'A single page on a shared platform.':'Not a listed genuine site or shared platform.')
 item('complaint','The address appears in the complaint',!t?'unknown':(facts.sites||[]).includes(t.name)?'pass':'block',!t?'Needs the web address first.':(facts.sites||[]).includes(t.name)?'Named in '+facts.complaintId+'.':t.name+' is not in '+(facts.complaintId||'the complaint')+'. Check for a typing mistake.')
 item('fresh','The site was checked in the last '+FRESH_HOURS+' hours',!c?'block':age>FRESH_HOURS||age<0?'block':'pass',!c?'Check the website again first. Press Check a website.':age>FRESH_HOURS?'The last check is '+Math.round(age)+' hours old. Run it again.':age<0?'The check has a time in the future. Run it again.':'Checked and saved with a fingerprint.')
 item('live','The site was still working when checked',!c?'unknown':c.live?'pass':'block',!c?'Unknown until the site is checked.':c.live?'It answered when checked.':'It did not answer. There may be nothing to take down.')
 // Added when KAVAL knows the whole picture of the site. A suggestion by the rules is never enough for a notice.
 if('site' in facts){
  const s=facts.site,done=s?.checked==='Confirmed',old=done&&s.stale?.length
  item('kind','An officer confirmed the kind of website',!t?'unknown':done&&!old?'pass':'block',!t?'Needs the web address first.':!s?'Check the website first. Then confirm what kind of site it is.':old?'The site changed after that answer: '+s.stale.join(', ')+'. Look again and confirm it.':done?`${s.kind}. Confirmed by ${s.by}.`:s.answer==='benign'?`${s.by} marked it as genuine.`:s.answer==='examine'?`${s.by} asked for a further look.`:s.answer==='rejected'?`${s.by} rejected the suggested kind. Choose the right one.`:`KAVAL suggests: ${s.suggested||'no kind'}. Open the website and confirm it, or choose another kind.`)
 }
 // Added when other sources are known. Callers that pass nothing get the ten checks they always had. The app and the page pass both, which makes twelve.
 if(Array.isArray(facts.disagreements)){
  const open=t?facts.disagreements.filter(d=>d.state!=='settled'&&d.level==='stop'&&d.subject.kind==='site'&&d.subject.value===t.name):[]
  item('sources','No source disagrees about this site',!t?'unknown':open.length?'block':'pass',!t?'Needs the web address first.':open.length?open[0].title+' '+open[0].reason+' Settle it on the Disagreements page.':'Nothing open about '+t.name+'.')
 }
 item('ground','A reason is chosen',GROUNDS.includes(draft.ground)?'pass':'block',GROUNDS.includes(draft.ground)?draft.ground:'Choose one from the list.')
 item('rank','The approving officer is senior enough',SENIOR.includes(draft.rank)?'pass':'block',SENIOR.includes(draft.rank)?draft.rank+'.':draft.rank?draft.rank+' is below Deputy Inspector General.':'Must be Deputy Inspector General or above.')
 const by=String(draft.reviewer||'').trim(),ok=String(draft.approver||'').trim()
 item('people','Two different people have checked it',by&&ok&&by.toLowerCase()!==ok.toLowerCase()?'pass':'block',!by||!ok?'Name the officer who reviewed it and the officer who approves it.':by.toLowerCase()===ok.toLowerCase()?'The reviewer and approver must be different people.':by+' reviewed. '+ok+' approves.')
 const ref=String(draft.reference||'').trim()
 item('reference','The approval has a file number',ref.length>=4?'pass':'block',ref.length>=4?ref:'Type the file or approval number.')
 return {ready:items.every(i=>i.status==='pass'),items}
}
// The same idea for a package that another police unit will read.
const PURPOSES=['Linked complaints in several districts','Request to check payment IDs','Request to check phone numbers','Warning about a new scam']
function checkPackage(draft,facts){
 const items=[],item=(id,label,ok,yes,no)=>items.push({id,label,status:ok?'pass':'block',reason:ok?yes:no}),n=facts.complaints||0,text=v=>String(v||'').trim(),s=(k,w)=>k+' '+w+(k===1?'':'s')
 item('subject','A linked group is chosen',n>0,s(n,'complaint')+' in it.','Choose a linked group first.')
 item('decision','Every complaint in it has been reviewed',n>0&&facts.waiting===0&&facts.flagged>0,facts.flagged+' flagged'+(facts.dismissed?', '+facts.dismissed+' dismissed and left out':'')+'.',!n?'Needs a group first.':facts.waiting?s(facts.waiting,'complaint')+' still '+(facts.waiting===1?'needs':'need')+' a decision.':'None of them is flagged, so there is nothing to share.')
 const open=(facts.disagreements||[]).filter(d=>d.state!=='settled'&&d.level==='stop')
 item('sources','No serious disagreement is open',Array.isArray(facts.disagreements)&&!open.length,'Smaller ones are listed inside the package.',Array.isArray(facts.disagreements)?open.length+' to settle: '+open.map(d=>d.subject.value).slice(0,3).join(', ')+'.':'Unknown. The other sources could not be read.')
 item('purpose','A purpose is chosen',PURPOSES.includes(draft.purpose),draft.purpose,'Choose why you are sharing it.')
 item('unit','The unit that will get it is named',text(draft.unit).length>=3,text(draft.unit),'Type the unit or office.')
 item('details',"The complainants' details are protected",draft.detail==='clues'||draft.detail==='hidden'||draft.detail==='full'&&text(draft.why).length>=10,draft.detail==='clues'?'Stories are left out. Only the clues go in.':draft.detail==='hidden'?'Phone numbers known to be their own are covered. Names typed in a story are not, so read it first.':'Full stories, because: '+text(draft.why),draft.detail==='full'?'Say why full stories are needed, in ten letters or more.':'Choose how much to include.')
 item('people','A second person will approve it',!!text(draft.maker)&&!!text(draft.approver)&&text(draft.maker).toLowerCase()!==text(draft.approver).toLowerCase(),text(draft.approver)+' will check it.',!text(draft.approver)?'Choose who approves it.':'The maker and the approver must be different people.')
 return {ready:items.every(i=>i.status==='pass'),items}
}
Object.assign(K,{checkPackage,PURPOSES,checkNotice,RANKS,GROUNDS,SENIOR,groundFor,noticeWords})
})(globalThis)
