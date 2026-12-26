// Tests for every kind of identifier the official brief names, and for pages on big shared services. Run with: node core/tests/identifiers.cjs
const test=require('node:test'),assert=require('node:assert/strict')
for(const f of ['engine','campaigns','address','clues','risk','gate','sources'])require('../'+f+'.js')
const K=globalThis.Kaval
let n=0
const row=(story,x={})=>({id:'T-'+ ++n,district:'Salem',language:'English',story,payee:'',contact:'',role:'unknown',...x})
const go=(...stories)=>K.review(stories.map(s=>row(s)),{demoWatchlist:true}),read=s=>go(s).results[0].findings,has=(s,kind,value,status='observed')=>{const f=read(s).find(f=>f.kind===kind&&f.value===value);assert.ok(f,`${kind} ${value} was not found in “${s}”. Found: ${read(s).map(f=>f.kind+' '+f.value).join(', ')}`);assert.equal(f.status,status);assert.ok(f.reason.length>10);return f}

// (b) of the brief, one line for each kind it lists.
for(const [name,story,kind,value,status] of [
 ['a website or URL','Pay at https://neithal-lnvest.example/login?x=1 now','url','https://neithal-lnvest.example/login?x=1'],
 ['a domain','He sent neithal-lnvest.example to me','domain','neithal-lnvest.example'],
 ['a site said in words','Site is neithal invest dot com avanga sonnanga','domain','invest.com','unknown'],
 ['a social profile address on X','See https://twitter.com/Fast_Profit/status/12','profile','x.com/fast_profit'],
 ['a YouTube channel','Watch youtube.com/@FastProfit today','profile','youtube.com/@fastprofit'],
 ['a LinkedIn page','HR is linkedin.com/in/Fake-HR','profile','linkedin.com/in/fake-hr'],
 ['a Snapchat name','Add snapchat.com/add/FakeHr','profile','snapchat.com/add/fakehr'],
 ['a ShareChat profile','https://sharechat.com/profile/Fast99','profile','sharechat.com/profile/fast99'],
 ['a Threads profile','https://www.threads.net/@fast.profit','profile','threads.net/@fast.profit'],
 ['a handle beside the word Twitter','Follow Twitter @FastProfit now','profile','x.com/fastprofit','inferred'],
 ['an Instagram handle','Instagram @fast.profit.official messaged me','instagram','@fast.profit.official','inferred'],
 ['an Instagram link','https://www.instagram.com/fast.profit/?hl=ta','instagram','@fast.profit'],
 ['a Facebook profile','https://facebook.com/profile.php?id=100012345678','facebook','facebook.com/profile.php?id=100012345678'],
 ['a Facebook page','https://m.facebook.com/Fast.Profit.Page','facebook','facebook.com/fast.profit.page'],
 ['a Telegram username','Telegram @neithal_vip added me','telegram','@neithal_vip','inferred'],
 ['a Telegram channel','Join https://t.me/neithal_vip','telegram','@neithal_vip'],
 ['a Telegram group','Join https://t.me/+AbCdEf12345','telegram','t.me/+AbCdEf12345'],
 ['a WhatsApp link','Chat at https://wa.me/919000001111','whatsapp','+919000001111'],
 ['a WhatsApp group','https://chat.whatsapp.com/AbCdEf123','whatsapp','chat.whatsapp.com/AbCdEf123'],
 ['a WhatsApp number','WhatsApp number 90000 01111 la message vandhuchu','whatsapp','+919000001111','inferred'],
 ['an email address','Mail came from help@fast-profit.xyz','email','help@fast-profit.xyz'],
 ['a phone number','Call from 90000 01111','phone','+919000001111'],
 ['a phone number in Tamil words','ஒன்பது பூஜ்யம் பூஜ்யம் பூஜ்யம் பூஜ்யம் ஒன்று ஒன்று ஒன்று ஒன்று ஒன்று','phone','+919000011111','unknown'],
 ['a payment ID','Paid raja.trade@ybl yesterday','upi','raja.trade@ybl'],
 ['a UPI payment link','Tap upi://pay?pa=Raja.Trade@ybl&pn=Raja&am=5000','paylink','upi://pay?pa=raja.trade@ybl'],
 ['a coded UPI payment link','Tap upi://pay?pn=Raja&pa=raja%40ybl','paylink','upi://pay?pa=raja@ybl'],
 ['a payment page link','Pay here https://rzp.io/l/AbCd123','paylink','rzp.io/l/AbCd123'],
 ['a payment page on a name','razorpay.me/@fastprofit','paylink','razorpay.me/@fastprofit'],
 ['a bank account','Sent to a/c 123456789012','account','123456789012'],
 ['a bank branch code','IFSC DEMB0001234 kudutharu','ifsc','DEMB0001234'],
 ['a coin wallet','Send USDT to 0x52908400098527886E0F7030069857D2E4169EE7','crypto','0x52908400098527886E0F7030069857D2E4169EE7'],
 ['a transaction number','UTR number 412345678901','utr','412345678901'],
 ['a NEFT transaction number','UTR: DEMAN22412345678 was sent','utr','DEMAN22412345678'],
 ['an internet address','Login came from 203.0.113.145','ip','203.0.113.145'],
 ['an app file','They sent Bank_Reward.apk on WhatsApp','app','Bank_Reward.apk'],
 ['a remote help number','AnyDesk code 123 456 789 kudutha','remote','123456789','unknown']
])test('reads '+name,()=>has(story,kind,value,status))

