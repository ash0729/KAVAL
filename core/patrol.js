// Patrol: reads a very long list of site names or posts, keeps what fits one category, and says which targets to look at first.
// It works on the words alone. Nothing here opens a site, and nothing here calls a site safe.
// Classic script, loaded after address.js. The same rules run in the page and in the KAVAL app.
(function(root){
const K=root.Kaval,MOST=1_000_000,LONG=2000,KEPT=200,SHOWN=20
// ---- What an officer can choose. Another category is one more block here, with its words and its tests. ----
const CATEGORIES={
 trading:{label:'Trading',ta:'வர்த்தகம்',about:'Fake brokers, share tips and investment groups',type:'investment',postKinds:['investment','market'],nameKinds:['investment','market'],also:['SEBI'],
  words:/\b(?:trad(?:e|es|er|ing)|invest(?:s|ed|ing|or|ors|ment|ments)?|(?<!\b(?:fresh|new|old|in|of|full|limited|more|ready|our) )stocks?(?! (?:clearance|arriv|avail|vand|today|irukk|is ready))|share (?:market|tips)|intraday|nifty|sensex|sebi|demat|brokers?|ipo|forex|crypto|bitcoin|mutual funds?|portfolio|profits?|returns|laabam|labam|mudhaleedu)\b|முதலீ|வர்த்தக|பங்குச்|பங்கு சந்தை|லாப/i,
  name:/trad(?:e(?!rs|mark)|ing)|invest|stock|demat|broker|nifty|sensex|sebi|forex|crypto|bitcoin|profit|wealth|capital|mutualfund|(?:^|[.\-\d])(?:fx|ipo|sip|funds?|shares?)(?=[.\-\d]|$)/,
  anchor:['Real brokers are on the SEBI list.','They collect money only on payment IDs that end in @valid and the name of the bank.'],
  strong:'A name such as SEBI or a known broker, together with an ordinary payment ID.'},
 banking:{label:'Banking',ta:'வங்கி',about:'Fake bank pages, KYC messages and card calls',type:'bank',postKinds:['bank'],nameKinds:['bank','payments'],also:[],
  words:/\b(?:banks?|banking|e?kyc|netbanking|atm|otp|cvv|upi pin|debit card|credit card|pan card|ifsc|account (?:is |will be |has been |was )?(?:blocked|suspended|frozen|closed))\b|வங்கி|கேஒய்சி|ஓடிபி|ஏடிஎம்/i,
  name:/bank|kyc|creditcard|debitcard|(?:^|[.\-\d])(?:atm|cards?|otp|pan|upi)(?=[.\-\d]|$)/,
  anchor:['Real banks use addresses that end in .bank.in.','Only banks approved by the Reserve Bank of India can own one.'],
  strong:'The name of a bank, together with a request for KYC, a PIN or an OTP on an address that is not the bank’s.'},
 // The next four use ordinary words such as "job" and "order". So a line must hold a word of the category to come in ("gate"),
 // and a contact that turns up often is not odd: shops, agents and employers write every day.
 loans:{label:'Loans',ta:'கடன்',about:'Loan apps, fees before a loan, and threats',real:'lender',wrong:'Most of them arrange loans for others.',type:'loan',gate:true,postKinds:['bank'],nameKinds:[],also:['Bajaj Finserv','Dhani','KreditBee','MoneyTap','Navi'],
  words:/\b(?:loans?|kadan|emi|cibil|credit score|lenders?|lending|borrow(?:ed|er|ers)?|repay(?:ment)?|disburs\w*|vatti|dues?|overdue|urgent money|need money)\b|கடன்|தவணை|வட்டி/i,
  name:/loan|kadan|cibil|lending|lender|(?:^|[.\-\d])(?:emi|udhaa?r|rupees?|cash|credit)(?=[.\-\d]|$)/,bait:[/loan|kadan|cash|rupee|credit/,/instant|quick|fast|easy|minute|min(?=[.\-]|$)|nocibil|without|approv|sanction|disburs|apk|urgent|sure/],
  far:[2,/\b(?:loans?|kadan|emi|apply|approved?|offer|disburs\w*)\b|கடன்/i,'offers a loan'],near:[2,/\b(?:approved?|sanction\w*|disburs\w*|fees?|charges?|deposit)\b|கட்டணம்/i],
  anchor:['The Reserve Bank of India publishes the list of loan apps that banks and finance companies use.','A real lender names the bank or finance company behind the loan, and usually takes its charges out of the loan itself.'],
  strong:'Money asked for before the loan is paid out.'},
 jobs:{label:'Jobs',ta:'வேலை',about:'Fake offers, easy tasks and work abroad',real:'employer',wrong:'Most of them run a job agency or a training centre.',type:'job',gate:true,postKinds:['job'],nameKinds:['job'],skip:['Indeed'],also:['TCS','Infosys','Wipro','Zoho','Cognizant','Accenture','HCL','Amazon','Flipkart','TNPSC','Indian Railways','Southern Railway','Air India','IndiGo','India Post','Chennai Metro'],
  words:/\b(?:jobs?|velai\w*|vacanc(?:y|ies)|recruit\w*|hiring|offer letter|interviews?|part.?time|full.?time|work from home|wfh|data entry|typing|resume|freshers?|salary|sambalam|staff (?:needed|wanted)|tasks?|shortlisted|appointment order|simple work|online work|posting|joining|packing work|ground staff|earn(?:ing)?|hr|onboarding|ratings?|helper (?:needed|wanted)|posts? (?:is |are )?(?:open|vacant|available)|work at home|crew)\b|வேலை|சம்பள|சம்பாதி|நேர்காணல்|பேக்கிங்/i,
  name:/jobs?(?=[.\-\d]|$)|jobs|velai|recruit|career|hiring|vacanc|offerletter|workfromhome|parttime|dataentry|naukri|typing/,bait:[/job|velai|recruit|career|hiring|vacanc|work|dataentry|data-entry|typing|naukri/,/earn|daily|easy|guarantee|sure|direct|offer-?letter|task|no-?interview|cash|income|likes?(?=[.\-]|$)/],
  far:[2,/\b(?:jobs?|hiring|recruit\w*|vacanc\w*|offer letter|selected|shortlisted|interview|apply|registration|careers?|hr|round|onboarding|background check)\b|வேலை/i,'speaks of a job'],near:[2,/\b(?:selected|shortlisted|offer letter|fees?|deposit|charges?)\b|கட்டணம்/i],
  anchor:['A real employer does not take money from the person it hires.','Tamil Nadu government posts are announced on tnpsc.gov.in. Agents for work abroad must be registered on emigrate.gov.in.'],
  strong:'Money asked for a job, an interview or an offer letter.'},
 shopping:{label:'Shopping',ta:'கடை',about:'Fake shops, parcel fees and prizes',real:'shop',wrong:'Most of them are small shops with big discounts.',type:'shopping',gate:true,postKinds:['shop','courier'],nameKinds:['shop','courier'],also:[],
  words:/\b(?:orders?|ordered|deliver(?:y|ed|ing)?|cod|sealed|auction\w*|helpline|money back|coupons?|speed post|shop(?:ping|s)?|sarees?|pudavai|sale|discount|off(?=\b[^.!?]{0,20}\b(?:today|sale|price|only))|parcels?|couriers?|packages?|shipment|consignment|refunds?|cashback|customer care|lucky draw|prizes?|gifts?|won|winner|selling|for sale|iphone|scratch card|giveaway|lottery|kbc|thallupadi)\b|\d\s?% off\b|ஆர்டர்|டெலிவரி|புடவை|சேலை|பார்சல்|தள்ளுபடி|பரிசு|குலுக்கல்|விற்பனை/i,
  name:/shop|store|(?:^|[.\-\d])(?:sales?|deals?|offers?|cart|gifts?)(?=[.\-\d]|$)|bazaa?r|discount|saree|pudavai|parcel|courier|redeliver|giveaway|lucky/,bait:[/shop|store|sale|deal|offer|cart|bazaa?r|parcel|courier|gift|iphone|draw/,/loot|flash|giveaway|lucky|winner|spin|jackpot|[89]\d-?(?:off|percent)|redeliver|customs|on-?hold|parcel-?(?:fee|pay|hold|release)/],
  far:[2,/\b(?:sale|offers?|discount|refund|customer care|helpline|won|winner|prize|gift|parcel|claim|coupon|voucher|lucky|anniversary|delivery)\b|\d\s?% off|தள்ளுபடி|பரிசு/i,'speaks of an offer, a refund or a parcel'],near:null,
  anchor:['A real shop gives its address and its GST number. Anyone can look the number up on gst.gov.in.','A real parcel company or shop never needs your card, a PIN or a QR code to give money back.'],
  strong:'A fee for a parcel, or a card and a code asked for to give a refund.'},
 bills:{label:'Bills and refunds',ta:'அரசு கட்டணம்',about:'Power bills, tax refunds, fines and schemes',real:'government notice',wrong:'Most of them help people with forms.',type:'bill',gate:true,postKinds:['government','insurance'],nameKinds:['government'],skip:['Reserve Bank of India','SEBI','National Cyber Crime Portal','Tamil Nadu Government','Tamil Nadu Police','GST Portal'],also:['Electricity Board','TNEB','TANGEDCO','TNPDCL','PM Kisan','FASTag','NHAI','RTO','EPF','Indane','Bharat Gas','HP Gas','Traffic Police'],
  words:/\b(?:electricity|eb|tneb|tangedco|tnpdcl|current (?:bill|cut)|power (?:cut|supply|connection|bill)|(?:gas|water) (?:bill|connection|subsidy|supply)|property tax|income tax|it (?:refund|return|department)|itr|tax refund|e?-?challan|traffic (?:fine|police)|fine|penalty|subsidy|scheme|yojana|pm kisan|kisan|pension|epfo?|pf|ration card|fastag|toll|aadhaa?r|government|govt|scholarship|driving licen[cs]e|vehicle|helmet|electric meter|solar|scooty|it department|corporation|lic|insurance policy)\b|மின்சார|மின் ?(?:கட்டண|இணைப்பு|வாரிய)|மானிய|அரசு|ஓய்வூதிய|உதவித்தொகை|அபராத|திட்ட|வரி|உரிமைத் ?தொகை|நலத்திட்ட/i,
  name:/electric|tneb|tangedco|tnpdcl|challan|income-?tax|tax-?refund|it-?refund|subsidy|yojana|kisan|scheme|fastag|ration|aadhaa?r|pension|epfo|(?:^|[.\-\d])(?:eb|epf|govt?|gst|pf)(?=[.\-\d]|$)/,bait:[/electric|(?:^|[.\-])eb-|tneb|tangedco|challan|tax|subsidy|yojana|kisan|scheme|fastag|ration|aadhaa?r|pension|epf|govt?/,/refund|claim|pay|update|verify|kyc|unblock|disconnect|free|apk|block/],
  far:[3,/\b(?:pay|payment|update|verify|claim|refund|regist\w*|apply|log ?in|link|click|fine|fee|download|unpaid|pending|re-?activate|kyc|bill)\b|செலுத்த|பதிவு|புதுப்பி/i,'asks for a step'],near:[2,/\b(?:disconnect\w*|cut(?: off)?|block\w*|suspend\w*|stop(?:ped|s)?|fine|penalty|arrest\w*|cancel\w*|expir\w*|refund|legal action|court|lapse[ds]?)\b|துண்டிக்க|நிறுத்த|அபராத|முடக்க/i],
  anchor:['Real government websites end in .gov.in or .nic.in. Tamil Nadu power bills are paid on tnpdcl.org or tnebnet.org.','An income tax refund goes to the bank account by itself. Nobody has to open a link to claim it.'],
  strong:'A government name on an address that does not belong to the government.'}
}
CATEGORIES.trading.real='broker';CATEGORIES.trading.wrong='Most of them teach or talk about share trading.'
CATEGORIES.banking.real='bank';CATEGORIES.banking.wrong='Most of them fill in bank forms for others.'
// ---- Telling a public warning from a scam that says "beware". A warning gives nobody a way to pay or reply. ----
const ADVICE=/\b(?:beware|be careful|never share|do not share|don'?t share|don'?t fall|police warning|fraud alert|awareness|sebi (?:warns|says|cautions)|rbi (?:warns|says|cautions)|cybercrime\.gov\.in|call 1930)\b|பகிர வேண்டாம்|பகிராதீர்கள்|ஜாக்கிரதை|எச்சரிக்கை/i
const ASKS=/\b(?:e?kyc|otp|pin|cvv|pan card|aadhaar|card (?:number|details)|password|verify|re-?activate|unblock)\b|கேஒய்சி|ஓடிபி|சரிபார்/i
const THREAT=/\b(?:account|card|net ?banking|yono|kyc)\b[^.!?]{0,40}\b(?:blocked|block|suspended|frozen|closed|deactivated|stop working|on hold|validity over|expir(?:ed|es|ing))\b|(?:கார்டு|கணக்கு|அட்டை)[^.!?]{0,30}(?:காலாவதி|முடக்க)|\bkyc\b[^.!?]{0,24}\b(?:expired?|pending|mudinji\w*)\b|\bblock aagum\b|கணக்கு[^.!?]{0,30}(?:முடக்க|மூடப்)|கேஒய்சி[^.!?]{0,20}(?:முடிந்த|காலாவதி)/i
// Something in a post that a person could pay, call or open. Used on every post, so it has to be quick.
const TOKEN=/(?<![\w.+-])[\w.+-]{2,64}@[a-z]{2,20}\b(?!\.[a-z])|(?<![\d.])(?:\+?91[ -]?|0)?[6-9]\d{4}[ -]?\d{5}(?!\d)|\bt\.me\/\w{5,32}|(?<![\w.])@[a-z]\w{4,31}|(?<![\w.-])[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63}){0,5}\.[a-z]{2,24}\b/gi
// More signs that only make sense inside one category. Each needs something to pay, call or open in the same post.
// id, weight, what to call it, the words, words that must also be there, what it means
const PERIOD='(?:daily|every (?:single )?day|per day|a day|weekly|every week|a week|monthly|every month|per month|a month|மாதம்|தினமும்|வாரம்)'
const MORE={
 trading:[
  ['tips',2,'Share tips from a private contact',/\b(?:intraday|ipo|stocks?|shares?|options?|trading|market|nifty)\b[^.!?]{0,40}\b(?:calls?|tips?|signals?|before listing)\b|\b(?:sure ?shot|jackpot)\b[^.!?]{0,30}\b(?:calls?|tips?|trades?)\b/i,null,'People who sell tips must be registered with SEBI.'],
  ['multiply',2,'Promises to multiply money',/\b(?:double|triple|irattippu|[2-9]x)\b[^.!?]{0,30}\b(?:days?|naal\w*|weeks?|hours?|months?)\b|\b(?:days?|naal\w*|weeks?|hours?)\b[^.!?]{0,20}\b(?:double|triple|irattippu|[2-9]x)\b|\bpanam (?:double|irattippu)\b|\b\d[\d,.]*\s*(?:k|lakhs?)?\s*(?:into|became|to)\s*\d[\d.,]*\s*(?:k|lakhs?|crores?)\b/i],
  ['steady',2,'Promises a fixed income',new RegExp(`(?<![\\p{L}\\p{N}])${PERIOD}[^.!?]{0,24}\\d[\\d,]{2,}|(?<!fees? )(?<!fees? rs )\\d[\\d,]{2,}\\s*${PERIOD}(?![\\p{L}\\p{N}])`,'iu'),/\b(?:earn\w*|income|take|get|confirm\w*|sure|payout|return)\b|வருமான|உறுதி|லாப/i],
  ['noloss',2,'Says nobody can lose',/\b(?:no|zero|without|never a) loss(?:es)?\b|நஷ்டம் இல்ல|loss (?:illa|varadhu)/i],
  ['special',2,'Offers secret or special access',/\binsider? (?:news|info\w*|tips?|trading)\b|\bbelow (?:the )?market price\b|\binstitutional (?:trading )?account\b|\b(?:ipo|allotment)\b[^.!?]{0,24}\b(?:quota|guaranteed|confirmed)\b/i],
  ['handle',2,'Wants to trade in someone else’s account',/\baccount (?:handling|management)\b|\bgive (?:me|us) (?:your |the )?(?:login|password|account)\b/i],
  ['pay-to-withdraw',3,'Pay more to get money out',/\b(?:withdraw\w*|balance|profit)\b[^!?]{0,60}\b(?:tax|fees?|charges?)\b[^!?]{0,60}\b(?:first|releas\w*|clear\w*|unlock\w*)\b|\b(?:clear|pay)\b[^!?]{0,40}\btax\b[^!?]{0,60}\b(?:first|releas\w*|unlock\w*|withdraw\w*)\b/i]],
 banking:[
  ['points',2,'Points or cash that run out',/\b(?:reward|card|bonus|credit card) points?\b[^.!?]{0,60}\b(?:expir\w*|laps\w*|ends?|today|tonight|redeem|claim|cash)\b|\bcashback\b[^.!?]{0,40}\b(?:waiting|claim|pending|expir\w*)\b/i],
  ['card-secret',2,'Asks for card numbers or a secret number',/\b(?:card number|atm pin|bank pin|your pin|enter (?:the |your )?pin|(?:3|three) digits)\b|ரகசிய எண்|கார்டு எண்/i],
  ['not-you',2,'Frightens with a payment you did not make',/\bif (?:this |it )?(?:was |is )?not (?:you|done by you)\b|\bneenga illana\b|நீங்கள் இல்லை என்றால்/i],
  ['no-papers',2,'A card or loan without any papers',/\b(?:no|without|bad) (?:income proof|cibil|documents?|papers?|salary slip)\b/i,/\b(?:fees?|charges?|pay|deposit)\b|கட்டணம்/i]]
}
// The four newer categories. not: words that take the sign away. sure: "not" just before it changes nothing. need: 'site' or 'money', when a phone number alone means little.
const PAYS=/\b(?:pay|send|first|before|advance|deposit|transfer|only then|katt\w*|anupp\w*|mudhal\w*|gpay|phonepe|upi)\b|@|அனுப்ப|செலுத்த|கட்டி|முதலில்/i,LOW='(?:rs\\.?|₹|rupees)\\s?'
const NEWER={
 loans:[
  {id:'loan-fee',w:3,label:'Wants money before the loan',re:/\b(?:processing|file|insurance|stamp|gst|advance|agreement|login|verification|noc|courier|security|clearance|tds|tax|legal)\b[^.!?]{0,14}\b(?:fees?|charges?|deposit|amount|duty)\b|\bcommission\b|\b(?:first|one|two|advance) emi\b[^.!?]{0,40}\b(?:pay|send|first|advance|katt\w*|now)\b|\b(?:pay|send|deposit|transfer|katt\w*|anupp\w*)\b[^!?]{0,60}\b(?:then|after|get|pinnadi|aprom|udane|before)\b[^.!?]{0,40}\b(?:loan|disburs\w*|credit\w*|release\w*|kadan)\b|(?:செயலாக்க|காப்பீட்டு|பதிவு|முன்)[^.!?]{0,4}(?:கட்டணம்|பணம்|தொகை)|முதலில்[^.!?]{0,24}\d[\d,]*[^.!?]{0,16}(?:கட்ட|அனுப்ப|செலுத்த)/i,also:PAYS,means:'A real lender usually takes its charges out of the loan.'},
  {id:'threat-borrower',w:3,sure:true,label:'Threatens a borrower',re:/\b(?:your|unga|ungal)\b[^.!?]{0,24}\b(?:photos?|contacts?|contact list|gallery|family|relatives|mother|father|sister|brother|wife|husband|office|friends|boss)\b[^.!?]{0,70}\b(?:receive|get|see|message|send|sent|shared?|post(?:ed)?|forward\w*|viral|call\w*|anupp\w*|know|go(?:es)? to|will go)\b|\b(?:send|post|share|forward|upload)\b[^.!?]{0,20}\b(?:your|unga) (?:photos?|pictures?|name)\b|\bmorph\w*\b|(?:புகைப்பட|போட்டோ)[^.!?]{0,60}(?:அனுப்ப|பகிர)/i,also:/\b(?:loan|emi|repay\w*|due|overdue|kadan|pay)\b|கடன்|தவணை/i,means:'No lender may do this. The borrower can report it.'},
  {id:'wants-papers',w:2,label:'Asks for ID cards or a selfie through a private contact',re:/\b(?:upload|send|share|anupp\w*)\b[^.!?]{0,34}\b(?:pan|aadhaa?r|selfie|passbook|signature|cheque)\b|\b(?:pan|aadhaa?r|selfie|passbook)\b[^.!?]{0,20}\b(?:upload|anupp\w*)\b/i},
  {id:'wants-contacts',w:2,label:'An app that wants contacts or photos',re:/\b(?:allow|give|grant|accept|permission|access)\b[^.!?]{0,40}\b(?:contacts?|gallery|photos|sms)\b/i},
  {id:'no-check',w:2,label:'A loan without any check',re:/\b(?:no|without|bad|low|zero|poor|any) (?:income proof|cibil|credit (?:score|check)|documents?|docs|papers?|paper work|salary slip|guarantor|verification)\b|\b(?:cibil|documents?|papers?|proof)\b[^.!?]{0,14}\b(?:illa\w*|venda\w*|thevai ?ill\w*|not (?:needed|required)|problem)\b|\b(?:aadhaa?r|pan|id)(?: card)? (?:alone|only|mattum|podhum|is enough)\b|(?:ஆவண|சிபில்)[^.!?]{0,18}(?:இல்லா|இல்லை|தேவையில்லை|வேண்டாம்)/i},
  {id:'quick-cash',w:1,label:'Money within minutes',re:/\b(?:in|within)\s*(?:just |only )?\d+\s*(?:min\w*|nimish\w*|hours?|sec\w*)\b|\b\d+ (?:nimisha\w*|mins?|minutes)\b|\binstant\b|\bsame day\b|நிமிட/i},
  {id:'low-rate',w:1,label:'Interest that is far too low',re:/\b[0-3](?:\.\d+)?\s*% (?:interest|vatti|rate|per year|a year|yearly|annual)\b|\b(?:zero|no|without) interest\b|\binterest free\b|வட்டி இல்லா|வட்டியில்லா/i}],
 jobs:[
  {id:'job-fee',w:3,label:'Takes money for a job',re:/\b(?:registration|joining|training|uniform|security|refundable|id ?card|laptop|interview|medical|visa|documents?|offer letter|processing|gate ?pass|application|kit|verification|token|background|test)\s*(?:kit\s*)?(?:fees?|deposit|charges?|amount|cost|advance|money)\b|\b(?:pay|buy)\b[^.!?]{0,20}\b(?:background check|medical|starter kit|kit|uniform|id card|training|material)\b|\b\d[\d,]* (?:deposit|advance|token)\b|\b(?:deposit|advance|token|mun ?panam)\b[^.!?]{0,8}\d|\b(?:pay|send|deposit|transfer|gpay)\s+(?:an? |the |only |just |us )?(?:small )?(?:advance|fee|rs\.?|₹|\d)[^!?]{0,90}\b(?:documents?|verification|offer|joining|join|interview|velai\w*|slot|seat|posting|jobs?|kit|id|task)\b|(?:rs\.?|₹)\s?[\d,]+[^.!?]{0,30}\b(?:katt\w*|anupp\w*)\b|(?:பதிவு|பயிற்சி|வைப்பு|முன்)[^.!?]{0,6}(?:கட்டணம்|தொகை|பணம்)/i,also:PAYS,means:'A real employer does not take money from the person it hires.'},
  {id:'easy-task',w:2,label:'Pays for likes, reviews or typing at home',re:/\b(?:lik(?:e|es|ing)|subscrib\w*|follow(?:ing)?|rat(?:e|ing|ings)|reviews?|captcha|copy.?paste|ad posting|watch(?:ing)? (?:videos?|ads?|reels)|(?:simple|online|prepaid|easy|small|daily) tasks?|sms sending|pen(?:cil)? packing)\b[^!?]{0,90}(?:(?:rs\.?|₹)\s?\d|\d (?:rupees|rs)\b|\bearn\w*|\bsalary\b|\bper (?:like|task|page|day)\b|\bdaily\b|\bsamb?p?athi\w*|\bpaid\b)|\b(?:earn\w*|made|got|paid)\b[^!?]{0,60}\b(?:liking|likes|reviews?|ratings?|subscrib\w*|(?:simple|online|easy|small) tasks?|watching)\b|\b(?:data entry|typing|form.?filling|packing)\b[^!?]{0,70}\b(?:from home|at home|home based|veetl\w*|veettil\w*)\b|\b(?:from home|at home|home based|veetl\w*|veettil\w*)\b[^!?]{0,70}\b(?:data entry|typing|form.?filling|packing)\b|(?:வீட்டிலிருந்த|வீட்டில் இருந்த)[^.!]{0,60}(?:டைப்பிங்|பேக்கிங்|சம்பாதி)/i},
  {id:'govt-job',w:3,label:'Sells a government job',re:/\b(?:govt|government|railways?|tnpsc|ssc|police|bank|airport|metro|eb|tneb|post office|collectorate|port|army|court|tnstc|vao|clerk|peon|constable|anganwadi|teacher|ration shop|group [124])\b[^.!?]{0,50}\b(?:jobs?|posting|velai|vacanc\w*|appointment|posts?)\b[^!?]{0,90}\b(?:guarantee\w*|100 ?%|confirm (?:job|posting|velai)|without (?:any )?exam|no exam|exam illa\w*|quota|source|(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten) lakhs?|direct appointment|(?:our|my|a) (?:contact|man|source|person) (?:in|at|inside)|influence|token|block (?:the|your) seat)\b|அரசு வேலை[^.!?]{0,70}(?:உறுதி|நேரடி|தேர்வு இல்ல|லட்சம்)/i,not:/\b(?:coaching|syllabus|study|test series|mock)\b/i,means:'Nobody can sell a government post.'},
  {id:'selected',w:2,label:'Says you were chosen for a job',re:/\b(?:you|your (?:cv|resume|profile|number|application)|ungal? (?:resume|profile))\b[^.!?]{0,50}\b(?:selected|shortlisted|approved|chosen|cleared|select aa\w*)\b/i},
  {id:'no-interview',w:2,label:'A job without an interview or an exam',re:/\b(?:no|without) (?:any )?(?:interview|exam|test)\b|\b(?:interview|exam|test) (?:illa\w*|venda\w*|not (?:needed|required))\b|\b(?:direct|spot) (?:joining|appointment|posting)\b|\bback ?door\b|(?:நேர்காணல்|தேர்வு)[^.!?]{0,8}(?:இல்லா|இல்லை|தேவையில்லை)/i},
  {id:'abroad',w:2,label:'Easy work abroad',re:/\b(?:singapore|dubai|thailand|bangkok|cambodia|myanmar|laos|vietnam|malaysia|canada|australia|new zealand|poland|qatar|kuwait|gulf|abroad|foreign)\b[^!?]{0,110}\b(?:free visa|visa free|tourist visa|visit visa|no (?:interview|experience|english|ielts|agent)|immediate\w*|data entry|typing|(?:customer|chat|crypto) (?:care|support|chat|process)|high salary|\d+ lakhs?|passport)\b|வெளிநாட்ட?[^.!?]{0,40}வேலை/i,not:/\b(?:rc|ra|licen[cs]e|regn?) (?:no|number)\b|emigrate/i,means:'An agent for work abroad must be registered on emigrate.gov.in.'},
  {id:'home-work',w:1,label:'Work from home through a private contact',re:/\b(?:work from home|wfh|part.?time (?:job|work|income|velai)|online (?:job|work|velai)|home based|veetl\w* irund\w*)\b|வீட்டிலிருந்தே/i},
  {id:'day-pay',w:1,label:'High pay counted by the day',re:/\b(?:earn\w*|samb?p?athi\w*|income|salary|get)\b[^.!?]{0,30}\d[\d,]{2,}[^.!?]{0,12}\b(?:daily|per day|a day|every day|per hour|weekly|a week)\b|\b(?:daily|per day|dh?inamum|thinamum)\b[^.!?]{0,24}\d[\d,]{2,}|(?:தினமும்|ஒரு நாளைக்கு)[^.!?]{0,20}\d[\d,]{2,}/i}],
 shopping:[
  {id:'parcel-fee',w:3,label:'Money or a link for a parcel',re:/\b(?:parcel|package|courier|delivery|shipment|consignment|speed post|india post|your (?:item|order))\b[^!?]{0,80}\b(?:(?:could not|couldn't|unable to|cannot) (?:be )?deliver\w*|held|on hold|stuck|customs?|undelivered|not delivered|wrong address|incomplete|failed|returned|re-?deliver\w*|re-?schedul\w*|pending|seized)\b[^!?]{0,90}(?:\b(?:pay|fees?|charges?|update|click|link|confirm|duty|re-?schedul\w*|rupees)\b|₹|\brs\b)|பார்சல்[^!?]{0,80}(?:கட்டணம்|செலுத்த|இணைப்பு|சுங்க)/i},
  {id:'refund-bait',w:3,label:'A refund that needs a card, a code or an app',re:/\b(?:refund|cashback|return amount|money back)\b[^!?]{0,80}\b(?:qr|scan|otp|card (?:number|details)|upi pin|enter (?:your )?pin|anydesk|quicksupport|approve|accept the request|screen shar\w*|(?:numbers?|digits) (?:on|of) (?:the |your )?card|1[26] (?:digits?|numbers?)|(?:small|support|our) app)\b|\b(?:helpline|support|care)\b[^!?]{0,80}\b(?:refund|money)\b[^!?]{0,30}\bapp\b/i,means:'Nobody needs a PIN or a QR code to receive money.'},
  {id:'fake-care',w:3,label:'A private number as customer care',re:/\b(?:customer care|customer support|helpline|toll.?free|care number|complaint number)\b/i,brand:true,phone:true,means:'The company gives its real number on its own website.'},
  {id:'prize',w:2,label:'A prize or a lucky draw',re:/\b(?:lucky (?:draw|winner|customer|number|coupon)|you(?:r number)?(?: have| has|'ve)? won|scratch (?:card|and win)|spin (?:and|to|the wheel)|free (?:iphone|gift|mobile|bike|gold|laptop|recharge)|giveaway|kbc|winner of|(?:gold(?: coin)?|silver|gift|iphone|mobile|scooter|bike) free|lucky \w+ (?:list|offer))\b|அதிர்ஷ்ட|குலுக்கல்|வென்றீர்|வென்றுள்ள|பரிசு (?:வென்|விழுந்)/i,also:/\b(?:claim|fees?|pay|tax|click|link|call|whatsapp|register|registration|charge\w*|send|open|only)\b|@|செலுத்த|அனுப்ப|அழைக்க|பதிவு/i},
  {id:'odd-seller',w:2,label:'A sale story that scams use',re:/\b(?:army|military|crpf|bsf|cisf|navy|air ?force|ips|ias) (?:officer|man|person|transfer|posting|jawan)?\b[^!?]{0,130}\b(?:sell\w*|sale|transport|courier|deliver\w*)\b|\bcustoms (?:seized|auction|sale)\b|\b(?:seized|confiscated) (?:goods|phones|mobiles|gold|vehicles|bikes)\b|\bwarehouse (?:is )?clos\w*\b|\b(?:police|customs|court|bank) auction\b|\bauction (?:bikes?|cars?|vehicles?|phones?|gold)\b|\b(?:bill illa\w*|no bill|without bill)\b|\b(?:going abroad|moving abroad|got transfer\w*|transferred)\b[^!?]{0,60}\b(?:sell\w*|sale)\b/i},
  {id:'too-cheap',w:2,label:'A price that is far too low',re:new RegExp(`\\b[89]\\d\\s?%\\s*(?:off|discount|thallupadi|தள்ளுபடி)|\\b(?:iphone|macbook|laptop|ps5|play ?station|oneplus|samsung (?:galaxy|mobile|phone|tv)|activa|royal enfield|bullet|ktm|led tv|smart tv|fridge|washing machine)\\b[^!?₹]{0,40}?(?:${LOW}(?:\\d{2,3}|[1-6],?\\d{3})|\\b[1-6],\\d{3})(?![\\d,]*\\d)`,'i'),not:/\b(?:service|repair|rent|hire|covers?|case|screen|charger|emi|per month|cleaning|second.?hand|old|used|bag|stand)\b/i},
  {id:'no-cod',w:1,label:'Pay in full before anything is sent',re:/\b(?:no cod|cod (?:not|illa\w*|kidaiya\w*)|no cash on delivery|cash on delivery (?:not|is not|illa\w*)|full (?:payment|advance|amount)|advance (?:payment|only|first)|prepaid only|only (?:gpay|upi|online) payment|payment first|mudhalla panam)\b|முன்பணம்|முழு (?:பணம்|தொகை)/i}],
 bills:[
  {id:'power-cut',w:3,sure:true,label:'Says the power or the gas will be cut',re:/\b(?:electricity|power|current|eb|gas|water|service)\b[^.!?]{0,60}\b(?:disconnect\w*|cut(?: off)?|stop(?:s|ped)?|katt? (?:aag\w*|pann\w*)|nir[uh]*th\w*)\b|\bdisconnect\w*\b[^.!?]{0,40}\b(?:electricity|power|connection)\b|மின்[^.!?]{0,40}(?:துண்டிக்க|நிறுத்த)/i,also:/\b(?:bills?|unpaid|not updated|previous month|pending|your|unga\w*|dues?|overdue)\b|கட்டண|உங்கள்/i,not:/\b(?:maintenance|shutdown|parts of|areas|following|feeder|substation)\b|பராமரிப்பு/i,means:'The electricity office does not ask people to call a private number.'},
  {id:'gov-refund',w:3,label:'A government refund to claim',re:/\b(?:income tax|itr?|tax|gst|electricity|eb|epfo?|pf|gas|lic)\b[^.!?]{0,30}\b(?:refund|bonus|excess amount|maturity)\b[^!?]{0,110}\b(?:click|link|claim|verify|update|approve\w*|visit|submit|call|enter|fees?|pay)\b|(?:வரி|மின்)[^.!?]{0,30}திரும்ப[^!?]{0,90}(?:இணைப்பு|பதிவு|அழைக்க)/i},
  {id:'fine',w:3,sure:true,label:'A fine to pay through a link or a payment ID',re:/\b(?:e?-?challan|traffic (?:fine|violation)|over ?speed\w*|no helmet|signal jump\w*|unpaid toll|toll (?:due|pending|unpaid)|fine of|penalty of|without (?:a )?helmet|(?:caught|seen) (?:by|on) (?:the )?camera)\b|அபராத/i,also:/\b(?:pay|click|link|court|apk|download|licen[cs]e|within|settle|legal)\b|செலுத்த/i,need:'money'},
  {id:'scheme',w:2,label:'Free money from a government scheme',re:/\b(?:pm|cm|modi|govt|government|scheme|yojana|subsidy|thittam|scholarship|kisan|pension)\b[^!?]{0,90}\b(?:free (?:laptop|money|recharge|scooty|solar|ration|gas|house|mobile)|register (?:now|today|at|on)|apply (?:now|here|at|on)|claim|last date|credited|registration fee|application fee|every month)\b|(?:அரசு|திட்ட|தொகை)[^!?]{0,80}(?:இலவச|பதிவு செய்ய|உதவித்தொகை|வழங்க)/i,need:'money'},
  {id:'gov-site',w:2,label:'A bill, a tax or a scheme on an ordinary address',re:/\b(?:pay|settle|claim|confirm|verify|register|apply|update (?:your|the|aadhaa?r|kyc|bank))\b|செலுத்த|பதிவு செய்ய|புதுப்பிக்க/i,need:'site',means:'Real government websites end in .gov.in or .nic.in.'},
  {id:'card-stops',w:2,sure:true,label:'Says a tag, a card or a pension stops',re:/\b(?:fastag|epfo?|pf|gas (?:connection|subsidy)|ration card|aadhaa?r|driving licen[cs]e|pension|ration|rice|subsidy|supply|vehicle|kisan|lic(?: policy)?)\b[^!?]{0,70}\b(?:nir[uh]*th?th?\w*|seal(?:ed|ing)|block\w*|suspend\w*|expir\w*|de-?activat\w*|stop\w*|cancel\w*|lapse\w*|blacklist\w*)\b|(?:ஆதார்|ஓய்வூதிய|ரேஷன்)[^.!?]{0,60}(?:முடக்க|நிறுத்த|ரத்து)/i}]
}
for(const [id,l] of Object.entries(NEWER))MORE[id]=l
const PRIVATE={loans:['A loan post with a payment ID','speaks of a loan','A lender pays the borrower, not the other way round.'],jobs:['A job post with a payment ID','speaks of work','A real employer does not take money from the person it hires.'],bills:['Government money on an ordinary payment ID','speaks of a bill, a tax or a scheme','The government does not collect money on a private payment ID.']}
const DENIED=/\b(?:never|not|no|don'?t|zero|nil|without|free of)\b[^.!?]{0,24}$/i
const OTHER=[/\b(?:jobs?|recruitment|work from home|velai|hiring)\b|வேலை/i,/\b(?:order|sarees?|delivery|shop|pudavai)\b|புடவை|ஆர்டர்/i,/\b(?:loans?|kadan|emi)\b|கடன்/i,/\b(?:arrest|customs|warrant|cbi|narcotics)\b|கைது/i]
const BIT={investment:1,bank:2,job:4,shopping:8,loan:16,arrest:32,bill:64}
const COMMON_KINDS=3,OFTEN=5
// Letters that scammers swap: neithal-lnvest reads like neithal-invest.
const skeleton=s=>s.replace(/rn/g,'m').replace(/vv/g,'w').replace(/[i1|]/g,'l').replace(/0/g,'o').replace(/5/g,'s')
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),clean=s=>s.replace(/ \(invented\)$/,'')
const kindsOf=x=>{let n=0;for(;x;x&=x-1)n++;return n}
const hash=(s,h)=>{for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0}
// A copy that does not keep the whole file in memory behind it.
const own=s=>JSON.parse(JSON.stringify(s))
const short=(s,n=60)=>s.length>n?s.slice(0,n-1)+'…':s,spaced=v=>String(v).replace(/^\+91(\d{5})(\d{5})$/,'+91 $1 $2')

function prepare(id){
 const c=CATEGORIES[id];if(!Object.hasOwn(CATEGORIES,id))throw Error('Choose a category from the list.')
 if(c.ready)return c
 const brands=K.brands(),of=kinds=>brands.filter(b=>kinds.includes(b.kind)&&!c.skip?.includes(b.name)),names=[...of(c.postKinds).flatMap(b=>[clean(b.name),...b.also]),...c.also].filter(n=>n.length>2)
 const labels=new Set(of(c.nameKinds).flatMap(b=>[...b.hosts.map(h=>K.registered(h).split('.')[0]),...[clean(b.name),...b.also].map(n=>n.toLowerCase().replace(/[^a-z0-9]/g,''))])),long=[...labels].filter(l=>l.length>5),brief=[...labels].filter(l=>l.length>2&&l.length<=5)
 c.named=new RegExp(`(?<![\\p{L}\\p{N}])(?:${names.sort((a,b)=>b.length-a.length).map(esc).join('|')})(?![\\p{L}\\p{N}])`,'iu')
 c.brandName=!labels.size?/(?!)/:new RegExp(`${long.map(l=>esc(skeleton(l))).join('|')}|(?:^|[.\\-])(?:${brief.map(l=>esc(skeleton(l))).join('|')})(?=[.\\-]|$)`)
 c.copied=long.filter(l=>l.length>7).map(l=>({label:l,like:skeleton(l)})).sort((a,b)=>b.label.length-a.label.length)
 c.others=c.gate?[['investment',CATEGORIES.trading.words],['bank',CATEGORIES.banking.words]]:[]
 return c.ready=true,c
}
// One line that holds a site name and nothing else, as in a list of new sites.
function asName(t){
 if(t.length>300||/\s/.test(t))return ''
 const m=/^(?:https?:\/\/)?(?:\*\.)?((?:[\p{L}\p{N}](?:[\p{L}\p{N}-]{0,61}[\p{L}\p{N}])?\.)+[\p{L}][\p{L}\p{N}-]{1,62})\.?(?::\d{1,5})?(?:[\/?#]\S*)?$/iu.exec(t)
 return m?m[1].toLowerCase().replace(/^www\./,''):''
}
const keyOfToken=t=>{
 const s=t.toLowerCase();if(s[0]==='@')return 'telegram|'+s
 if(s.startsWith('t.me/'))return 'telegram|@'+s.slice(5)
 if(s.includes('@'))return 'payment|'+s
 if(/^[+\d]/.test(s)&&!/[a-z]/.test(s))return 'phone|+91'+s.replace(/\D/g,'').slice(-10)
 return 'site|'+K.registered(s.replace(/^www\./,''))
}
// Payment IDs, phones and sites from the complaints. A value that turns up in three kinds of scam is a common service and proves nothing.
function knownClues(results){
 const all=new Map
 for(const r of results||[])for(const k of K.keysOf(r).strong){
  const key=k.type+'|'+(k.type==='site'?K.registered(k.value):k.value);if(k.type==='site'&&(k.value.includes('/')||K.inspectAddress(k.value).owner))continue
  const x=all.get(key)||all.set(key,{ids:[],types:[]}).get(key);if(!x.ids.includes(r.id))x.ids.push(r.id);const t=r.type?.id||K.scamType(r.story).id;if(t!=='unknown'&&!x.types.includes(t))x.types.push(t)
 }
 return [...all].filter(([,x])=>x.types.length<COMMON_KINDS)
}

// ---- Reading a file in pieces ----
// A text file has one name or post on each line. A table (CSV) has a heading row, and KAVAL picks the column with the words.
const TEXTS=/^(?:text|posts?|story|messages?|content|caption|body|tweet|comment|description|what happened|full text|செய்தி|பதிவு)$/i,SITES=/^(?:urls?|links?|domains?|domain name|sites?|websites?|host|hostname|common name|address)$/i
function patrolReader(file,on){
 let mode='',buf='',cells=[],cell='',quoted=false,after=false,row=0,cols=null,first=[],mark=',',full=false,broken=0,seen=0
 const info={column:'',more:false,warning:''}
 const give=t=>{if(!full&&on(t)===false){full=true;info.more=true}}
 function choose(){
  const head=first[0]||[],a=head.findIndex(h=>TEXTS.test(h.trim())),b=head.findIndex(h=>SITES.test(h.trim()))
  if(a>=0||b>=0){cols=[a,b].filter(i=>i>=0);info.column=cols.map(i=>head[i].trim()).join(' and ');first.shift()}
  else{const size=[];for(const r of first)r.forEach((x,i)=>size[i]=(size[i]||0)+x.length);cols=[size.indexOf(Math.max(...size,0))];info.column=first.length>1||head.length>1?'column '+(cols[0]+1):''}
  for(const r of first)give(cols.map(i=>r[i]||'').join(' ').trim());first=[]
 }
 function record(){
  cells.push(cell);cell='';after=false;const r=cells;cells=[];if(r.length===1&&!r[0].trim())return
  row++;if(cols)give(cols.length===1?(r[cols[0]]||''):cols.map(i=>r[i]||'').join(' '));else{first.push(r);if(first.length===21)choose()}
 }
 function table(s){
  for(let i=0;i<s.length;i++){
   const ch=s[i]
   if(quoted){const j=s.indexOf('"',i);if(j<0){cell+=s.slice(i);i=s.length}else{cell+=s.slice(i,j);i=j;quoted=false;after=true};if(cell.length>100000)throw Error(`Row ${row+1} opens a quote mark that never closes. Save the file as CSV again and try once more.`);continue}
   if(ch==='"'){if(after){cell+='"';quoted=true;after=false}else if(!cell.trim()){cell='';quoted=true}else cell+=ch;continue}
   if(ch===mark){cells.push(cell);cell='';after=false;continue}
   if(ch==='\n'){record();if(full)return;continue}
   if(ch==='\r')continue
   let j=i+1;while(j<s.length){const x=s.charCodeAt(j);if(x===10||x===13||x===34||s[j]===mark)break;j++}cell+=s.slice(i,j);i=j-1;after=false
  }
 }
 function start(){
  const line=buf.slice(0,buf.search(/\r?\n|$/)).replace(/^\uFEFF/,'');buf=buf.replace(/^\uFEFF/,'')
  if(buf.startsWith('PK')||/[\0-\x08]/.test(buf.slice(0,4000)))throw Error('This is not a text file. Save the list as CSV or as plain text first.')
  mark=line.includes('\t')?'\t':line.includes(',')||!line.includes(';')?',':';'
  mode=/\.(?:csv|tsv)$/i.test(file)||line.split(mark).some(h=>TEXTS.test(h.trim().replace(/^"|"$/g,''))||SITES.test(h.trim().replace(/^"|"$/g,'')))?'table':'lines'
 }
 function lines(){
  let at=0,j;while(!full&&(j=buf.indexOf('\n',at))>=0){const t=buf.slice(at,j).trim();if(t)give(t);at=j+1}
  buf=buf.slice(at);if(buf.length>1e6)throw Error('One line of this file is longer than a million letters. Put one name or post on each line.')
 }
 return {
  info,
  push(s){
   if(full)return false
   if(seen<200000){broken+=(s.match(/\uFFFD/g)||[]).length;seen+=s.length}
   buf+=s;if(!mode){if(buf.length<4096)return true;start()}
   if(mode==='table'){const t=buf;buf='';table(t);return !full}
   lines();return !full
  },
  end(){
   if(!mode&&buf)start()
   if(mode==='table'){if(!full){const t=buf;buf='';table(t);if(quoted)throw Error(`Row ${row+1} opens a quote mark that never closes. Save the file as CSV again and try once more.`);if(cell||cells.length)record()}if(!cols&&first.length)choose()}
   else{lines();if(buf.trim())give(buf.trim())}
   if(broken>20&&broken>seen/500)info.warning='Some letters could not be read. Save the file as UTF-8 and try again.'
   return info
  }
 }
}

// ---- One patrol ----
function patrol(id,options={}){
 const c=prepare(id),known=new Map(options.known||[]),w={...Object.fromEntries(K.SIGN_LIST.map(s=>[s.id,s.weight])),careful:2,...options.weights},SIZE=options.small||options.record?1<<18:1<<22,A=new Uint8Array(SIZE),B=new Uint8Array(SIZE),mine=BIT[c.type]
 const rows=[],keys=new Map,hosts=new Map,n={read:0,names:0,posts:0,fits:0,advice:0,warned:0}
 const mark=(k,bit)=>{A[hash(k,2166136261)&SIZE-1]|=bit;B[hash(k,84696351)&SIZE-1]|=bit},kinds=k=>A[hash(k,2166136261)&SIZE-1]&B[hash(k,84696351)&SIZE-1]
 function site(host){
  let x=hosts.get(host);if(x)return x
  const a=K.inspectAddress(host),add=[]
  if(a.ok)for(const s of a.signs)if(w[s.id])add.push({id:s.id,label:s.label,weight:w[s.id],reason:s.reason})
  // neithal-lnvest-vip: a real name with swapped letters and extra words around it.
  if(a.ok&&!a.owner&&!add.some(s=>s.id==='copycat'||s.id==='borrowed')&&w.copycat){const plain=a.shown.toLowerCase(),like=skeleton(plain),hit=c.copied.find(b=>like.includes(b.like)&&!plain.includes(b.label));if(hit)add.push({id:'copycat',label:'Copies a real name',weight:w.copycat,reason:`It reads like “${hit.label}”, but some letters are swapped.`})}
  x={host:a.ok?a.host:host,shown:a.ok?a.shown:host,owner:a.ok?a.owner:null,signs:a.ok&&!a.owner?add:[],skip:!a.ok||!!a.owner||a.signs.some(s=>s.id==='short'),reg:a.ok?a.registered:host}
  if(hosts.size<200000)hosts.set(host,x);return x
 }
 function keep(row){
  const i=rows.push(row)-1
  for(const k of row.keys){let x=keys.get(k);if(!x)keys.set(k,x=[]);if(x.at(-1)!==i)x.push(i)}
  row.signs.sort((a,b)=>b.weight-a.weight);row.hit=row.signs.reduce((s,x)=>s+x.weight,0)>=w.careful;if(row.hit)n.warned++;return row
 }
 // A name from the public record of certificates. It stands alone, so the stricter rules of names.js decide.
 const once=new Set,add0=host=>{
  n.names++
  const reg=K.registered(host),key='site|'+reg,signs=K.nameCase(id,host)?.signs||[];if(known.size)seenBefore([key],signs)
  if(!signs.length){if(c.name.test(host))n.fits++;return}
  n.fits++;if(once.has(host))return;if(once.size<200000)once.add(host)
  keep({n:n.read,name:true,text:own(short(host,300)),keys:[key],signs,sites:[own(host)],shape:/\d/.test(reg)?reg.replace(/\d+/g,'#'):'',found:[]})
 }
 const seenBefore=(ks,signs)=>{for(const k of ks){const x=known.get(k);if(x){const v=k.slice(k.indexOf('|')+1);signs.push({id:'known',label:'Already in a complaint',weight:3,reason:`${spaced(v)} is in ${x.ids.length===1?'complaint '+x.ids[0]:x.ids.length+' complaints, for example '+x.ids[0]}.`,ids:x.ids.slice(0,20)});return}}}
 function addName(host,t){
  n.names++
  const plain=/[^\x00-\x7f]|xn--/.test(host)?K.readable(host):host,key='site|'+K.registered(host)
  if(!c.name.test(plain)&&!c.brandName.test(skeleton(plain))&&!(known.size&&known.has(key)&&known.get(key).types.includes(c.type)))return
  n.fits++
  const s=site(host);if(s.owner)return
  const signs=[...s.signs]
  if(c.bait){const plainName=plain.replace(/\.[^.]+$/,''),a=c.bait[0].exec(plainName)?.[0],b=c.bait[1].exec(plainName)?.[0];if(a&&b&&a!==b)signs.push({id:'name-bait',label:'Words that scams put together',weight:2,reason:`It puts “${a.replace(/^[.\-]|[.\-]$/g,'')}” and “${b.replace(/^[.\-]|[.\-]$/g,'')}” in one name.`})}
  seenBefore([key],signs);if(!signs.length)return
  keep({n:n.read,name:true,text:own(short(t,300)),keys:s.skip?[]:[key],signs,sites:[s.host],shape:/\d/.test(s.reg)&&s.signs.some(x=>x.id==='borrowed'||x.id==='copycat')?s.reg.replace(/\d+/g,'#'):'',found:[]})
 }
 function addPost(t){
  n.posts++
  let ours=c.words.test(t)||!c.gate&&c.named.test(t)
  if(!ours){
   const got=t.match(TOKEN);if(!got)return
   let bit=0;for(let i=0;i<OTHER.length&&!bit;i++)if(OTHER[i].test(t))bit=4<<i
   for(const [k,re] of c.others)if(!bit&&re.test(t))bit=BIT[k]
   for(const x of got){const k=keyOfToken(x);if(bit)mark(k,bit);if(known.size&&known.get(k)?.types.includes(c.type))ours=true}
   if(!ours)return
  }
  const text=own(t),row={id:'',district:'',story:text,payee:'',contact:'',role:'unknown'};row.findings=K.extractFindings(row)
  const type=K.scamType(text).id,ks=[],sites=[]
  for(const k of K.keysOf(row).strong){if(k.type!=='site'){ks.push(k.type+'|'+k.value);continue}const s=site(k.value);sites.push(s);if(!s.skip)ks.push('site|'+s.reg)}
  if(BIT[type]&&!c.gate)for(const k of ks)mark(k,BIT[type])
  const signs=[];seenBefore(ks,signs)
  if(c.gate){
   // Ordinary words prove little here. A line about another kind of scam stays only when a sign of this category is in it too.
   const mine=type===c.type||signs.length>0||c.named.test(text)&&(c.far[1].test(text)||!!c.near?.[1].test(text))||MORE[id].some(s=>s.w>1&&s.re.test(text)&&!s.not?.test(text));for(const k of ks)if(mine||BIT[type])mark(k,mine?BIT[c.type]:BIT[type])
   if(!mine&&type!=='unknown')return
  }else if(type!=='unknown'&&type!==c.type&&!c.named.test(text)&&!signs.length)return
  n.fits++
  const bad=sites.filter(s=>!s.owner),advice=ADVICE.test(text)
  if(!ks.length&&!bad.length){if(advice)n.advice++;else if(K.warningSigns({...row,watchlist:null}).some(s=>s.id==='pay-to-withdraw'))keep({n:n.read,text,keys:[],signs:[wordSign('pay-to-withdraw',K.warningSigns({...row,watchlist:null}).find(s=>s.id==='pay-to-withdraw'))],sites:[],found:row.findings});return}
  const named=c.named.exec(text)?.[0],brand=named&&K.brandNamed(named),pay=ks.filter(k=>k.startsWith('payment|')).map(k=>k.slice(8)),phone=ks.find(k=>k.startsWith('phone|'))?.slice(6),chat=ks.find(k=>k.startsWith('telegram|'))?.slice(9),where=bad[0]?.shown||pay[0]||(phone?spaced(phone):chat||'a contact')
  if(c.type==='investment'&&named){const v=pay.find(v=>!/@valid[a-z]+$/.test(v));if(v)signs.push({id:'broker-money',label:'A broker’s name with an ordinary payment ID',weight:3,reason:`It names ${named} and asks for money on ${v}. SEBI brokers use IDs that end in @valid and the bank’s name.`})}
  if(c.type==='bank'){
   const asks=ASKS.exec(text)?.[0],threat=THREAT.exec(text)?.[0],real=brand?.hosts?.[0]
   if(named&&asks&&bad.length)signs.push({id:'bank-elsewhere',label:'A bank’s name on someone else’s address',weight:3,reason:`It names ${named} and says “${asks}”, but ${bad[0].shown} is not the bank’s address.${real?` The real one is ${real}.`:''}`})
   else if(named&&(asks||threat)&&where)signs.push({id:'bank-private',label:'A bank’s name with a private contact',weight:2,reason:`It names ${named} and says “${asks||threat}”, but it gives ${where}. The bank’s own number is on its own website.`})
   if(threat&&where)signs.push({id:'threat',label:'Says an account or card stops, and offers a way out',weight:2,reason:`It says “${short(threat)}” and then gives ${where}.`})
  }
  if(c.gate){
   const add=(sign,label,weight,reason,m)=>signs.push({id:sign,label,weight,reason,...(m?{start:m.index,end:m.index+m[0].length}:{})}),a=named&&c.far[1].exec(text),b=named&&c.near?.[1].exec(text)
   if(a&&bad.length)add('name-elsewhere','A known name on someone else’s address',c.far[0],`It names ${named} and ${c.far[2]}, but ${bad[0].shown} ${id==='bills'?'is not a government address':'does not belong to it'}.${brand?.hosts?.[0]?` The real one is ${brand.hosts[0]}.`:''}`)
   else if(b&&(pay.length||phone||chat))add('name-private','A known name with a private contact',c.near[0],`It names ${named} and says “${b[0]}”, but it gives ${pay[0]||(phone?spaced(phone):chat)}. The real contact is on the official website.`)
   for(const s of MORE[id]){
    const m=s.re.exec(text);if(!m||s.also&&!s.also.test(text)||s.not?.test(text)||s.brand&&!named||s.phone&&!phone||s.need==='money'&&!pay.length&&!bad.length||s.need==='site'&&(!bad.length||signs.some(x=>x.id==='name-elsewhere')))continue
    if(!s.sure&&!/^(?:no|without|zero|bad|low|poor|any)\b/i.test(m[0])&&DENIED.test(text.slice(Math.max(0,m.index-40),m.index)))continue
    add(s.id,s.label,s.w,`It says “${short(m[0],90)}” and gives ${s.phone?spaced(phone):where}.${s.means?' '+s.means:''}`,m)
   }
   const own=PRIVATE[id],odd=own&&pay.find(v=>!/@valid[a-z]+$/.test(v));if(odd)add('pays-private',own[0],2,`It ${own[1]} and gives the payment ID ${odd}. ${own[2]}`)
  }else for(const [sign,weight,label,re,also,means] of MORE[id]){const m=re.exec(text);if(!m||also&&!also.test(text)||sign==='tips'&&!phone&&!chat)continue;signs.push({id:sign,label,weight,reason:`It says “${short(m[0])}” and gives ${sign==='tips'?phone?spaced(phone):chat:where}.${means?' '+means:''}`,start:m.index,end:m.index+m[0].length})}
  for(const s of K.warningSigns({...row,watchlist:null})){if(c.gate&&s.id==='upfront-fee'&&(id==='loans'||id==='jobs')||s.id==='sebi-upi'&&signs.some(x=>x.id==='broker-money')||s.id==='asks-secret'&&signs.some(x=>x.id.startsWith('bank-')||x.id==='card-secret')||s.id==='pressure'&&signs.some(x=>x.id==='quick-cash'&&x.start<s.end&&s.start<x.end)||signs.some(x=>x.id===s.id))continue;const x=wordSign(s.id,s);if(x.weight)signs.push(x)}
  for(const s of bad)for(const x of s.signs)if(!signs.some(y=>y.id===x.id))signs.push({...x,reason:x.reason.includes(s.shown)?x.reason:`${s.shown}: ${x.reason}`})
  keep({n:n.read,text,keys:[...new Set(ks)],signs,sites:sites.filter(s=>!s.owner).map(s=>s.host),found:row.findings})
 }
 const wordSign=(id,s)=>({id,label:s.label,weight:w[id==='asks-secret'?'secret':id]??1,reason:s.reason.replace('The complaint says','It says'),start:s.start,end:s.end})
 return {
  add(text){
   if(options.record){n.read++;add0(text);return true}
   if(n.read>=MOST)return false
   n.read++;let t=text.length>LONG?text.slice(0,LONG):text;t=t.trim();if(!t)return true
   const host=t.length<=300&&asName(t);host?addName(host,t):addPost(t);return true
  },
  state:()=>({...n}),
  finish(more={}){return finish({c,id,rows,keys,kinds,n,mine,record:!!options.record,...more})}
 }
}

// ---- Rows that share a payment ID, a phone or a site are one target ----
function finish({c,id,rows,keys,kinds,n,members,record}){
 const up=rows.map((_,i)=>i),find=x=>{while(up[x]!==x)x=up[x]=up[up[x]];return x},common=new Map,shape=new Map
 for(const [k,list] of keys){if(kindsOf(kinds(k))>=COMMON_KINDS){common.set(k,list.length);continue}for(let j=1;j<list.length;j++){const a=find(list[0]),b=find(list[j]);if(a!==b)up[Math.max(a,b)]=Math.min(a,b)}}
 const groups=new Map;rows.forEach((r,i)=>{const g=find(i);let x=groups.get(g);if(!x)groups.set(g,x={rows:[],hit:false});x.rows.push(r);x.hit||=r.hit})
 // Names that differ only by a number share one line of the list. That is tidiness, not a claim that one person owns them.
 for(const [g,x] of groups){const s=x.rows[0].shape;if(!s||!x.rows.every(r=>r.name))continue;const y=shape.get(s);if(!y)shape.set(s,x);else{y.rows.push(...x.rows);y.alike=true;groups.delete(g)}}
 const targets=[]
 for(const g of groups.values()){
  if(!g.hit&&(c.gate||g.rows.length<OFTEN||g.rows.every(r=>r.name)))continue
  const signs=new Map,clues=new Map,sites=new Map,ids=new Set
  for(const r of g.rows){
   for(const s of r.signs){const x=signs.get(s.id);if(!x)signs.set(s.id,{id:s.id,label:s.label,weight:s.weight,reason:s.reason,rows:1});else x.rows++;for(const v of s.ids||[])ids.add(v)}
   for(const k of r.keys)clues.set(k,(clues.get(k)||0)+1);for(const h of new Set(r.sites))sites.set(h,(sites.get(h)||0)+1)
  }
  const list=[...clues].map(([k,m])=>({kind:k.slice(0,k.indexOf('|')),value:k.slice(k.indexOf('|')+1),rows:m,...(common.has(k)?{common:true}:{})})).sort((a,b)=>!!a.common-!!b.common||b.rows-a.rows||(a.value<b.value?-1:1)),web=[...sites].sort((a,b)=>b[1]-a[1]||(a[0]<b[0]?-1:1)).map(x=>x[0])
  if(!g.hit){const x=list.find(x=>!x.common&&x.rows>=OFTEN);if(!x)continue;signs.set('repeat',{id:'repeat',label:'The same contact again and again',weight:1,reason:`${spaced(x.value)} is in ${x.rows} posts about ${c.label.toLowerCase()}. The words themselves show no strong sign.`,rows:x.rows})}
  const best=[...signs.values()].sort((a,b)=>b.weight-a.weight||b.rows-a.rows),free=list.filter(x=>!x.common),level=g.hit?best[0].weight:1
  const site=free.find(x=>x.kind==='site'),lead=site?{kind:'site',value:record?site.value:web.find(h=>K.registered(h)===site.value)||site.value}:free[0]?{kind:free[0].kind,value:free[0].value}:web[0]?{kind:'site',value:web[0]}:list[0]?{kind:list[0].kind,value:list[0].value}:{kind:'words',value:short(g.rows[0].text,70)}
  const texts=new Set,examples=[];for(const r of [...g.rows].sort((a,b)=>b.signs.length-a.signs.length||a.n-b.n)){if(texts.has(r.text))continue;texts.add(r.text);examples.push(example(r));if(examples.length===5)break}
  const names=g.rows.filter(r=>r.name).length
  targets.push({id:'T-'+hash(lead.kind+'|'+lead.value,2166136261).toString(16).padStart(8,'0')+hash(lead.kind+'|'+lead.value,84696351).toString(16).padStart(8,'0'),lead,level,rows:g.rows.length,names,posts:g.rows.length-names,first:g.rows[0].n,signs:best,clues:list.slice(0,12),moreClues:Math.max(0,list.length-12),sites:web.slice(0,12),moreSites:Math.max(0,web.length-12),known:[...ids].slice(0,20),alike:!!g.alike,examples,...(members?{members:g.rows.map(r=>r.n)}:{})})
 }
 // The order is a plain rule: serious signs first, then how many rows belong together, then how many different reasons.
 // One owner can put hundreds of names on the public record, so there the number of reasons counts before the number of names.
 targets.sort(record?(a,b)=>b.level-a.level||b.signs.length-a.signs.length||b.rows-a.rows||(a.lead.value<b.lead.value?-1:1):(a,b)=>b.level-a.level||b.rows-a.rows||b.signs.length-a.signs.length||a.first-b.first)
 const most=record?200:KEPT // a whole day of the record holds more targets than a list of posts
 return {category:id,label:c.label,counts:{...n,targets:targets.length,serious:targets.filter(t=>t.level===3).length,warning:targets.filter(t=>t.level===2).length,hint:targets.filter(t=>t.level===1).length,waiting:Math.max(0,n.fits-n.advice-targets.reduce((s,t)=>s+t.rows,0)),shown:Math.min(SHOWN,targets.length),kept:Math.min(most,targets.length)},common:[...common].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([k,m])=>({kind:k.slice(0,k.indexOf('|')),value:k.slice(k.indexOf('|')+1),rows:m})),targets:members?targets:targets.slice(0,most)}
}
// A short piece of the post, with the places an officer should look at.
function example(r){
 const end=Math.min(r.text.length,400),marks=[]
 const add=(a,b,kind)=>{if(b<=end&&a>=0&&b>a&&!marks.some(m=>a<m.end&&b>m.start))marks.push({start:a,end:b,kind})}
 for(const f of r.found)if(f.kind!=='url'&&['observed','inferred'].includes(f.status))add(f.start,f.end,'clue')
 for(const s of r.signs)if(s.end)add(s.start,s.end,'words')
 return {n:r.n,text:r.text.slice(0,end)+(r.text.length>end?'…':''),marks:marks.sort((a,b)=>a.start-b.start)}
}
Object.assign(K,{patrol,patrolReader,knownClues,patrolKinds:()=>Object.entries(CATEGORIES).map(([id,c])=>({id,label:c.label,ta:c.ta,about:c.about,anchor:c.anchor,strong:c.strong,real:c.real,wrong:c.wrong})),PATROL_MOST:MOST,PATROL_SHOWN:SHOWN})
})(globalThis)
