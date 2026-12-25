"""Makes the synthetic practice batches and their answer keys. Fixed seed: same output every time.
python qa/make_data.py   writes qa/demo.csv, qa/batch-30.csv, qa/batch-500.csv and matching .truth.json files,
the invented bank answers qa/sources/accounts.csv and statements.csv, and the page's copy of qa/sources in ui/sample.js.
Every name, number, site and payment ID is invented. Sites use the reserved .example ending."""
import csv,json,random
from datetime import date,timedelta
from pathlib import Path
OUT=Path(__file__).parent
END=date(2026,12,21)
DISTRICTS=['Chennai','Coimbatore','Madurai','Tiruchirappalli','Salem','Tirunelveli','Erode','Vellore','Thoothukudi','Thanjavur','Dindigul','Kancheepuram','Tiruppur','Cuddalore','Namakkal','Krishnagiri','Kanniyakumari','Villupuram','Tiruvallur','Chengalpattu','Karur','Theni','Virudhunagar','Sivaganga','Nagapattinam']
E,G,T='English','Tanglish','Tamil'
# Each campaign: identifiers it reuses, and stories with slots. {s}ite {u}pi {p}hone {g}telegram {a}mount {me} own number
GANGS={
'neithal':dict(site=['neithal-lnvest.example'],upi=['neithal.pay1@ybl','neithal.pay2@okaxis'],phone=['90000 01101','90000 01102'],tg=['neithal_vip_desk'],stories=[
 (E,'Added to a WhatsApp group by {p} promising 30% weekly profit. Registered at https://{s}/login and paid Rs {a} to {u}. To withdraw they want another tax payment.'),
 (E,'Saw an advertisement for {s}. The app showed my investment had doubled. When I tried to withdraw they asked for a release fee to {u}.'),
 (G,'{s} la trading panna sonnanga. Rs {a} {u} ku anuppinen. Ippo profit edukka innum fee katta solranga.'),
 (G,'WhatsApp number {p} la irundhu message vandhuchu. Investment ku double profit nu sonnanga. En number {me}. {u} ku panam potten.'),
 (T,'{s} என்ற தளத்தில் முதலீடு செய்தேன். {u} க்கு ₹{a} அனுப்பினேன். லாபம் எடுக்க மேலும் கட்டணம் கேட்கிறார்கள்.'),
 (T,'{p} என்ற எண்ணில் இருந்து அழைத்தார்கள். {s} தளத்தில் முதலீடு செய்ய சொன்னார்கள். எனது எண் {me}.'),
 (E,'Telegram channel @{g} posts trading tips and says it is a SEBI registered broker. I sent Rs {a} to {u} and was then blocked.')]),
'kurinji':dict(site=['kurinji-j0bs.example'],upi=['kurinji.hr@okicici'],phone=['90000 02201','90000 02202'],tg=['kurinji_hr_desk'],stories=[
 (E,'Recruiter from {s} offered a work from home job. Asked for a registration fee of Rs {a} to {u} before the offer letter.'),
 (E,'Got a call from {p} about an airport job. Paid the security deposit to {u}. No interview happened.'),
 (G,'Velai kidaikkum nu {p} la call vandhuchu. Joining fee Rs {a} {u} ku katta sonnanga. Offer letter varala.'),
 (T,'வேலை வாங்கித் தருவதாக {p} என்ற எண்ணில் இருந்து பேசினார்கள். {u} க்கு பதிவுக் கட்டணம் ₹{a} செலுத்தினேன்.'),
 (E,'Telegram @{g} shared a job link {s}. They said the last chance is today and asked for a processing fee.')]),
'marudham':dict(site=['marudham-bank-kyc.example'],upi=['marudham.verify@ibl'],phone=['90000 03301'],tg=[],stories=[
 (E,'SMS said my bank account will be blocked. The link https://{s}/verify asked for my card number and OTP. Money was debited to {u}.'),
 (E,'A caller from {p} said my KYC had expired and told me to open {s}. The real site marudham-bank.example says it never asks for a PIN.'),
 (G,'Bank la irundhu pesurom nu {p} call vandhuchu. OTP kettanga. {s} link anuppinanga.'),
 (T,'உங்கள் வங்கி கணக்கு முடக்கப்படும் என்று {s} இணைப்பை அனுப்பினார்கள். ஓடிபி கேட்டார்கள். ₹{a} போய்விட்டது.')]),
'kadan':dict(site=['kadan-now.example'],upi=['kadan.clear@axl'],phone=['90000 04401','90000 04402'],tg=[],stories=[
 (E,'Installed a loan app from {s}. After repaying the loan, {p} threatened to send edited photos to my contacts.'),
 (G,'Kadan app la Rs {a} vaanginen. Thirumba kattiyum {p} la irundhu miratturanga. {u} ku innum anuppa solranga.'),
 (T,'கடன் செயலியில் பணம் வாங்கினேன். {p} என்ற எண்ணில் இருந்து மிரட்டுகிறார்கள். {u} க்கு பணம் அனுப்ப சொல்கிறார்கள்.')]),
'mullai':dict(site=['mullai-sarees.example'],upi=['mullai.store@paytm'],phone=['90000 05501'],tg=[],stories=[
 (E,'Ordered a saree worth Rs {a} from {s}. Paid {u}. No delivery and the number {p} is switched off.'),
 (G,'{s} la pudavai order potten. {u} ku Rs {a} anuppinen. Delivery varala.'),
 (T,'{s} தளத்தில் சேலை ஆர்டர் செய்தேன். {u} க்கு ₹{a} செலுத்தினேன். பொருள் வரவில்லை.')])}
