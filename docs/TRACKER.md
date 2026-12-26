# KAVAL and the two official lists

State on 26 December 2026, version 10. "Done" means it is built and a test in this project checks it. Every test uses invented records. No officer has tried it on a real case yet.

The words here are shorter than the official ones. `scripts/tracker.py` writes this page and `KAVAL-Tracker.xlsx`.

# The hackathon brief, (a) to (p)

**25 points: 18 done, 4 partly, 3 not yet. Of the 18 that are asked for, 16 are done and 2 are partly done.**

## Reading what comes in

| No. | What is asked | State | What KAVAL does | What is missing |
|---|---|---|---|---|
| (a) | Daily complaint files (XLSX, CSV) with “Crime Additional Information” and the suspect details | Done | Up to 5,000 rows a file. Repeated rows are left out, and a bad line is left out with its reason while the rest go in. | KAVAL is not connected to the portal. An officer brings the file. |
| (b) | Find websites, social profiles, Telegram and WhatsApp names, e-mail, phones, payment IDs and links, and other identifiers, with patterns, language rules and local AI | Done | All of them, in Tamil, English and Tamil in English letters. The local AI only fills a form or points at words. | In 36 new stories it found 35 of 40 clues. The Proof page lists the misses. |
| (c) | Compare with what the office knows. New, previously reported, blacklisted, under monitoring, previously actioned, genuine | Done | Every clue remembers the complaints, notices, patrols and lists it was in before. All six states are shown with the reason. |  |

## Looking at a website

| No. | What is asked | State | What KAVAL does | What is missing |
|---|---|---|---|---|
| (d) | A controlled visit: picture, first and last address, time, answer code, redirects, SHA-256, text, forms, login and payment pages, contacts. Ten ways to fail, each with its name | Done | Opens a page as a computer and as a phone, only after a yes. A test runs all ten failures from the browser to the table. | Pages behind a login or a robot check are named and left alone. |
| (e) | Registrar, dates, state, abuse and legal contact, DNS, name and mail servers, address, hosting, network, CDN, certificate, permitted history | **Partly** | All fields the public registers answer, with what is missing said openly. | History comes only from KAVAL’s own checks. No outside DNS history is connected. |
| (f) | Blacklists with source, date, reason and reliability, earlier complaints and takedowns, related sites. Five states | **Partly** | Any list the office may use can be loaded as a file. All five states work. “Not found” is never called safe. | The real lists of SEBI, RBI and others are not in it yet. |

## Money

| No. | What is asked | State | What KAVAL does | What is missing |
|---|---|---|---|---|
| (g) | How a site takes money. Sixteen payment warnings | Done | 14 ways of paying. Each of the 16 warnings has one page that must raise it and one that must not. | “Payment company not approved” waits for a person unless the Wing wrote it on its own list. |
| (h) | A payment risk score with all its parts | Done | Apart from the score of the site, with every reason and pending, confirmed or rejected. |  |

## Judging

| No. | What is asked | State | What KAVAL does | What is missing |
|---|---|---|---|---|
| (i) | Red flags in four groups | Done | 45 checks: name and server, page, payment, links. Each ends as yes, no, unknown or “does not apply”, with its reason. |  |
| (j) | Number of flags, checks that applied, points, percentage, level and reasons. The Wing can change them | Done | The settings have a version, a date and a short print, and every answer says which one it used. | The percentage counts checks. It is not a measure of guilt. |
| (k) | 21 kinds of website | Done | KAVAL suggests 20 of them with the reason. “Other” is left to the officer. |  |
| (l) | Accept, reject, change, choose, examine further, genuine, remarks, evidence, single flags | Done | The history keeps the answer before and after. Evidence files get a SHA-256 and are withdrawn, never deleted. |  |

## Joining and keeping

| No. | What is asked | State | What KAVAL does | What is missing |
|---|---|---|---|---|
| (m) | Related names, shared servers, earlier addresses, groups, certificates, owners, payment details, redirects. False links can be checked | Done | Weak clues never join two sites alone. An officer can take out a wrong link and put it back, with a reason. | Earlier addresses come from KAVAL’s own checks. |
| (n) | Evidence for each site: addresses, picture, time, title, text, payment details, QR picture, HTML, source | Done | One ZIP for each site, with a list of SHA-256 codes. |  |
| (o) | Drafts under Section 79(3)(b), in DOCX and PDF | Done | Twelve checks and a second person before a draft exists. Nothing is sent. | The legal words are a placeholder. The Legal Cell must write them. |
| (p) | Watch eleven things and warn. Save as CSV and XLSX | Done | Each of the eleven changes has its own test. Changes have a table of their own. | It watches only while KAVAL is open. |
| C | One record for each website | Done | One line for each site in Excel and CSV. |  |
| D | Local, explained, and decided by people | Done | Works offline. Two things go online, both after a yes. |  |

