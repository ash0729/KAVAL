// What the details of one website add up to: how it takes money, which checks raised a warning, what kind of site it is,
// and where it was seen before. Classic script, loaded after gate.js and qr.js. No network here.
// The percentage says how many of the checks raised a warning, stronger ones counting more. It never measures guilt.
(function(root){
const K=root.Kaval
const PARTS={domain:'The name and the server',content:'What the page shows and asks',payment:'How it takes money',links:'Links to other cases'}
// ---- Every check. 0 = leave it out, 1 = small, 2 = medium, 3 = large. The Wing can change the numbers and add its own. ----
const CHECKS=[
 ['new-domain',3,'domain','Registered only recently'],['hidden-owner',1,'domain','Owner missing or hidden in the register'],['moving',2,'domain','Moves between hosting companies'],['bad-host',2,'domain','Shares a server with a listed site'],['shared-bad',2,'domain','Several suspicious sites on one server'],['lookalike',3,'domain','Copies or imitates a known name'],['listed',3,'domain','On a blacklist or list of reported sites'],['bad-certificate',2,'domain','Certificate broken or missing'],['dns-changes',1,'domain','Address records keep changing'],
 ['false-claims',1,'content','Claims an approval nobody confirmed'],['fake-identity',3,'content','Poses as a bank, company or office'],['unreal-offer',2,'content','Offer too good to be true'],['urgent-pay',2,'content','Rushes people to pay'],['asks-secret',3,'content','Asks for a card, PIN or OTP'],['fake-support',1,'content','Doubtful customer support contact'],['fake-login',3,'content','Fake login or card page'],['brand-mismatch',2,'content','Name on the page does not fit the address'],['redirects',2,'content','Sends visitors somewhere else'],['new-risky',2,'content','New site that already asks for money or secrets'],['matches-old',3,'content','Same text as a site known to be bad'],['two-faces',3,'content','Shows checkers a different page'],['ai-message',2,'content','Hidden message to AI checkers'],['app-file',2,'content','Offers an app file or download'],
 ['anonymous',2,'payment','Money cannot be traced to a person'],['personal-account',2,'payment','Pays into a personal account'],['third-party',2,'payment','Pays somebody else by name'],['upi-mismatch',1,'payment','Payment ID does not fit the business'],['many-ids',2,'payment','Several unrelated payment IDs'],['link-unknown',2,'payment','Payment link leads to an unknown site'],['odd-gateway',2,'payment','Payment company nobody knows'],['unapproved-gateway',3,'payment','Payment company marked as not approved'],['gateway-mismatch',2,'payment','Payment page was made for another site'],['pay-elsewhere',3,'payment','Payment happens on a different, doubtful site'],['crypto-only',3,'payment','Takes only cryptocurrency'],['gift-card',3,'payment','Wants gift cards or vouchers'],['qr-unnamed',1,'payment','QR code does not say who is paid'],['odd-method',2,'payment','Way of paying does not fit the business'],['ids-change',3,'payment','Payment ID was changed between checks'],['loose-details',2,'payment','Payment details typed on the page, no payment company'],
 ['complaints',2,'links','Named in complaints'],['internal',2,'links','Already handled by this office'],['near-blacklisted',2,'links','Tied to a listed site'],['near-bad-servers',2,'links','Uses parts of a listed site'],['like-known-scam',2,'links','Name close to a listed site'],['repeat-ids',3,'links','Same payment ID seen elsewhere']
].map(([id,weight,part,label])=>({id,weight,part,label}))
const LEVELS={medium:15,high:25,critical:45},LEVEL={low:'Low',medium:'Medium',high:'High',critical:'Critical',unknown:'Not known'}
const NOT_GUILT='This is the share of checks that raised a warning. It is not a measure of guilt.'
const plural=(n,one)=>n+' '+one+(n===1?'':'s'),few=(a,n=3)=>a.slice(0,n).join(', ')+(a.length>n?` and ${a.length-n} more`:'')
const sayDay=d=>new Date(String(d).slice(0,10)+'T00:00:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'})
// ---- The settings file. The same small format as the weights, plus four kinds of line the Wing can add. ----
const clean=s=>String(s||'').replace(/[|#\r\n]+/g,' ').replace(/\s+/g,' ').trim(),wordsOf=s=>[...new Set(String(s||'').split(',').map(w=>clean(w).toLowerCase()).filter(w=>w.length>2))].slice(0,30),hostsOf=s=>[...new Set(String(s||'').toLowerCase().split(/[\s,]+/).map(h=>h.replace(/^https?:\/\/|^www\.|\/.*$/g,'')).filter(h=>/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(h)))].slice(0,12)
const slug=s=>'own-'+(clean(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'')||'flag')
const firstRisk=()=>({weights:Object.fromEntries(CHECKS.map(c=>[c.id,c.weight])),levels:{...LEVELS},flags:[],types:[],gateways:[],barred:[]})
function riskText(s){
 s={...firstRisk(),...s};const w={...firstRisk().weights,...s.weights},l={...LEVELS,...s.levels}
 return '# KAVAL red flags. Change a number, then save.\n# 0 = leave it out, 1 = small, 2 = medium, 3 = large\n'+Object.entries(PARTS).map(([p,t])=>`\n# ${t}\n`+CHECKS.filter(c=>c.part===p).map(c=>`${(c.id+':').padEnd(21)}${w[c.id]}   # ${c.label}`).join('\n')).join('\n')
 +`\n\n# Risk levels, by the share of checks that raised a warning (percent)\n${'medium:'.padEnd(21)}${l.medium}\n${'high:'.padEnd(21)}${l.high}\n${'critical:'.padEnd(21)}${l.critical}\n\n# Your own red flags.          flag: name | strength | words, separated by commas\n${s.flags.map(f=>`flag: ${clean(f.name)} | ${f.weight} | ${f.words.map(clean).join(', ')}\n`).join('')}\n# Your own website types.      type: name | words, separated by commas\n${s.types.map(f=>`type: ${clean(f.name)} | ${f.words.map(clean).join(', ')}\n`).join('')}\n# Payment companies you have checked.   gateway: name | their sites\n${s.gateways.map(g=>`gateway: ${clean(g.name)} | ${g.hosts.join(' ')}\n`).join('')}\n# Payment companies that are not approved.   not approved: name | their sites\n${s.barred.map(g=>`not approved: ${clean(g.name)} | ${g.hosts.join(' ')}\n`).join('')}`
}
function parseRisk(text){
 const s=firstRisk(),wrong=[]
 String(text||'').replace(/^\uFEFF/,'').split(/\r?\n/).forEach((line,i)=>{
  const t=line.replace(/#.*/,'').trim();if(!t||t==='---')return
  const own=/^(flag|type|gateway|not approved)\s*:\s*(.+)$/i.exec(t),n=/^([a-z][a-z-]*)\s*:\s*(\d{1,3})$/.exec(t)
  if(own){
   const p=own[2].split('|').map(clean),k=own[1].toLowerCase(),name=(p[0]||'').slice(0,60);let ok=name.length>2
   if(k==='flag'){const words=wordsOf(p[2]);ok=ok&&p.length===3&&/^[0-3]$/.test(p[1])&&words.length>0&&s.flags.length<40&&!s.flags.some(f=>slug(f.name)===slug(name));if(ok)s.flags.push({name,weight:+p[1],words})}
   else if(k==='type'){const words=wordsOf(p[1]);ok=ok&&p.length===2&&words.length>0&&s.types.length<40;if(ok)s.types.push({name,words})}
   else{const hosts=hostsOf(p[1]);ok=ok&&p.length===2&&hosts.length>0&&s.gateways.length+s.barred.length<80;if(ok)s[k==='gateway'?'gateways':'barred'].push({name,hosts})}
   if(!ok)wrong.push(i+1);return
  }
  if(n&&Object.hasOwn(s.weights,n[1])&&+n[2]<=3)s.weights[n[1]]=+n[2];else if(n&&Object.hasOwn(LEVELS,n[1])&&+n[2]>=1&&+n[2]<=100)s.levels[n[1]]=+n[2];else wrong.push(i+1)
 })
 const l=s.levels;if(l.high<l.medium)l.high=l.medium;if(l.critical<l.high)l.critical=l.high
 return {...s,wrong}
}

// ---- What happened when the page was opened ----
const OUTCOME={ok:'Opened',captcha:'CAPTCHA or bot check',login:'Login required',private:'Private profile',suspended:'Account suspended',geo:'Blocked in this country',denied:'Access denied',timeout:'Took too long',expired:'Name expired or for sale',dns:'Name not found',file:'Gave a file, not a page',gone:'Page unavailable'}
function visitOutcome(v,about){
 const out=(id,why)=>({id,label:OUTCOME[id],why:why||''}),said=(v?.title||'')+'\n'+(v?.text||''),short=said.length<1500
 if(!v)return out('gone')
 if(!v.ok){const e=v.error||'';return out(/No site with this name/.test(e)?(about?.expired?'expired':'dns'):/too long/.test(e)?'timeout':/gave a file/.test(e)?'file':/turned the visit away/.test(e)?'denied':'gone',e)}
 if(short&&/captcha|verify(?:ing)? (?:that )?you are (?:a )?human|not a robot|checking your browser|just a moment/i.test(said))return out('captcha','KAVAL never tries to pass one.')
 if(v.status===451||short&&/not available in your (?:country|region|location)|blocked in your (?:country|region)|unavailable for legal reasons/i.test(said))return out('geo')
 if(short&&/(?:account|profile|page|channel|user|site|website) (?:has been |is |was )?(?:suspended|disabled|banned|terminated)|violat\w+ (?:our|the) (?:terms|rules)/i.test(said))return out('suspended')
 if(short&&/domain (?:name )?(?:has )?expired|domain (?:name )?(?:is|may be) for sale|buy this domain|parked (?:free|domain)|this domain is parked/i.test(said)||about?.expired)return out('expired')
 if(short&&/(?:this )?(?:account|profile|channel|group) is private|private (?:account|profile|group)/i.test(said))return out('private')
 if(v.status===401||short&&/(?:log|sign) ?in (?:to|is required to) (?:continue|see|view)|you must (?:log|sign) ?in|please (?:log|sign) ?in/i.test(said))return out('login')
 if([403,405,406,429].includes(v.status))return out('denied',`Error ${v.status}.`)
 if(v.status===408||v.status===504)return out('timeout',`Error ${v.status}.`)
 if(v.status>=400)return out('gone',`Error ${v.status}.`)
 return out('ok')
}

// ---- How it takes money ----
const MODES={upi:'UPI','upi-qr':'UPI QR code',bank:'Bank transfer',imps:'IMPS, NEFT or RTGS',netbank:'Net banking',card:'Card',gateway:'Payment company',wallet:'Wallet app',crypto:'Cryptocurrency',gift:'Gift card or voucher',link:'Payment link',qr:'Other QR code',foreign:'Money transfer from abroad',other:'Other'}
const GATEWAYS=`Razorpay|razorpay.com rzp.io razorpay.me
PayU|payu.in payumoney.com payubiz.in
Cashfree|cashfree.com cfre.in
CCAvenue|ccavenue.com
BillDesk|billdesk.com
Paytm|paytm.in paytm.com paytm.me
PhonePe|phonepe.com
Google Pay|pay.google.com
Amazon Pay|pay.amazon.in payments.amazon.in
Instamojo|instamojo.com imojo.in
Easebuzz|easebuzz.in
Pine Labs|pinelabs.com pluralonline.com
Juspay|juspay.in juspay.com
MobiKwik|mobikwik.com zaakpay.com
BharatPe|bharatpe.com
Worldline|worldline-solutions.com
SabPaisa|sabpaisa.in
SBI ePay|sbiepay.sbi sbiepay.com
Stripe|stripe.com stripe.network
PayPal|paypal.com paypalobjects.com
Square|squareup.com
Practice Pay (invented)|practice-pay.example`.split('\n').map(l=>{const [name,h]=l.split('|');return {name,hosts:h.split(' ')}})
const under=(host,list)=>list.find(g=>g.hosts.some(h=>host===h||host.endsWith('.'+h)))
const PERSONAL=new Set('ybl ibl axl okaxis okhdfcbank okicici oksbi paytm ptaxis ptyes pthdfc ptsbi apl yapl rapl waaxis waicici wasbi wahdfcbank upi ikwik freecharge jupiteraxis fam naviaxis superyes'.split(' '))
const COIN=[[/\b0x[a-fA-F0-9]{40}\b/g,'Ethereum or USDT'],[/\bT[1-9A-HJ-NP-Za-km-z]{33}\b/g,'USDT on Tron'],[/\bbc1[a-z0-9]{25,60}\b/g,'Bitcoin']]
const hostIn=u=>{try{return new URL(u).hostname.replace(/^www\./,'').toLowerCase()}catch{return ''}}
// Bank accounts and coin wallets written in any text. Used for pages and for complaints.
function moneyIds(text){
 const out=[],t=String(text||''),add=(kind,value,m,extra)=>{if(!out.some(x=>x.value===value))out.push({kind,value,start:m.index,end:m.index+m[0].length,...extra})}
 for(const [re,coin] of COIN)for(const m of t.matchAll(re))add('crypto',m[0],m,{coin})
 for(const m of t.matchAll(/\b[13][1-9A-HJ-NP-Za-km-z]{25,34}\b/g))if(/\d/.test(m[0])&&/[a-z]/.test(m[0])&&/[A-Z]/.test(m[0])&&/bitcoin|\bbtc\b/i.test(t))add('crypto',m[0],m,{coin:'Bitcoin'})
 for(const m of t.matchAll(/\b(?:a\/c|acct?|account|bank account)\.?\s*(?:no|number|num|#)?\.?\s*(?:is\s*)?[:=–-]?\s*(\d(?:[ -]?\d){8,17})(?!\d)/gi)){
  const n=m[1].replace(/\D/g,''),near=t.slice(m.index,m.index+m[0].length+90),code=/\b([A-Z]{4}0[A-Z0-9]{6})\b/.exec(near)?.[1]||''
  const at=m.index+m[0].length-m[1].length;out.push({kind:'account',value:n+(code?' '+code:''),start:at,end:at+m[1].length})
 }
 return out
}
function upiLink(text){
 const m=/^upi:\/\/pay\/?\?(.+)$/i.exec(String(text||'').trim());if(!m)return null
 const q=new URLSearchParams(m[1]),id=(q.get('pa')||'').trim().toLowerCase();return id?{id,name:(q.get('pn')||'').trim().slice(0,80),amount:(q.get('am')||'').slice(0,12)}:null
}
const NAMED=/(?:(?:[Aa]\/?[Cc]|[Aa]ccount|ACCOUNT)\s*(?:[Hh]older(?:'s)?\s*)?(?:[Nn]ame|NAME)|[Aa]ccount [Hh]older|[Bb]eneficiary(?:\s*[Nn]ame)?|[Pp]ayee(?:\s*[Nn]ame)?|in favou?r of|[Pp]ayable to|[Pp]aid to)\s*[:=–-]?\s*([A-Z][\p{L}.&']*(?:[ ][A-Z][\p{L}.&']*){0,4})/gu
function moneyOf(c,set){
 set||=firstRisk();const views=Object.values(c.views||{}).filter(v=>v?.ok),text=views.map(v=>(v.title||'')+'\n'+(v.text||'')).join('\n'),home=K.bareSite(c.host),page=K.sharedPage(c.host),end=hostIn(views[0]?.finalUrl)||home,mine=h=>!h||K.sameOwner(h,home)||K.sameOwner(h,end)
 const modes=new Map,mode=(id,how)=>{if(!modes.has(id))modes.set(id,{id,label:MODES[id],how})},upi=new Map,put=(id,from)=>{if(id&&!upi.has(id))upi.set(id,from)},names=[],named=(name,from)=>{if(name&&!names.some(n=>n.name.toLowerCase()===name.toLowerCase()))names.push({name,from})},links=[],codes=[],gates=new Map
 if(page?.what==='pay'){const g=under(home,GATEWAYS);gates.set(home,{host:home,name:g?.name||page.service,known:'yes'})}
 for(const v of views){
  for(const id of v.payments||[]){put(id,'text');mode('upi','Shows '+id)}
  for(const p of v.pays||[]){const u=upiLink(p.url);if(u){put(u.id,'link');named(u.name,'the payment link');mode('upi','A button opens a UPI app');continue}if(p.host&&!mine(p.host)&&!links.some(l=>l.url===p.url))links.push(p)}
  for(const q of v.qr||[]){
   if(codes.some(x=>x.says===q.says))continue;const u=upiLink(q.says),host=/^https?:/i.test(q.says||'')?hostIn(q.says):'',coin=moneyIds(q.says).find(x=>x.kind==='crypto')
   codes.push({says:(q.says||'').slice(0,300),shot:q.sha256||'',...(u?{id:u.id,name:u.name}:{})})
   if(u){put(u.id,'QR code');named(u.name,'the QR code');mode('upi-qr',`The QR code pays ${u.id}`)}else if(coin){mode('crypto','The QR code is a coin wallet')}else if(host){if(!mine(host))links.push({url:q.says.slice(0,300),host,text:'QR code'})}else mode('qr',q.says?'A QR code with other text':'There is a QR code that KAVAL could not read')
  }
  for(const a of v.asks||[])if(a.kind==='secret'&&/card|cvv|cvc|expir/i.test(a.label+' '+(a.name||'')))mode('card',`It has a box for “${a.label}”`)
  for(const [list,strong] of [[v.formsTo,1],[(v.pays||[]).map(p=>p.host),1],[v.frames,1],[v.scripts,0]])for(const h of list||[]){
   if(!h||gates.has(h)||mine(h))continue
   const bad=under(h,set.barred),ok=under(h,set.gateways)||under(h,GATEWAYS);if(bad)gates.set(h,{host:h,name:bad.name,known:'barred'});else if(ok)gates.set(h,{host:h,name:ok.name,known:'yes'});else if(strong&&/pay|gateway|checkout|upi|merchant|billing|(?:^|[.-])pg(?:[.-]|$)/i.test(h))gates.set(h,{host:h,name:'',known:'no'})
  }
 }
 const ids=moneyIds(text),accounts=[...new Set(ids.filter(x=>x.kind==='account').map(x=>x.value))],wallets=[...new Set([...ids.filter(x=>x.kind==='crypto').map(x=>x.value),...codes.flatMap(q=>moneyIds(q.says).filter(x=>x.kind==='crypto').map(x=>x.value))])],say=(re,t=text)=>re.exec(t)?.[0].replace(/\s+/g,' ').slice(0,90)
 for(const m of text.matchAll(NAMED))named(m[1].trim(),'the page')
 if(accounts.length)mode('bank','Shows a bank account number');else if(/\b[A-Z]{4}0[A-Z0-9]{6}\b/.test(text)&&/ifsc|branch|account/i.test(text))mode('bank','Shows a bank branch code')
 let s;if(s=say(/\b(?:IMPS|NEFT|RTGS)\b/))mode('imps','Mentions '+s)
 if(s=say(/(?:pay|paid|payments?|accepts?|choose|select|using|via|through|by|methods?|options?|modes?)\b[^.!?]{0,80}?\b(?:net ?banking|internet banking)\b(?!\s*(?:password|login|user|pin|id)\b)|\b(?:net ?banking|internet banking)\b[^.!?\n]{0,30}?\b(?:payments?|checkout|transfers?)\b/i))mode('netbank',`Says “${s}”`)
 if(s=say(/(?:pay(?:ment)?s?|accept(?:s|ed)?)\b[^.!?\n]{0,40}\b(?:credit card|debit card|visa|mastercard|rupay)\b/i))mode('card',`Says “${s}”`)
 if(s=say(/\b(?:pay(?:ing|ment)?|send|using|via|through|by|on)\b[^.!?\n]{0,30}\b(?:paytm|phone ?pe|google pay|g ?pay|amazon pay|mobikwik|freecharge)\b/i))mode('wallet',`Says “${s}”`)
 if(wallets.length)mode('crypto','Shows a coin wallet address');else if(s=say(/(?:pay|deposit|send|transfer|recharge)[^.!?\n]{0,40}\b(?:usdt|bitcoin|btc|ethereum|eth|crypto\w*|trc-?20)\b/i))mode('crypto',`Says “${s}”`)
 if(s=say(/(?:pay|paid|send|share|scratch|give|enter)[^.!?\n]{0,50}\b(?:gift ?cards?|gift ?vouchers?|vouchers?|google play (?:card|code)s?|itunes cards?|steam cards?)\b/i))mode('gift',`Says “${s}”`)
 if(s=say(/\b(?:western union|moneygram|swift code|iban|paypal|wire transfer|perfect money|payeer)\b/i))mode('foreign','Mentions '+s)
 for(const l of links)if(under(l.host,set.gateways)||under(l.host,GATEWAYS))mode('link','A payment link to '+l.host);else mode('link','A payment link to an unknown site, '+l.host)
 const g=[...gates.values()];if(g.length)mode('gateway',g[0].known==='no'?'Uses '+g[0].host:'Uses '+g[0].name)
 return {seen:modes.size>0,modes:[...modes.values()],upi:[...upi].map(([id,from])=>({id,from})),accounts,wallets,names,links:links.slice(0,8),codes:codes.slice(0,6),gateways:g}
}

// ---- A short print of the words on a page, so two pages can be compared without keeping both ----
const hash=s=>{let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193)}return h>>>0},SEED=Array.from({length:48},(_,i)=>hash('kaval'+i)|1)
function printOf(text){
 const w=(String(text||'').toLowerCase().match(/[\p{L}\p{M}]{2,}/gu)||[]).slice(0,4000);if(w.length<15)return null
 const out=Array(48).fill(0xffffffff);for(let i=0;i+2<w.length;i++){const h=hash(w[i]+' '+w[i+1]+' '+w[i+2]);for(let j=0;j<48;j++){let v=Math.imul(h^SEED[j],0x9e3779b1);v=(v^v>>>15)>>>0;if(v<out[j])out[j]=v}}
 return out
}
const alike=(a,b)=>a&&b?a.filter((v,i)=>v===b[i]).length/a.length:null
// What is remembered about each check: enough to notice a change and to see what two sites share.
// Every page on Google Sites has Google's server and certificate. They say nothing about the page, so they are not kept.
function keyFacts(c,set){
 const m=moneyOf(c,set),p=c.views?.phone?.ok?c.views.phone:c.views?.scanner,b=c.about||{},own=!K.sharedPage(c.host),home=K.bareSite(c.host),hosts=[...new Set(Object.values(c.views||{}).flatMap(v=>[...(v.linksTo||[]),...(v.frames||[]),...(v.scripts||[]),...(v.formsTo||[]),...(v.hops||[]).map(h=>hostIn(h.url))]))].filter(h=>h&&!K.sameOwner(h,home)).slice(0,60)
 return {host:c.host,at:c.at,id:c.id,live:!!c.live,outcome:visitOutcome(p,b).id,title:(p?.title||'').slice(0,120),end:p?.finalUrl&&K.siteName(p.finalUrl)||c.host,print:printOf(p?.text),ips:own&&b.ips||[],asn:own&&b.asn||'',network:own&&b.network||'',hosting:own&&(b.hosting||b.network)||'',country:own&&b.country||'',cdn:own&&b.cdn||'',ns:own?(b.ns||[]).slice().sort():[],mx:own?(b.mx||[]).slice().sort():[],registrar:own&&b.registrar||'',registrant:own&&b.registrant||'',on:own&&c.age?.on||'',cert:own&&b.cert?.sha256||'',certNames:own?(b.cert?.names||[]).slice(0,40):[],
  payments:m.upi.map(u=>u.id),accounts:m.accounts,wallets:m.wallets,gateways:m.gateways.map(g=>g.name||g.host),phones:[...new Set(Object.values(c.views||{}).flatMap(v=>v.phones||[]))].slice(0,8),hosts,verdict:c.judged?.verdict||'unknown',shot:p?.sha256||''}
}
// ---- What two sites share ----
const BIG_NS=/(?:^|\.)(?:cloudflare\.com|domaincontrol\.com|awsdns-\d+\.\w+(?:\.\w+)?|registrar-servers\.com|googledomains\.com|dns-parking\.com|hostinger\.\w+|bluehost\.\w+|hostgator\.\w+|name-services\.com|azure-dns\.\w+|nsone\.net|wixdns\.net|vercel-dns\.com|squarespacedns\.com|ui-dns\.\w+|bigrock\.in|orderbox-dns\.com|godaddy\.com)$/
const oneName=s=>String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim()
const both=(a,b)=>(a||[]).filter(x=>(b||[]).includes(x))
function shares(a,b){
 const out=[],add=(kind,label,value,strong=true)=>out.push({kind,label,value,strong})
 if(!a.cdn&&!b.cdn){const ip=both(a.ips,b.ips);if(ip.length)add('ip','Same server',ip[0])}
 // Where a site stood in an earlier check. A site behind a shared front is left out, because the address is not its own.
 const old=[...both(a.ips,b.was),...both(a.was,b.ips),...both(a.was,b.was)];if(old.length&&!out.length)add('oldip','Same server at an earlier time',old[0],false)
 if(a.cert&&a.cert===b.cert)add('cert','Same certificate',a.cert.slice(0,16)+'…')
 else if(both(a.certNames,[b.host,'*.'+b.host]).length||both(b.certNames,[a.host,'*.'+a.host]).length)add('cert','One certificate names both',a.host+' and '+b.host)
 const ns=both(a.ns,b.ns);if(ns.length>1&&ns.length===Math.max(a.ns.length,b.ns.length))add('ns','Same name servers',ns.slice(0,2).join(', '),!BIG_NS.test(ns[0])&&[a.host,b.host].some(h=>ns.every(n=>K.sameOwner(n,K.bareSite(h))))) // a hosting company gives all its customers the same ones, so alone they prove little
 const id=[...both(a.payments,b.payments),...both(a.accounts,b.accounts),...both(a.wallets,b.wallets)];if(id.length)add('pay','Same payment ID',id[0])
 const ph=both(a.phones,b.phones);if(ph.length)add('phone','Same phone number',ph[0])
 if(a.end===b.host||b.end===a.host)add('sent','One sends people to the other',(a.end===b.host?a.host:b.host)+' to '+(a.end===b.host?b.host:a.host))
 else if(a.hosts?.includes(b.host)||b.hosts?.includes(a.host))add('points','One page links to the other',(a.hosts?.includes(b.host)?a.host:b.host)+' to '+(a.hosts?.includes(b.host)?b.host:a.host),false)
 const same=alike(a.print,b.print);if(same>=.6)add('page','Almost the same words',Math.round(same*100)+'% alike')
 if(a.registrar&&a.registrar===b.registrar&&a.on&&a.on===b.on)add('sameday','Same registrar on the same day',a.registrar+', '+sayDay(a.on),false)
 if(a.registrant&&b.registrant&&oneName(a.registrant)===oneName(b.registrant))add('owner','Same owner in the register',a.registrant,false)
 return out
}
// Genuine sites are left out, so an honest company is never drawn into a group.
// Two weaker clues join two sites. The same name servers, registration day, earlier server and owner count as one, because one seller of websites explains them all.
// cuts: pairs that an officer said do not belong together.
function siteLinks(list,cuts=[]){
 const off=new Map(cuts.map(c=>[[c.a,c.b].sort().join('|'),c])),apart=[]
 const s=list.filter(f=>f.verdict!=='real'&&!f.genuine),links=[],up=new Map(s.map(f=>[f.host,f.host])),find=x=>{while(up.get(x)!==x)x=up.get(x);return x}
 for(let i=0;i<s.length;i++)for(let j=i+1;j<s.length;j++){const why=shares(s[i],s[j]);if(!why.length)continue;const no=off.get([s[i].host,s[j].host].sort().join('|'));if(no){apart.push({...no,a:s[i].host,b:s[j].host,why});continue}const strong=why.some(w=>w.strong)||new Set(why.map(w=>['sameday','oldip','owner'].includes(w.kind)?'ns':w.kind)).size>1;links.push({a:s[i].host,b:s[j].host,why,strong});if(strong)up.set(find(s[i].host),find(s[j].host))}
 const sets=new Map();for(const f of s){const r=find(f.host);if(!sets.has(r))sets.set(r,[]);sets.get(r).push(f.host)}
 return {links,apart,clusters:[...sets.values()].filter(h=>h.length>1).map(h=>({hosts:h.sort(),why:[...new Set(links.filter(l=>h.includes(l.a)&&h.includes(l.b)).flatMap(l=>l.why.map(w=>w.label)))]})).sort((a,b)=>b.hosts.length-a.hosts.length)}
}
// ---- What changed since the last look ----
const shortList=a=>a.length?a.slice(0,4).join(', ')+(a.length>4?` and ${a.length-4} more`:''):'none'
function siteChanges(a,b,extra={}){
 const out=[],add=(id,label,from,to,big=true)=>out.push({id,label,from:String(from),to:String(to),big}),set=(id,label,x,y,big)=>{if(x?.length&&y?.length&&[...x].sort().join()!==[...y].sort().join())add(id,label,shortList(x),shortList(y),big)}
 if(a.live!==b.live)add('live',b.live?'The site is back':'The site stopped answering',OUTCOME[a.outcome]||'',OUTCOME[b.outcome]||'');else if(a.outcome!==b.outcome)add('live','It answers differently',OUTCOME[a.outcome],OUTCOME[b.outcome])
 if(a.live&&b.live){
  const ids=f=>[...f.payments,...f.accounts,...f.wallets];if(ids(a).sort().join()!==ids(b).sort().join())add('payment','Payment ID',shortList(ids(a)),shortList(ids(b)))
  if([...a.gateways].sort().join()!==[...b.gateways].sort().join())add('gateway','Payment company',shortList(a.gateways),shortList(b.gateways))
  if(a.end!==b.end)add('end','Where people end up',a.end,b.end)
  const same=alike(a.print,b.print);if(same!==null&&same<.6)add('content','Words on the page',a.title||'no title',`${b.title||'no title'} (${Math.round(same*100)}% the same)`);else if(a.title!==b.title)add('title','Title of the page',a.title||'none',b.title||'none',false)
  set('phone','Phone number on the page',a.phones,b.phones,false)
 }
 if(a.asn&&b.asn&&a.asn!==b.asn)add('hosting','Hosting company',a.hosting||a.asn,b.hosting||b.asn);else if(!(a.cdn&&a.cdn===b.cdn))set('ip','Server address',a.ips,b.ips,false)
 set('ns','Name servers',a.ns,b.ns,true);set('mx','Mail servers',a.mx,b.mx,false)
 if(a.cert&&b.cert&&a.cert!==b.cert)add('cert','Security certificate',a.cert.slice(0,12)+'…',b.cert.slice(0,12)+'…',false)
 if(a.registrar&&b.registrar&&a.registrar!==b.registrar)add('registrar','Registrar',a.registrar,b.registrar)
 if(extra.was!==undefined&&extra.was!==extra.now)add('list','Blacklist status',extra.was||'Not known',extra.now||'Not known')
 for(const h of extra.related||[])add('related','A new linked site was found','',h)
 return out
}
Object.assign(K,{RISK_CHECKS:CHECKS,RISK_PARTS:PARTS,RISK_LEVELS:LEVEL,NOT_GUILT,firstRisk,riskText,parseRisk,visitOutcome,OUTCOME,moneyIds,moneyOf,upiLink,printOf,alike,keyFacts,siteLinks,siteChanges,MODES,GATEWAYS,PERSONAL,riskTools:{NAMED,hostIn,under,few,plural,sayDay,slug,shares,wordsOf,hostsOf}})
})(globalThis)
