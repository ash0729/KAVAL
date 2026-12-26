"""Two official lists, point by point, against what KAVAL does today: the hackathon brief for cyber patrolling, and the list for police cases. Writes docs/TRACKER.md and docs/KAVAL-Tracker.xlsx.
Run: python scripts/tracker.py. Change a state here only after the code and its test say so."""
import re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
D,P,N='Done','Partly','Not yet'
ABOUT='State on 26 December 2026, version 10. "Done" means it is built and a test in this project checks it. Every test uses invented records. No officer has tried it on a real case yet.'
BRIEF=[
('Reading what comes in',[
('(a)','Daily complaint files (XLSX, CSV) with “Crime Additional Information” and the suspect details','M',D,'Up to 5,000 rows a file. Repeated rows are left out, and a bad line is left out with its reason while the rest go in.','KAVAL is not connected to the portal. An officer brings the file.'),
('(b)','Find websites, social profiles, Telegram and WhatsApp names, e-mail, phones, payment IDs and links, and other identifiers, with patterns, language rules and local AI','M',D,'All of them, in Tamil, English and Tamil in English letters. The local AI only fills a form or points at words.','In 36 new stories it found 35 of 40 clues. The Proof page lists the misses.'),
('(c)','Compare with what the office knows. New, previously reported, blacklisted, under monitoring, previously actioned, genuine','M',D,'Every clue remembers the complaints, notices, patrols and lists it was in before. All six states are shown with the reason.',''),
]),('Looking at a website',[
('(d)','A controlled visit: picture, first and last address, time, answer code, redirects, SHA-256, text, forms, login and payment pages, contacts. Ten ways to fail, each with its name','M',D,'Opens a page as a computer and as a phone, only after a yes. A test runs all ten failures from the browser to the table.','Pages behind a login or a robot check are named and left alone.'),
('(e)','Registrar, dates, state, abuse and legal contact, DNS, name and mail servers, address, hosting, network, CDN, certificate, permitted history','M',P,'All fields the public registers answer, with what is missing said openly.','History comes only from KAVAL’s own checks. No outside DNS history is connected.'),
('(f)','Blacklists with source, date, reason and reliability, earlier complaints and takedowns, related sites. Five states','M',P,'Any list the office may use can be loaded as a file. All five states work. “Not found” is never called safe.','The real lists of SEBI, RBI and others are not in it yet.'),
]),('Money',[
('(g)','How a site takes money. Sixteen payment warnings','M',D,'14 ways of paying. Each of the 16 warnings has one page that must raise it and one that must not.','“Payment company not approved” waits for a person unless the Wing wrote it on its own list.'),
('(h)','A payment risk score with all its parts','M',D,'Apart from the score of the site, with every reason and pending, confirmed or rejected.',''),
]),('Judging',[
('(i)','Red flags in four groups','M',D,'45 checks: name and server, page, payment, links. Each ends as yes, no, unknown or “does not apply”, with its reason.',''),
('(j)','Number of flags, checks that applied, points, percentage, level and reasons. The Wing can change them','M',D,'The settings have a version, a date and a short print, and every answer says which one it used.','The percentage counts checks. It is not a measure of guilt.'),
('(k)','21 kinds of website','M',D,'KAVAL suggests 20 of them with the reason. “Other” is left to the officer.',''),
('(l)','Accept, reject, change, choose, examine further, genuine, remarks, evidence, single flags','M',D,'The history keeps the answer before and after. Evidence files get a SHA-256 and are withdrawn, never deleted.',''),
]),('Joining and keeping',[
('(m)','Related names, shared servers, earlier addresses, groups, certificates, owners, payment details, redirects. False links can be checked','M',D,'Weak clues never join two sites alone. An officer can take out a wrong link and put it back, with a reason.','Earlier addresses come from KAVAL’s own checks.'),
('(n)','Evidence for each site: addresses, picture, time, title, text, payment details, QR picture, HTML, source','M',D,'One ZIP for each site, with a list of SHA-256 codes.',''),
('(o)','Drafts under Section 79(3)(b), in DOCX and PDF','M',D,'Twelve checks and a second person before a draft exists. Nothing is sent.','The legal words are a placeholder. The Legal Cell must write them.'),
('(p)','Watch eleven things and warn. Save as CSV and XLSX','M',D,'Each of the eleven changes has its own test. Changes have a table of their own.','It watches only while KAVAL is open.'),
('C','One record for each website','M',D,'One line for each site in Excel and CSV.',''),
('D','Local, explained, and decided by people','M',D,'Works offline. Two things go online, both after a yes.',''),
]),('Beyond the brief: patrol before a complaint',[
('P1','Six kinds of scam: trading, banking, loans, jobs, shopping, bills and refunds','O',D,'1 million invented lines take 5 to 8 seconds. No site is opened.','New posts, written after the rules: 15 of 30 found for the first two, 19 of 48 for the other four. No honest post was listed.'),
('P2','Findings with a number of their own, linked later to a real complaint','O',D,'PF-0001 and so on. When a complaint names the same clue, KAVAL offers the link and an officer makes it.',''),
('P3','A daily search for new sites','O',P,'Reads the names in one public record of certificates, after a yes.','It sees names only, and only certificates of Let’s Encrypt.'),
('P4','Posts from social networks and message apps','O',P,'Reads a list the officer brings.','No network is connected. Each has its own terms and costs.'),
('P5','Open the best findings automatically, within limits','O',N,'An officer opens each one with a yes.','Needs a decision by the Wing.'),
('P6','A larger local AI that can use tools','O',N,'Fixed rules do this work.','Needs a download of about 5 GB.'),
('P7','Notices for a patrol finding without a complaint','O',N,'KAVAL refuses.','A legal question. The Legal Cell must answer it first.'),
])]
LIST=[
('1. Signing in',[
('1.1','Sign in with a name and a password before any case data','M',D,'Nothing is shown before the sign-in. Practice people sign in with one press, only in a practice copy.',''),
('1.2','Two roles: investigating officer and administrator','M',D,'Both are there. KAVAL has two more: a supervisor who approves papers, and an auditor who only reads.',''),
('1.3','The app itself refuses what a role may not do','M',D,'An administrator gets a refusal for chat, files and papers, even when the page is bypassed. A test tries every door.',''),
('1.4','Passwords kept only as a scrambled code. The screen locks after 30 minutes','M',D,'scrypt codes. The administrator can set the lock to 5, 10, 15, 30 or 60 minutes. The password opens it again.',''),
]),('2. Cases',[
('2.1','A case with crime number, day, station, district and description','M',D,'Open a case.',''),
('2.2','One case, one folder, chosen by hand','M',D,'The officer walks to the folder. A plugged-in drive is allowed.','A folder on another computer in the network is refused on purpose.'),
('2.3','A list with the state and the last use. Open again with the full history','M',D,'The case used last comes first.',''),
('2.4','Chats stay apart. The same number in two cases is shown, with case and record','M',D,'Compares phones, handsets, accounts, payment IDs, names and internet addresses.',''),
]),('3. Files of a folder',[
('3.1','Find the type of each file','M',P,'CSV, Excel, PDF, pictures, text and others are told apart.','A scanned PDF is noticed only when it is read, not in the first list.'),
('3.2','A table with name, kind, size and state. Then wait','M',D,'Files tab.',''),
('3.3','Read nothing before the officer says so. A part of the files can be chosen','M',D,'Ticks beside each file, then Read the chosen files.',''),
('3.4','Recognise the kind of record. The officer can correct it','M',D,'Looks at the headings and the content, not at the file name.',''),
('3.5','Files that cannot be read: say why and go on','M',D,'The reason stands beside the file.',''),
]),('4. Proof that nothing changed',[
('4.1','SHA-256 of the raw file before anything else','M',D,'Kept with name, size and time.',''),
('4.2','Never change an original file','M',D,'A test compares every file before and after.',''),
('4.3','Reports carry the case, the files with their SHA-256, the person, the time and the fixed sentence. Letters do not','M',D,'The sentence is word for word the one in the official list.',''),
('4.4','Papers get a SHA-256 too. A new one never replaces an old one','M',D,'Version 1, version 2 and so on.',''),
]),('5. Reading records',[
('5.1','Call records from CSV and Excel, with lines above the headings','M',P,'All fields asked for. 100,000 lines take about 9 seconds.','The old Excel format (.xls) is refused with a hint to save it as .xlsx.'),
('5.2','Internet records','M',D,'Addresses, ports, start, end and volume.',''),
('5.3','Subscriber forms from CSV, Excel and PDF','M',D,'All fields asked for, from a table or a form.',''),
('5.4','Bank statements from CSV, Excel and PDF, in the layouts of different banks','M',D,'One amount column or two, with balance, mode, other party and reference.','Tried only on layouts we made ourselves. Real ones may need new headings.'),
('5.5','Every line knows its file and row or page','M',D,'One press opens that row.',''),
('5.6','A summary with lines read, lines refused and why','M',D,'Press the number to see each refused line.',''),
]),('6. Scanned pages (optional)',[
('6.1','Mark pages that need text recognition','O',P,'A scanned PDF is refused with that reason. Pictures are listed as not readable.',''),
('6.2 to 6.5','Text recognition on this computer, with a score for each page','O',N,'','Needs a download, such as Tesseract with Tamil.'),
]),('7. Chat',[
('7.1','A chat about the open case, inside a desktop program','M',P,'The chat is there. It opens in the browser of this computer.','A window of its own. See 14.1.'),
('7.2','Tamil, English or a mix. Answer in the same language','M',D,'A mixed question gets a Tamil answer with the English below it.','A fluent reader should check the Tamil.'),
('7.3','Answers only from the records, with case, file and row','M',D,'Counted by fixed rules, never by the AI.',''),
('7.4','Say so when the records do not hold the answer','M',D,'It says what it looked at, or that it did not understand.',''),
('7.5','Second questions, such as “and the same number last month?”','M',D,'Also works with “only 3”.',''),
]),('8. Finding patterns',[
('8.1','Everything about one number','M',D,'Calls, internet, subscriber form and bank lines, and what is missing.',''),
('8.2','Top contacts, busiest days, hours, first and last call, once or many times','M',D,'Ask “Who are the top 10 contacts?” or “First and last call of each day”.',''),
('8.3','Calls close to payments. Internet addresses against other data','M',D,'5 minutes, or the number you say in the question.',''),
('8.4','Forwarded calls, night calls, sudden jumps','M',D,'Ask “Were any calls forwarded?” or “On which days did the calls suddenly increase?”',''),
('8.5','Money in and out again quickly. Round amounts','M',D,'Ask “Where did money come in and leave at once?”',''),
('8.6','Signs to check, never guilt','M',D,'“Is he guilty?” gets a refusal. A test asks it in three languages.',''),
]),('9. What to do next',[
('9.1','Suggest next steps from gaps and leads','M',D,'What to do next, beside the chat.',''),
('9.2','Each step names its reason and its record','M',D,'The file and the row stand below each step.',''),
('9.3','A summary of the whole case when asked','M',D,'In the chat, and as a paper.',''),
]),('10. Law',[
('10.1','Sections of law only when the officer asks','M',D,'Never on its own.','A legal expert must check the list of sections.'),
('10.2','Marked as advice for the Legal Cell, with the facts behind it','M',D,'“Advice only” stands above every such answer.',''),
]),('11. Memory',[
('11.1','Every message kept with its case, in PostgreSQL','M',P,'Every message is kept and comes back.','KAVAL uses SQLite, one file on this computer. PostgreSQL is not built in.'),
('11.2','The AI knows the earlier talk of the same case','M',P,'A second question goes on from the last one.','Older questions are shown, but not used to understand a new one.'),
('11.3','Nothing goes from one case to another','M',D,'A test asks “only 3” in a second case and gets nothing from the first.',''),
]),('12. Papers',[
('12.1','Ask for a paper in the chat, in Tamil or English','M',D,'“Write a letter to Airtel for 90000 71900” opens the letter with these filled in.',''),
('12.2','Reports, letters and e-mail drafts in the officer’s own template, kept for the next time','M',P,'KAVAL has its own letters, summary and report. It also fills the officer’s Word file and keeps it.','E-mail text comes only from KAVAL’s own letters.'),
('12.3','No empty places. Ask for what is missing','M',D,'It names the empty field and makes no paper.',''),
('12.4','PDF and Word. E-mail as plain text','M',P,'All three for KAVAL’s own papers.','A paper from the officer’s template is Word only.'),
('12.5','Never send','M',D,'There is no way to send anything.',''),
('12.6','Papers in a folder of their own, never read as records','M',D,'Kept inside KAVAL. That folder can never be a case folder.',''),
]),('13. History',[
('13.1','Write down every sign-in, case, folder, file, question, paper and export, with person, computer and time','M',D,'The words of a question stay with the case. The history holds only what it was about.',''),
('13.2','Nobody can change or delete a line','M',D,'Each line is locked to the one before it, so a change from outside is noticed.',''),
('13.3','An administrator can see and save the history','M',D,'Saves as CSV.',''),
]),('14. On one computer, without internet',[
('14.1','A desktop program with PostgreSQL','M',P,'Runs on one computer, without a server.','It uses the browser and SQLite.'),
('14.2','The AI runs here. No case data leaves','M',D,'The case part cannot go online. A test reads its code to make sure.',''),
('14.3','Works without internet','M',D,'Checking a real website and searching new names need internet. They ask first.',''),
]),('15. The AI',[
('15.1','Chosen and tested by the team, on this computer','M',D,'qwen2.5vl:3b through Ollama.',''),
('15.2','Write down the model, its version, its licence and what was added','M',P,'docs/MODEL.md.','Two sources name two different licences. This must be settled before real use.'),
('15.3','The AI answers, suggests, advises on law and writes papers in three ways of writing','M',P,'KAVAL does all four. Fixed rules do them, not the AI.','The small AI was right on 8 of 60 hard questions, so it may only suggest a button. A larger one is needed.'),
('15.4','Answers only from case data, with the source. Counting by program code is allowed','M',D,'All counting is program code.',''),
('15.5','These rules are built in, not only shown on the page','M',D,'They are in core/ask.js and core/service, and tests check them there.',''),
('15.6','Never learn from cases. An administrator can send out data without names','M',P,'It never learns.','The export without names is not built.'),
('15.7','Only invented or lawful test data','M',D,'All of it is invented.',''),
('15.8','One package that needs no internet','M',P,'After the setup nothing needs internet.','The setup itself does.'),
('15.9','A name, a version and a SHA-256. Written down for each chat and paper','M',D,'The history holds the version of the rules, and the SHA-256 of the AI when it helped.',''),
('15.10','A written description of the model','M',D,'docs/MODEL.md.',''),
('15.11','Test on questions it has not seen, and report it','M',D,'52 of 60 right, 8 not understood, none wrong. The Proof page shows it, with the two worse runs before it.','We wrote the questions ourselves. Officers should write the next list.'),
('15.12','Name the computer it needs','M',P,'Works on a laptop with 16 GB of memory and 8 cores.','Not tried on a weaker one.'),
]),('16. Everything else',[
('Speed','100,000 calls in a few minutes. Answers in seconds','M',D,'About 9 seconds, and 0.1 seconds for an answer.',''),
('Reliable','One bad file stops nothing. Go on after a stop or a restart','M',D,'What was read stays read. Press Read again for the rest.',''),
('Easy','Plain words in Tamil and English','M',P,'Menu, short guide, questions and answers in both.','The buttons on the Cases page are only in English.'),
('Safe','Encrypted on the disk. No other computer can connect. No case data in log files','M',P,'The last two are done and tested.','The data file is not encrypted. Until it is, use BitLocker in Windows.'),
])]
NEXT=[
('A trial with one officer and one fluent Tamil reader','It shows mistakes that no test of ours can find.','Someone from the police'),
('An export without names, for the administrator (15.6)','The official list demands it, and no new program is needed.','Nothing new'),
('Tamil buttons on the Cases page','Small, and officers see it at once.','Nothing new'),
('PDF from the officer’s own Word file (12.4)','Closes one more point.','Nothing new'),
('Old Excel files (5.1)','Phone companies still send them.','A small download'),
('PostgreSQL and a window of its own (11.1, 14.1)','The official list names both. It touches everything that is saved, so it comes after the demo.','A large download'),
('A larger AI on this computer (15.3)','The small one listens badly. The licence must allow police use.','About 5 GB, and a faster computer helps'),
('Scanned pages (6)','Optional in the official list.','A download'),
('Encrypted data file (16)','Until then, BitLocker does it for the whole disk.','A small download'),
]
def summary(l):
    rows=[r for _,x in l for r in x];count=lambda s,k=None:sum(r[3]==s and (k is None or r[2]==k) for r in rows)
    return f'{len(rows)} points: {count(D)} done, {count(P)} partly, {count(N)} not yet. Of the {sum(r[2]=="M" for r in rows)} that are asked for, {count(D,"M")} are done and {count(P,"M")} are partly done.'