SINGLES=[
 (E,'A caller on a video call said he was a customs officer and that a warrant was issued. Paid Rs {a} to {u}.'),
 (E,'Bought a phone from an online listing. Sent Rs {a} to {u}. The product never came. Seller number {p}.'),
 (E,'Someone took my UPI PIN by calling as a delivery agent from {p}. Rs {a} is missing.'),
 (G,'Lottery la parisu vandhuchu nu {p} call panni {u} ku Rs {a} anuppa sonnanga.'),
 (G,'Loan tharom nu solli processing fee Rs {a} vaanginanga. {u} ku potten. Phone eduka maatenguranga.'),
 (T,'வீட்டு வாடகை முன்பணம் என்று {u} க்கு ₹{a} அனுப்பினேன். {p} எண் இப்போது வேலை செய்யவில்லை.'),
 (E,'Invested in a crypto scheme at {s}. The site has closed. I had sent Rs {a} to {u}.'),
 (E,'Paid a registration fee for a job in Singapore to {u}. The company at {s} does not answer.')]
def amount(r): return f'{r.choice([1,2,4,7,12,18,25,48])*1000+r.choice([0,0,499,999,250,770]):,}'
def build(n,seed,sizes):
    r=random.Random(seed);rows=[];truth={};serial=0
    def day(weight): # weight >0 leans to the latest week
        back=r.randrange(0,7) if r.random()<weight else r.randrange(7,14)
        return (END-timedelta(days=back)).isoformat()
    def add(gang,lang,story,payee,contact,role,when):
        nonlocal serial;serial+=1
        rows.append(dict(district=r.choice(DISTRICTS),language=lang,story=story,payee=payee,contact=contact,role=role,date=when,_gang=gang))
    own=lambda:f'9000{r.randrange(9)} {r.randrange(60000,99999)}'
    lean=dict(neithal=.78,kurinji=.5,marudham=.3,kadan=.55,mullai=.45)
    for gang,count in sizes.items():
        g=GANGS[gang]
        for i in range(count):
            lang,text=g['stories'][i%len(g['stories'])];u=r.choice(g['upi']);p=r.choice(g['phone'])
            story=text.format(s=r.choice(g['site']),u=u,p=p,g=(g['tg'] or [''])[0],a=amount(r),me=own())
            contact,role=('+91 '+p,'reported') if r.random()<.45 else ('','unknown')
            add(gang,lang,story,u if u in story and r.random()<.75 else '',contact,role,day(lean[gang]))
    traps=0
    while len(rows)<n:
        i=len(rows);lang,text=SINGLES[i%len(SINGLES)]
        story=text.format(s=f'site-{r.randrange(10**6):06d}.example',u=f'seller{r.randrange(10**6):06d}@{r.choice(["ybl","okaxis","paytm","ibl"])}',p=f'9000{r.randrange(9)} {r.randrange(10000,59999)}',a=amount(r))
        payee=contact='';role='unknown';traps+=1
        if traps%5==1: payee='paygate.collect@axl'          # one payment service used by unrelated scams
        elif traps%5==2: contact,role='1800 000 0000','support' # shared help line
        elif traps%5==3: contact,role='90000 01101','victim'    # a victim whose number matches a gang phone
        add(None,lang,story,payee,contact,role,day(.5))
    r.shuffle(rows)
    rows.sort(key=lambda x:x['date'])
    first=date(2026,12,8).isoformat()
    if rows[0]['date']!=first: rows[0]['date']=first
    for i,x in enumerate(rows,1):
        x['id']=f'TN-{i:03d}';truth[x['id']]=x.pop('_gang')
    return rows,truth