## Beyond the brief: patrol before a complaint

| No. | What is asked | State | What KAVAL does | What is missing |
|---|---|---|---|---|
| P1 | Six kinds of scam: trading, banking, loans, jobs, shopping, bills and refunds (optional) | Done | 1 million invented lines take 5 to 8 seconds. No site is opened. | New posts, written after the rules: 15 of 30 found for the first two, 19 of 48 for the other four. No honest post was listed. |
| P2 | Findings with a number of their own, linked later to a real complaint (optional) | Done | PF-0001 and so on. When a complaint names the same clue, KAVAL offers the link and an officer makes it. |  |
| P3 | A daily search for new sites (optional) | **Partly** | Reads the names in one public record of certificates, after a yes. | It sees names only, and only certificates of Let’s Encrypt. |
| P4 | Posts from social networks and message apps (optional) | **Partly** | Reads a list the officer brings. | No network is connected. Each has its own terms and costs. |
| P5 | Open the best findings automatically, within limits (optional) | **Not yet** | An officer opens each one with a yes. | Needs a decision by the Wing. |
| P6 | A larger local AI that can use tools (optional) | **Not yet** | Fixed rules do this work. | Needs a download of about 5 GB. |
| P7 | Notices for a patrol finding without a complaint (optional) | **Not yet** | KAVAL refuses. | A legal question. The Legal Cell must answer it first. |

# The list for police cases

**72 points: 55 done, 16 partly, 1 not yet. Of the 70 that are asked for, 55 are done and 15 are partly done.**

This follows “AI Investigation Chat & CoWork System, Functional Requirements”.

## 1. Signing in

| No. | What is asked | State | What KAVAL does | What is missing |
|---|---|---|---|---|
| 1.1 | Sign in with a name and a password before any case data | Done | Nothing is shown before the sign-in. Practice people sign in with one press, only in a practice copy. |  |
| 1.2 | Two roles: investigating officer and administrator | Done | Both are there. KAVAL has two more: a supervisor who approves papers, and an auditor who only reads. |  |
| 1.3 | The app itself refuses what a role may not do | Done | An administrator gets a refusal for chat, files and papers, even when the page is bypassed. A test tries every door. |  |
| 1.4 | Passwords kept only as a scrambled code. The screen locks after 30 minutes | Done | scrypt codes. The administrator can set the lock to 5, 10, 15, 30 or 60 minutes. The password opens it again. |  |

## 2. Cases

| No. | What is asked | State | What KAVAL does | What is missing |
|---|---|---|---|---|
| 2.1 | A case with crime number, day, station, district and description | Done | Open a case. |  |
| 2.2 | One case, one folder, chosen by hand | Done | The officer walks to the folder. A plugged-in drive is allowed. | A folder on another computer in the network is refused on purpose. |
| 2.3 | A list with the state and the last use. Open again with the full history | Done | The case used last comes first. |  |
| 2.4 | Chats stay apart. The same number in two cases is shown, with case and record | Done | Compares phones, handsets, accounts, payment IDs, names and internet addresses. |  |

## 3. Files of a folder

| No. | What is asked | State | What KAVAL does | What is missing |
|---|---|---|---|---|
| 3.1 | Find the type of each file | **Partly** | CSV, Excel, PDF, pictures, text and others are told apart. | A scanned PDF is noticed only when it is read, not in the first list. |
| 3.2 | A table with name, kind, size and state. Then wait | Done | Files tab. |  |
| 3.3 | Read nothing before the officer says so. A part of the files can be chosen | Done | Ticks beside each file, then Read the chosen files. |  |
| 3.4 | Recognise the kind of record. The officer can correct it | Done | Looks at the headings and the content, not at the file name. |  |
| 3.5 | Files that cannot be read: say why and go on | Done | The reason stands beside the file. |  |

## 4. Proof that nothing changed

| No. | What is asked | State | What KAVAL does | What is missing |
|---|---|---|---|---|
| 4.1 | SHA-256 of the raw file before anything else | Done | Kept with name, size and time. |  |
| 4.2 | Never change an original file | Done | A test compares every file before and after. |  |
| 4.3 | Reports carry the case, the files with their SHA-256, the person, the time and the fixed sentence. Letters do not | Done | The sentence is word for word the one in the official list. |  |
| 4.4 | Papers get a SHA-256 too. A new one never replaces an old one | Done | Version 1, version 2 and so on. |  |

## 5. Reading records