test('a coded payment link gives the payment ID too',()=>has('Tap upi://pay?pn=Raja&pa=raja%40ybl','upi','raja@ybl'))
test('every clue points at its exact words',()=>{
 const s='Paid raja@ybl, UTR 412345678901, IFSC DEMB0001234, from 203.0.113.145, app Reward.apk, link https://rzp.io/l/Ab12, x.com/fastprofit'
 for(const f of read(s)){assert.ok(f.start>=0&&f.end<=s.length&&f.end>f.start);if(['upi','utr','ifsc','ip','app'].includes(f.kind))assert.equal(s.slice(f.start,f.end),f.value)}
 assert.deepEqual([...new Set(read(s).map(f=>f.kind))].sort(),['app','ifsc','ip','paylink','profile','upi','url','utr'])
})
test('ordinary numbers and words are not taken for clues',()=>{
 for(const s of ['I paid on 12.12.2026 at 10.30.','Version 1.2.3.4 of the app','The order 123 456 789 came late','He took 412345678901 steps','My transaction was good','Installed AnyDesk and lost 5000'])assert.deepEqual(read(s).filter(f=>['utr','ip','ifsc','app','remote','paylink','profile'].includes(f.kind)),[],s)
})
test('a phone number after the word transaction is still a phone number',()=>assert.equal(read('Transaction problem, call 9000001111').find(f=>f.kind==='phone')?.value,'+919000001111'))

// Big services are genuine and prove nothing. Only the single page on them can join two complaints.
for(const [name,a,b] of [['Google Forms','https://forms.gle/AbC123','https://forms.gle/ZZZ999'],['Google Sites','https://sites.google.com/view/abc','https://sites.google.com/view/xyz'],['a short link','bit.ly/3xYzAb','bit.ly/9KKKab'],['a payment page','https://rzp.io/l/abcd','https://rzp.io/l/efgh'],['Instagram posts','https://instagram.com/reel/AAA111','https://instagram.com/reel/BBB222'],['YouTube videos','https://youtube.com/watch?v=aaaaaa1','https://youtube.com/watch?v=bbbbbb2'],['Play Store apps','https://play.google.com/store/apps/details?id=com.one.app','https://play.google.com/store/apps/details?id=com.two.app']]){
 test(name+': two different pages never join complaints',()=>assert.equal(go('A job page '+a+' took my money','Bank kyc page '+b+' took my card').campaigns.length,0))
 test(name+': the same page does',()=>{const c=go('A job page '+a+' took my money','He gave '+a+' for the job').campaigns;assert.equal(c.length,1);assert.equal(c[0].keys[0].type,'site');assert.equal(c[0].lead,K.siteName(a))})
}
test('a code in a short link keeps its capital letters, because they matter',()=>{assert.notEqual(K.siteName('https://bit.ly/AbC'),K.siteName('https://bit.ly/abc'));assert.equal(K.siteName('https://X.com/FAST'),K.siteName('https://twitter.com/fast'))})
test('the same transaction number joins two complaints, the same branch does not',()=>{assert.equal(go('UTR 412345678901 sent','My son sent UTR 412345678901').campaigns.length,1);assert.equal(go('IFSC DEMB0001234 for a job','IFSC DEMB0001234 for a loan').campaigns.length,0)})
test('one shared internet address is only a hint',()=>{const r=go('Login came from 203.0.113.145 at night.','Server 203.0.113.145 sent the bill.');assert.equal(r.campaigns.length,0);assert.equal(r.notJoined[0].kind,'one-weak')})

