"""Makes the synthetic practice batches and their answer keys. Fixed seed: same output every time.
python qa/make_data.py   writes qa/demo.csv, qa/batch-30.csv, qa/batch-500.csv and matching .truth.json files.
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