| No. | What is asked | State | What KAVAL does | What is missing |
|---|---|---|---|---|
| 5.1 | Call records from CSV and Excel, with lines above the headings | **Partly** | All fields asked for. 100,000 lines take about 9 seconds. | The old Excel format (.xls) is refused with a hint to save it as .xlsx. |
| 5.2 | Internet records | Done | Addresses, ports, start, end and volume. |  |
| 5.3 | Subscriber forms from CSV, Excel and PDF | Done | All fields asked for, from a table or a form. |  |
| 5.4 | Bank statements from CSV, Excel and PDF, in the layouts of different banks | Done | One amount column or two, with balance, mode, other party and reference. | Tried only on layouts we made ourselves. Real ones may need new headings. |
| 5.5 | Every line knows its file and row or page | Done | One press opens that row. |  |
| 5.6 | A summary with lines read, lines refused and why | Done | Press the number to see each refused line. |  |

## 6. Scanned pages (optional)

| No. | What is asked | State | What KAVAL does | What is missing |
|---|---|---|---|---|
| 6.1 | Mark pages that need text recognition (optional) | **Partly** | A scanned PDF is refused with that reason. Pictures are listed as not readable. |  |
| 6.2 to 6.5 | Text recognition on this computer, with a score for each page (optional) | **Not yet** |  | Needs a download, such as Tesseract with Tamil. |

## 7. Chat

| No. | What is asked | State | What KAVAL does | What is missing |
|---|---|---|---|---|
| 7.1 | A chat about the open case, inside a desktop program | **Partly** | The chat is there. It opens in the browser of this computer. | A window of its own. See 14.1. |
| 7.2 | Tamil, English or a mix. Answer in the same language | Done | A mixed question gets a Tamil answer with the English below it. | A fluent reader should check the Tamil. |
| 7.3 | Answers only from the records, with case, file and row | Done | Counted by fixed rules, never by the AI. |  |
| 7.4 | Say so when the records do not hold the answer | Done | It says what it looked at, or that it did not understand. |  |
| 7.5 | Second questions, such as “and the same number last month?” | Done | Also works with “only 3”. |  |

## 8. Finding patterns

| No. | What is asked | State | What KAVAL does | What is missing |
|---|---|---|---|---|
| 8.1 | Everything about one number | Done | Calls, internet, subscriber form and bank lines, and what is missing. |  |
| 8.2 | Top contacts, busiest days, hours, first and last call, once or many times | Done | Ask “Who are the top 10 contacts?” or “First and last call of each day”. |  |
| 8.3 | Calls close to payments. Internet addresses against other data | Done | 5 minutes, or the number you say in the question. |  |
| 8.4 | Forwarded calls, night calls, sudden jumps | Done | Ask “Were any calls forwarded?” or “On which days did the calls suddenly increase?” |  |
| 8.5 | Money in and out again quickly. Round amounts | Done | Ask “Where did money come in and leave at once?” |  |
| 8.6 | Signs to check, never guilt | Done | “Is he guilty?” gets a refusal. A test asks it in three languages. |  |

## 9. What to do next

| No. | What is asked | State | What KAVAL does | What is missing |
|---|---|---|---|---|
| 9.1 | Suggest next steps from gaps and leads | Done | What to do next, beside the chat. |  |
| 9.2 | Each step names its reason and its record | Done | The file and the row stand below each step. |  |
| 9.3 | A summary of the whole case when asked | Done | In the chat, and as a paper. |  |

## 10. Law

| No. | What is asked | State | What KAVAL does | What is missing |
|---|---|---|---|---|
| 10.1 | Sections of law only when the officer asks | Done | Never on its own. | A legal expert must check the list of sections. |
| 10.2 | Marked as advice for the Legal Cell, with the facts behind it | Done | “Advice only” stands above every such answer. |  |

## 11. Memory

| No. | What is asked | State | What KAVAL does | What is missing |
|---|---|---|---|---|
| 11.1 | Every message kept with its case, in PostgreSQL | **Partly** | Every message is kept and comes back. | KAVAL uses SQLite, one file on this computer. PostgreSQL is not built in. |
| 11.2 | The AI knows the earlier talk of the same case | **Partly** | A second question goes on from the last one. | Older questions are shown, but not used to understand a new one. |
| 11.3 | Nothing goes from one case to another | Done | A test asks “only 3” in a second case and gets nothing from the first. |  |

## 12. Papers

| No. | What is asked | State | What KAVAL does | What is missing |
|---|---|---|---|---|
| 12.1 | Ask for a paper in the chat, in Tamil or English | Done | “Write a letter to Airtel for 90000 71900” opens the letter with these filled in. |  |
| 12.2 | Reports, letters and e-mail drafts in the officer’s own template, kept for the next time | **Partly** | KAVAL has its own letters, summary and report. It also fills the officer’s Word file and keeps it. | E-mail text comes only from KAVAL’s own letters. |
| 12.3 | No empty places. Ask for what is missing | Done | It names the empty field and makes no paper. |  |
| 12.4 | PDF and Word. E-mail as plain text | **Partly** | All three for KAVAL’s own papers. | A paper from the officer’s template is Word only. |
| 12.5 | Never send | Done | There is no way to send anything. |  |
| 12.6 | Papers in a folder of their own, never read as records | Done | Kept inside KAVAL. That folder can never be a case folder. |  |