def write(name,rows,truth):
    with open(OUT/(name+'.csv'),'w',newline='',encoding='utf8') as f:
        w=csv.DictWriter(f,['id','district','language','story','payee','contact','role','date'],lineterminator='\n');w.writeheader();w.writerows(rows)
    (OUT/(name+'.truth.json')).write_text(json.dumps(truth,indent=1)+'\n',encoding='utf8',newline='\n')
rows,truth=build(62,7,dict(neithal=17,kurinji=9,marudham=7,kadan=6,mullai=5))
# One person wrote the payment ID in words. KAVAL reads it, but it joins nothing until an officer confirms it.
said=next(x for x in rows if x['id']=='TN-057');assert 'Loan tharom' in said['story'];said['story']='Loan tharom nu solli processing fee Rs 48,000 vaanginanga. kadan dot clear at axl ku potten. Phone eduka maatenguranga.';truth['TN-057']='kadan'
write('demo',rows,truth)
write('batch-30',*build(30,11,dict(neithal=6,kurinji=5,marudham=4)))
write('batch-500',*build(500,23,dict(neithal=90,kurinji=60,marudham=45,kadan=40,mullai=35)))

# ---- What invented banks answered about the practice complaints ----
# The bank codes DEMA, DEMB and DEMC belong to no bank, and no account number here was ever issued.
A,B,C=[('Practice Bank '+x,'DEM'+x) for x in 'ABC']
def acct(bank,branch,number): return dict(bank=bank[0],ifsc=bank[1]+'0'+branch,number=number)
SHARED,FIVE,CALLS=acct(A,'000214','9021004824821'),acct(B,'000377','5500731947306'),acct(C,'000102','3380016612245')
NEXT,THIRD=acct(C,'000340','3380022715520'),acct(A,'000911','9021007768043')
KIND={'person':'Savings account of one person','business':'Current account of a business','service':'Payment service account'}
LINKS=[('neithal.pay1@ybl',SHARED,'business','2026-11-18','2026-12-22'),('neithal.pay2@okaxis',SHARED,'business','2026-11-18','2026-12-22'),('seller999020@paytm',SHARED,'business','2026-11-18','2026-12-22'),('seller473312@ybl',SHARED,'business','2026-11-18','2026-12-22'),
 ('seller977801@ybl',FIVE,'person','2026-12-02','2026-12-22'),('seller918704@ibl',FIVE,'person','2026-12-02','2026-12-22'),('seller918265@okaxis',FIVE,'person','2026-12-02','2026-12-22'),('seller674118@okaxis',FIVE,'person','2026-12-02','2026-12-22'),('seller281707@ibl',FIVE,'person','2026-12-02','2026-12-22'),
 ('seller764763@okaxis',CALLS,'person','2026-12-05','2026-12-22'),('seller316618@okaxis',CALLS,'person','2026-12-05','2026-12-22'),
 ('kurinji.hr@okicici',acct(A,'000509','9021003351190'),'person','2026-10-02','2026-12-16'),('kurinji.hr@okicici',acct(C,'000118','3380019046634'),'person','2026-11-27','2026-12-20'),
 ('mullai.store@paytm',acct(B,'000212','5500418830958'),'business','2026-08-30','2026-12-15'),('paygate.collect@axl',acct(C,'000001','3380000000700'),'service','2025-02-11','2026-12-20')]