SUM,SUMB=summary(LIST),summary(BRIEF)
def md():
    o=['# KAVAL and the two official lists','',ABOUT,'','The words here are shorter than the official ones. `scripts/tracker.py` writes this page and `KAVAL-Tracker.xlsx`.','','# The hackathon brief, (a) to (p)','','**'+SUMB+'**','']
    for h,l in [*BRIEF,(None,None),*LIST]:
        if not h: o+=['# The list for police cases','','**'+SUM+'**','','This follows “AI Investigation Chat & CoWork System, Functional Requirements”.',''];continue
        o+=['## '+h,'','| No. | What is asked | State | What KAVAL does | What is missing |','|---|---|---|---|---|']+[f'| {i} | {a}{" (optional)" if k=="O" else ""} | {"**"+s+"**" if s!=D else s} | {w} | {m} |' for i,a,k,s,w,m in l]+['']
    o+=['## What to build next, in this order','','| | Step | Why | What it needs |','|---|---|---|---|']+[f'| {i} | {a} | {b} | {c} |' for i,(a,b,c) in enumerate(NEXT,1)]+['']
    (ROOT/'docs/TRACKER.md').write_text('\n'.join(o),encoding='utf8',newline='\n')
def xlsx():
    from openpyxl import Workbook
    from openpyxl.styles import Alignment,Border,Font,PatternFill,Side
    from openpyxl.worksheet.datavalidation import DataValidation
    w=Workbook();dark,line=PatternFill('solid',fgColor='004D38'),Side(style='thin',color='D5DED9');paint={D:('DDF1E7','00573F'),P:('FFF1C2','6B4E00'),N:('F9DAD6','8E1B12')}
    def sheet(s,title,intro,heads,wide,body,at=None):
        s.sheet_view.showGridLines=False;s['A1']=title;s['A1'].font=Font(name='Segoe UI',size=20,bold=True,color='004D38');s.row_dimensions[1].height=34
        for n,t in enumerate(intro,2): s.cell(n,1,t).font=Font(name='Segoe UI',size=11,bold=n==2,color='17271F');s.merge_cells(start_row=n,start_column=1,end_row=n,end_column=len(heads));s.cell(n,1).alignment=Alignment(wrap_text=True,vertical='center');s.row_dimensions[n].height=20*(1+len(t)//(sum(wide)*1.05))
        top=len(intro)+3
        for c,(h,x) in enumerate(zip(heads,wide),1): k=s.cell(top,c,h);k.font=Font(name='Segoe UI',size=11,bold=True,color='FFFFFF');k.fill=dark;k.alignment=Alignment(vertical='center');s.column_dimensions[chr(64+c)].width=x
        s.row_dimensions[top].height=24
        for r,b in enumerate(body,top+1):
            for c,v in enumerate(b,1):
                k=s.cell(r,c,v);k.font=Font(name='Segoe UI',size=10.5,color='17271F');k.alignment=Alignment(wrap_text=True,vertical='top');k.border=Border(bottom=line)
                if at and c==at: k.fill=PatternFill('solid',fgColor=paint[v][0]);k.font=Font(name='Segoe UI',size=10.5,bold=True,color=paint[v][1])
            s.row_dimensions[r].height=15.5*max(1,*(1+int(len(str(v or ''))*1.06)//x for v,x in zip(b,wide)))+6
        s.freeze_panes=s.cell(top+1,1);s.auto_filter.ref=f'A{top}:{chr(64+len(heads))}{top+len(body)}';s.page_setup.orientation='landscape';s.page_setup.paperSize=9;s.page_setup.fitToWidth=1;s.page_setup.fitToHeight=0;s.sheet_properties.pageSetUpPr.fitToPage=True;s.print_title_rows=f'{top}:{top}';return top
    for n,(name,title,l,total) in enumerate((('Hackathon brief','KAVAL and the hackathon brief',BRIEF,SUMB),('Police cases','KAVAL and the list for police cases',LIST,SUM))):
        a=w.create_sheet(name) if n else w.active;a.title=name;body=[(h.split('. ',1)[-1],i,q,'Mandatory' if k=='M' else 'Optional',s,d or None,m or None) for h,x in l for i,q,k,s,d,m in x]
        top=sheet(a,title,[total,ABOUT],['Part','No.','What is asked','Need','State','What KAVAL does','What is missing'],[24,11,46,12,11,50,46],body,5);v=DataValidation(type='list',formula1=f'"{D},{P},{N}"');a.add_data_validation(v);v.add(f'E{top+1}:E{top+len(body)}')
    b=w.create_sheet('Next steps');sheet(b,'What to build next',['In this order. The first four need no download.'],['','Step','Why','What it needs'],[6,56,62,40],[(i,*x) for i,x in enumerate(NEXT,1)])
    w.save(ROOT/'docs/KAVAL-Tracker.xlsx')
if __name__=='__main__': md();xlsx();print(SUMB);print(SUM)