## 13. History

| No. | What is asked | State | What KAVAL does | What is missing |
|---|---|---|---|---|
| 13.1 | Write down every sign-in, case, folder, file, question, paper and export, with person, computer and time | Done | The words of a question stay with the case. The history holds only what it was about. |  |
| 13.2 | Nobody can change or delete a line | Done | Each line is locked to the one before it, so a change from outside is noticed. |  |
| 13.3 | An administrator can see and save the history | Done | Saves as CSV. |  |

## 14. On one computer, without internet

| No. | What is asked | State | What KAVAL does | What is missing |
|---|---|---|---|---|
| 14.1 | A desktop program with PostgreSQL | **Partly** | Runs on one computer, without a server. | It uses the browser and SQLite. |
| 14.2 | The AI runs here. No case data leaves | Done | The case part cannot go online. A test reads its code to make sure. |  |
| 14.3 | Works without internet | Done | Checking a real website and searching new names need internet. They ask first. |  |

## 15. The AI

| No. | What is asked | State | What KAVAL does | What is missing |
|---|---|---|---|---|
| 15.1 | Chosen and tested by the team, on this computer | Done | qwen2.5vl:3b through Ollama. |  |
| 15.2 | Write down the model, its version, its licence and what was added | **Partly** | docs/MODEL.md. | Two sources name two different licences. This must be settled before real use. |
| 15.3 | The AI answers, suggests, advises on law and writes papers in three ways of writing | **Partly** | KAVAL does all four. Fixed rules do them, not the AI. | The small AI was right on 8 of 60 hard questions, so it may only suggest a button. A larger one is needed. |
| 15.4 | Answers only from case data, with the source. Counting by program code is allowed | Done | All counting is program code. |  |
| 15.5 | These rules are built in, not only shown on the page | Done | They are in core/ask.js and core/service, and tests check them there. |  |
| 15.6 | Never learn from cases. An administrator can send out data without names | **Partly** | It never learns. | The export without names is not built. |
| 15.7 | Only invented or lawful test data | Done | All of it is invented. |  |
| 15.8 | One package that needs no internet | **Partly** | After the setup nothing needs internet. | The setup itself does. |
| 15.9 | A name, a version and a SHA-256. Written down for each chat and paper | Done | The history holds the version of the rules, and the SHA-256 of the AI when it helped. |  |
| 15.10 | A written description of the model | Done | docs/MODEL.md. |  |
| 15.11 | Test on questions it has not seen, and report it | Done | 52 of 60 right, 8 not understood, none wrong. The Proof page shows it, with the two worse runs before it. | We wrote the questions ourselves. Officers should write the next list. |
| 15.12 | Name the computer it needs | **Partly** | Works on a laptop with 16 GB of memory and 8 cores. | Not tried on a weaker one. |

## 16. Everything else

| No. | What is asked | State | What KAVAL does | What is missing |
|---|---|---|---|---|
| Speed | 100,000 calls in a few minutes. Answers in seconds | Done | About 9 seconds, and 0.1 seconds for an answer. |  |
| Reliable | One bad file stops nothing. Go on after a stop or a restart | Done | What was read stays read. Press Read again for the rest. |  |
| Easy | Plain words in Tamil and English | **Partly** | Menu, short guide, questions and answers in both. | The buttons on the Cases page are only in English. |
| Safe | Encrypted on the disk. No other computer can connect. No case data in log files | **Partly** | The last two are done and tested. | The data file is not encrypted. Until it is, use BitLocker in Windows. |

## What to build next, in this order

| | Step | Why | What it needs |
|---|---|---|---|
| 1 | A trial with one officer and one fluent Tamil reader | It shows mistakes that no test of ours can find. | Someone from the police |
| 2 | An export without names, for the administrator (15.6) | The official list demands it, and no new program is needed. | Nothing new |
| 3 | Tamil buttons on the Cases page | Small, and officers see it at once. | Nothing new |
| 4 | PDF from the officer’s own Word file (12.4) | Closes one more point. | Nothing new |
| 5 | Old Excel files (5.1) | Phone companies still send them. | A small download |
| 6 | PostgreSQL and a window of its own (11.1, 14.1) | The official list names both. It touches everything that is saved, so it comes after the demo. | A large download |
| 7 | A larger AI on this computer (15.3) | The small one listens badly. The licence must allow police use. | About 5 GB, and a faster computer helps |
| 8 | Scanned pages (6) | Optional in the official list. | A download |
| 9 | Encrypted data file (16) | Until then, BitLocker does it for the whole disk. | A small download |