test('a page on a big service is never called the real site',()=>{
 for(const u of ['https://www.instagram.com/fast.profit/','https://facebook.com/groups/fastprofit','https://sites.google.com/view/abc','https://docs.google.com/forms/d/e/1FAIpQLSd/viewform','https://drive.google.com/file/d/AbCd/view','https://play.google.com/store/apps/details?id=com.fake.loan','https://x.com/fastprofit','https://youtu.be/abcdefg','https://t.me/neithal_vip','https://www.linkedin.com/in/fake-hr','https://forms.gle/AbC','https://rzp.io/i/abc','https://bit.ly/3xYz']){const j=K.judgeSite({url:u}),a=K.inspectAddress(u);assert.notEqual(j.verdict,'real',u);assert.equal(a.owner,null,u);assert.ok(a.page.key&&a.page.service,u);assert.equal(K.siteName('https://'+a.name),a.name,u+': the remembered name must lead back to the same page')}
})
test('the pages of the service itself stay genuine',()=>{for(const u of ['https://www.instagram.com/','https://www.instagram.com/accounts/login/','https://facebook.com/help','https://www.google.com/search?q=x','https://pay.google.com/x','https://sbi.bank.in/x','https://www.youtube.com/'])assert.equal(K.judgeSite({url:u}).verdict,'real',u)})
test('a page that borrows a bank’s name on a free service is a strong warning',()=>{const j=K.judgeSite({url:'https://sites.google.com/view/sbi-kyc-update'});assert.equal(j.verdict,'stop');assert.deepEqual(j.signs.map(s=>s.id).sort(),['bait','borrowed','free'])})
test('a page nobody could read stays unknown',()=>{
 const view=(text,x={})=>({ok:true,status:200,finalUrl:'https://www.instagram.com/accounts/login/?next=/fast.profit/',title:'Login • Instagram',text,asks:[],payments:[],hidden:[],...x}),v=view('Log in to continue. See photos and videos from your friends.')
 const j=K.judgeSite({url:'https://www.instagram.com/fast.profit/',views:{scanner:v,phone:v},result:{status:'same',flags:[],reasons:[]},certificate:{ok:true},age:{days:7000}});assert.equal(j.verdict,'unknown')
 const w=view('This account is private. Follow to see their photos and videos.',{finalUrl:'https://www.instagram.com/fast.profit/',title:'Instagram photos and videos'}),k=K.judgeSite({url:'https://www.instagram.com/fast.profit/',views:{scanner:w,phone:w},result:{status:'same',flags:[],reasons:[]},certificate:{ok:true},age:{days:7000}})
 assert.equal(k.verdict,'unknown');assert.ok(!k.signs.some(s=>s.id==='brand'),'a page on Instagram does not pretend to be Instagram')
})
test('a free page with its own password box is judged, not excused as a sign-in',()=>{
 const url='https://sites.google.com/view/sbi-kyc-update',v={ok:true,status:200,finalUrl:url,title:'SBI login',text:'Please log in to continue. Your account is suspended.',asks:[{kind:'password',label:'Password',name:''}],payments:[],hidden:[]},c={url,views:{scanner:v,phone:v},result:{status:'same',flags:[],reasons:[]},certificate:{ok:true}}
 assert.equal(K.behindDoor(c),false);const j=K.judgeSite(c);assert.equal(j.verdict,'stop');assert.ok(j.signs.some(s=>s.id==='password')&&j.signs.some(s=>s.id==='brand'))
 const w={...v,finalUrl:'https://accounts.google.com/signin',title:'Sign in',text:'Sign in to continue to Google Sites'};assert.equal(K.behindDoor({url,views:{phone:w}}),true)
})
test('names of sites go into the lists the app uses',()=>{const r=go('See sites.google.com/view/abc, neithal-lnvest.example and instagram.com/fast.profit and gmail abc@gmail.com').results[0];assert.deepEqual([r.sites,r.pages],[['neithal-lnvest.example','sites.google.com/view/abc'],['instagram.com/fast.profit']])})
test('what an officer types as a site keeps the page',()=>{assert.deepEqual(K.readClue('site','https://forms.gle/AbC'),{kind:'domain',value:'forms.gle/AbC'});assert.deepEqual(K.readClue('site','fast-profit.xyz/login'),{kind:'domain',value:'fast-profit.xyz'})})