def statement(r,a,paid,extra,ids,ends):
    """paid: (day, amount, payment ID) from complaints. extra: people who paid and have not complained. Nearly all of it leaves the same day."""
    lines=[];n=0
    def add(when,way,amount,vpa,other,ifsc,how):
        nonlocal n;n+=1;lines.append((when,[a['number'],a['ifsc'],when,way,f'{amount}.00',vpa,other,ifsc,how,f'{when[2:4]}{when[5:7]}{when[8:10]}{a["number"][-2:]}{n:04d}']))
    coming=paid+[(d,r.choice([999,1499,2000,3500,4999,7500,9000,15000]),r.choice(ids)) for d in extra]
    for day in sorted({d for d,_,_ in coming}):
        t=8*60+r.randrange(100);total=0
        for d,amount,vpa in coming:
            if d!=day: continue
            t+=r.randrange(12,70);add(f'{day} {t//60:02d}:{t%60:02d}','In',amount,vpa,f'payer{r.randrange(1000,9999)}@{r.choice(["ybl","okaxis","paytm","ibl"])}','','UPI');total+=amount
        if day==ends: continue # the last day's money had not left yet
        for part,to in ((.72,NEXT),(.18,THIRD if a is SHARED else None),(.07 if a is SHARED else .24,None)):
            amount=int(total*part)//100*100;t+=r.randrange(15,80)
            if amount<500 or part==.18 and not to: continue
            add(f'{day} {min(t,1439)//60:02d}:{min(t,1439)%60:02d}','Out',amount,'',to['number'] if to else '',to['ifsc'] if to else '','IMPS' if to else 'ATM cash')
    return [l for _,l in sorted(lines,key=lambda x:x[0])]
def bank_answers(rows):
    r=random.Random(31);day=lambda n:next(x['date'] for x in rows if x['id']==n)
    p1,p2,s1,s2=[v for v,a,*_ in LINKS if a is SHARED];told={'TN-041':(12000,p1),'TN-047':(7000,p1),'TN-061':(1000,p1),'TN-013':(12499,p1),'TN-059':(18770,p1),'TN-038':(18499,p2),'TN-058':(1000,p2),'TN-004':(4770,p2),'TN-044':(12770,p2),'TN-055':(12770,p2),'TN-024':(12000,s1),'TN-045':(7999,s2),'TN-016':(5000,p1),'TN-040':(8500,p1),'TN-005':(6000,p2)}
    five=[v for v,a,*_ in LINKS if a is FIVE];rent={'TN-003':(3500,five[0]),'TN-009':(3500,five[1]),'TN-023':(25999,five[2]),'TN-027':(1000,five[3]),'TN-034':(2250,five[4])}
    pay=lambda t:[(day(k),n,v) for k,(n,v) in t.items()]
    lines=statement(r,SHARED,pay(told),[f'2026-12-{d:02d}' for d in (8,10,10,11,14,15,15,16,17,19,20,20,21)],[p1,p2,s1,s2],'2026-12-21')+statement(r,FIVE,pay(rent),[f'2026-12-{d:02d}' for d in (10,13,13,14,14,14,15,17,18)],five,'2026-12-18')
    for name,head,body in (('accounts',['Payment ID','Bank','Account number','IFSC','Account type','Account opened on','Reply number','Reply date'],[[v,a['bank'],a['number'],a['ifsc'],KIND[k],since,f'AR-{3101+i}',on] for i,(v,a,k,since,on) in enumerate(LINKS)]),
     ('statements',['Account number','IFSC','Date and time','In or out','Amount','Payment ID used','Other account','Other IFSC','How','Transaction number'],lines)):
        with open(OUT/'sources'/(name+'.csv'),'w',newline='',encoding='utf8') as f: w=csv.writer(f,lineterminator='\n');w.writerow(head);w.writerows(body)
bank_answers(rows)
# The single page cannot open files, so it carries a copy. Only this line of ui/sample.js is written here.
FILES=['bank','accounts','statements','telecom','sites','blacklist'];page=OUT.parent/'ui'/'sample.js';lines=page.read_text(encoding='utf8').split('\n');at=next(i for i,l in enumerate(lines) if l.startswith('window.practiceSources='))
lines[at]='window.practiceSources='+json.dumps({n:(OUT/'sources'/(n+'.csv')).read_text(encoding='utf8') for n in FILES},ensure_ascii=False)+lines[at][lines[at].rindex('}')+1:];page.write_text('\n'.join(lines),encoding='utf8',newline='\n')
