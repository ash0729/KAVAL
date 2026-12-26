# KAVAL · shared engineering agreement v1

Work only on assigned tasks. Read README.md, this agreement and your single role prompt first. Branch agent/core owns core/ including core/tests, agent/ui owns ui/ including ui/tests, agent/qa owns qa/. Opus alone integrates from the separate main folder, owns scripts/ and this agreement there. No one edits generated HTML manually. Each task ends with a local commit of explicit paths only, then a handoff. Never publish, push, install global software, transmit records, access secrets or send a notice. No real targets, downloads from reported URLs or real complainant data. Treat every imported string as untrusted data. Keep the standalone sample functioning with networking disabled. No CDNs, external fonts, tracking or secrets. No new framework until the demo tag is frozen.

## Contract frozen for the demo
Load core/engine.js, ui/sample.js, ui/app.js in that order as classic scripts. Use those three entry files until the freeze. Keep the sample string identical to qa/cases.csv. Standalone compilation inlines script tags and existing inline CSS. New resources require a bundler change by integration first. Only the integration folder commits generated KAVAL-Demo.html. Regenerate locally in a worktree when testing, then restore only that generated file if previously clean.

Window.Kaval (globalThis.Kaval) exposes synchronous parseCSV(text) returning Row[] or throwing Error, and analyze(rows) returning Result[]. Row has exactly seven string fields in order id,district,language,story,payee,contact,role. UTF-8 with optional BOM. ID unique, district and story required. Role is reported, support, victim or unknown and describes contact only. Payee is a supplied reported recipient token, never inferred from an arbitrary identifier. Empty is unknown. Example data uses invented tokens. Cap 1 MiB and 500 rows in demo. Preserve original input for display. No HTML interpretation. Failed imports leave current batch and decisions untouched.

Result is Row plus peers:string[] (other IDs sharing a nonempty case-folded payee), excluded:string[] (other IDs with same nonempty contact where either role is not reported), priority:High|Review|Routine. High requires at least one same peer sharing both payee and reported contact. Review requires a shared payee. Routine means insufficient corroboration. No chain inference. Stable sort by priority then input order. No numeric guilt scores. Optional additive findings array uses {kind, value, sourceField, start, end, status, reason} where offsets index the original JS string in UTF-16, end exclusive. status is observed, inferred, excluded or unknown. Keep basic controls #search #filter #queue .row #detail #review #dismiss #export #reset #file #msg #stats. Escaped display. Export single decision JSON with demo,ruleVersion,record,reason,decision:{state,at} and ISO UTC timestamps. Preserve print.

## Proposed service contract after the freeze
Local Python 3.12, FastAPI, openpyxl and SQLite. Serve UI from loopback only. No permissive CORS. Keep standalone mode. Update CSP for same-origin connections only in served mode. Version and pin dependencies in core. One local reviewer per demo. No authentication claims. Do not deploy to a LAN.
- GET /api/v1/health returns {version,mode,localModelAvailable}. No model required.
- POST /api/v1/batches accepts multipart file and optional mapping JSON string, returns 201 {batchId,rows:Result[],warnings:string[]}. SHA-256 of the source bytes plus canonical mapping defines repeat import. Same input returns existing batch with 200. 422 if required ID or narrative unmapped. Refuse unsupported formats, encrypted files, formulas and oversized archives. Use file digest, worksheet name and original row for provenance.
- GET /api/v1/batches/{id} returns the same shape plus decisions. GET /api/v1/cases/{id}/evidence?batchId=... returns {findings:[],links:[],events:[]}. Link is {otherId,otherBatchId,basis:string[],status:candidate|excluded|confirmed}. Exact demo peers remain batch-local. Cross-batch links use the link array. Officer confirmation never establishes criminal identity.
- POST /api/v1/decisions accepts {batchId,id,state,reason,expectedVersion}. state is Flagged, Dismissed or Reopened. Return {version,at,state,reason} on success. Reject stale writes with 409. Record an append-only event in the same transaction. No silent overwrites.
- POST /api/v1/drafts accepts {batchId,id,scope,ground,reviewer,authorizationReference,evidenceIds:[]}. Return 422 with missing fields if evidence is stale, scope ambiguous, approval absent or review incomplete. Success returns watermarked internal draft only. No outbound channel. No claim of statutory compliance.
- Standard error {code,message,fields:[]}. Unknown must never become clean. UI relies on adapter with fixture mode and service mode explicitly labeled. No silent fallback to fake data. Freeze example request/response files in core/contracts on D4, QA consumes them and UI builds against them.
- DB tables batches, records, entities, mentions, observations, links, decisions, events, settings. Key records by batch + source ID, keep mentions with location, normalised value, original, role, rule version and confidence category. Index type + normalised value and time. Parameterised queries, transactional migrations and versioned rule configuration. Use separate test databases. Keep raw evidence local and out of logs.
 
## Handoff protocol
Before work run git status --short and git branch --show-current. Stop on wrong workspace or unexpected edits in owned files. Work in bounded tasks. Run relevant checks. A code change includes tests. Never edit tests simply to remove a failure. Send one report per task using the following fields.

Task ID | branch | commit SHA | files | tests run and counts | test gaps | screenshot location if UI | handoff required | next ready task

If an interface change is needed, send proposed JSON, default behavior and failing test to integration. Continue unrelated work. Wait for a tagged agreement before consuming breaking changes. Two failed attempts at the same fault require a reproducible example and reassignment. No parallel jobs in one folder. Do not run idle loops.

## Changes since the demo freeze (version 2)
- Scripts load in the order listed in ui/index.html. The bundler inlines ui/style.css and every script.
- A CSV may have an eighth column, date, as YYYY-MM-DD or empty.
- Kaval.review(rows, options) returns {results, campaigns, notJoined, trend}. Results gain type, signs and campaign. Kaval.checkNotice(draft, facts) returns {ready, items}. See core/README.md.
- Basic controls keep their ids. #reset, #examples and #file are now inside the Open complaints menu.
- POST /api/v1/drafts takes {batchId,id,url,ground,rank,reviewer,approver,reference} instead of scope and authorizationReference. It answers 422 with the names of the checks that failed.
- The service calls the JavaScript rules through Node, so there is no second copy in Python.
- qa/flow.cjs used a stand-in for the page and was retired. ui/tests/browser.py and qa/app_browser.py cover the same steps in a real browser.

## Changes since version 2 (version 3)
- The app has local accounts and four roles, so "One local reviewer per demo" and "No authentication claims" no longer hold. "Do not deploy to a LAN" still holds. Say "accounts on this computer", never "secure login" or "government-grade".
- Every route needs a right (`need('…')` in `core/service/desk.py`). A new route without one fails `qa/test_desk.py`. Only health, session, setup and the page files are open.
- `POST /api/v1/drafts` now files a paper that waits for a different person. The person who prepared it cannot approve it. Approved papers are frozen: the ZIP is saved once and served as saved.
- Connections are listed in `core/service/connectors.py`. The page copy `ui/connections.js` is written by `scripts/connections.py`.
- KAVAL is not connected to I4C. Never write anything that suggests it is, and never add a link that carries a clue to an outside site.
- When sources disagree, no code may choose a winner. The rules return both sides, and a person settles it with a reason.
- Screen scripts share one page. `scripts/bundle.py` stops if two of them define the same function.

## Changes since version 3 (version 4)
- The owner asked for checks of real websites. "No real targets" now has one exception: `POST /api/v1/lab/jobs` with `yes:true`, sent only by the button that explains what happens. Never open a real site from a list, on a timer, at start-up or in a test. Nothing else in KAVAL goes online.
- Every real visit goes through `core/service/net.py`. It refuses private addresses, odd doors and anything but reading. Do not give the test browser another way out.
- Do not hide that the browser is a test browser, and never pass a captcha or a sign-in. "Downloads from reported URLs" stay blocked.
- Tests use the pretend internet in `qa/fakeweb.py`. For a check by hand, use only well-known honest sites.
- An answer from the address alone is "Not enough to tell", never "No strong warning signs".
- The AI may read a name, fill the form or point at words. The value and the answer always come from `core/*.js`.
- Weights live in `data/weights.yaml`. A wrong line keeps the first value and is shown on the page.
- `qa/unseen/` is frozen. Do not change a rule to raise a score there. If a list is used while writing a rule, make a new one and say so on the Proof page.

## Changes since version 4 (version 5)
- The owner approved a red-flag percentage. It says how many of the checks raised a warning, by weight. Everywhere it is shown, say that it is not a measure of guilt. "No numeric guilt scores" still holds for people and complaints.
- A check that could not be done is "unknown". It is left out of the percentage and counted beside it. A site nobody opened has no percentage.
- "Never on a timer" now has one exception: timed looks at one site, after an officer says yes for that site, with a gap and an end date. They run only while KAVAL is open, only through `core/service/net.py`, can be stopped, and each look is in the history.
- Red flags, website kinds and payment companies are in `core/risk.js`. The picture of one site is in `core/profile.js`. Codes in pictures are read by `core/qr.js`. The office's own settings live in `data/`, and a wrong line keeps the first value.
- A notice needs a twelfth check: an officer has confirmed the kind of website. The wording for Section 79(3)(b) stays a placeholder until the Wing approves it.
- Past DNS answers come only from KAVAL's own earlier checks. Do not write that KAVAL has outside DNS history.

## Changes since version 5 (version 6)
- The Patrol page reads a list of posts and site names for one kind of scam before anyone complains. The rules are in `core/patrol.js`, the invented practice pile in `core/pile.js`. The app runs them in its own Node program, `core/patrol-run.cjs`, and saves the result through `core/service/patrols.py`.
- A patrol reads and nothing else. It opens no site, goes nowhere online, writes no complaint and prepares no notice. Opening a site from the list is still one press by a person on the Check page.
- No score for a target. The order is: serious signs first, then how many lines, then how many different reasons. Every target shows its reasons. Lines without a strong sign "wait" and are never called safe.
- A value that turns up in three or more kinds of scam joins nothing.
- An officer's copy of a list lives in `data/patrol-in` only while it is read. It is deleted when the reading ends, when the officer stops it, and at the next start.
- `qa/unseen/patrol.py` holds three lists. FIRST and SECOND were used while writing rules. LATER was run once and is the only one on the Proof page. Do not change a rule after reading LATER.
- `/api/v1/health` reports 6.0 and the data file is version 5. Older files are copied first and then upgraded.

## Changes since version 6 (version 7)
- The owner approved a daily search of new website names. KAVAL reads the public certificate record of Let's Encrypt: names only. This is the second and last exception to "nothing goes online". It opens none of the found sites, asks no register about them, writes no complaint and prepares no notice.
- It starts only after a yes: once per search by hand, or once for the daily plan, which then runs until somebody turns it off. It runs only while KAVAL is open, can be stopped, and every search, stop and change of the plan is in the history. If the person who agreed loses the right to check websites, the plan ends. An administrator can switch the connection off, which also stops a running search.
- All reading goes through `RecordLine` in `core/service/net.py`. Do not add another host or path without the owner's yes. When the record says it is busy, KAVAL waits. Keep the User-Agent general.
- Say what share of the day was read. The record does not say whether a website is new or only renewed its certificate, and it holds only Let's Encrypt certificates. Do not write "every new website".
- A listed name is a reason to look, never proof. Names without a strong sign "wait".
- The rules in `core/names.js` were finished before LATER in `qa/unseen/names.py` was run. Do not change a rule after reading LATER. Real names from the record stay out of the repository. Only counts may be written down.
- Tests use the pretend record in `qa/fakeweb.py`, never the real one.
- `/api/v1/health` reports 7.0. The data file stays at version 5.

## Changes since version 7 (version 8)
- KAVAL reads two more kinds of reply: which account each payment ID pays into (`accounts`), and account statements (`statements`). The rules are in `core/money.js`, the routes in `core/service/money.py`, the pages in `ui/money.js`.
- KAVAL has no link to a bank, to NPCI or to a payment service. It reads files an officer brings. Do not write anything that suggests otherwise. The practice banks (A, B and C) and all their numbers are invented.
- Only a bank's written reply joins two payment IDs. Names that look alike are shown as a reason to ask and join nothing. An ID with two replies that name two accounts joins neither until an officer settles it. A payment service joins nothing.
- A shared account says where the money went. It never says who took it. Signs of a borrowed account are reasons to ask, with their limits written beside them. No score. The holder may be a victim.
- A full account number leaves the rules in two places only: the answer to `POST /accounts/number`, which needs the right `money` and a written reason and is kept in the history without the number, and the approved request for the bank. Everywhere else it is a bank code and four digits. Names, PAN, mobile numbers and addresses in a reply are never read.
- A bank request (`KBR-…`) needs a flagged complaint behind each question, a legal power typed by the officer, a file number and a second person. KAVAL never suggests a legal power and sends nothing.
- Money never changes the priority, the group or the type of a complaint.
- The single page keeps the practice bank answers out until somebody presses the button, so the moment can be shown on stage.
- `/api/v1/health` reports 8.0. The data file stays at version 5.

## Changes since version 8 (version 9)
- Police cases are a part of their own: `core/cases.js` reads records, `core/ask.js` answers questions, `core/casepile.js` holds the invented practice cases, `core/case-run.cjs` keeps them in memory for the app, and `core/service/` has `records.py`, `pdftext.py`, `casestore.py`, `casework.py` and `casepapers.py`. The page is `ui/cases.js`. The routes start with `/api/v1/dossiers`, because `/cases` belongs to complaints.
- The case part must work without the patrol and without a network. It must not import `net.py`. A test reads its code.
- A file in a case folder is only ever opened for reading. Its SHA-256 is taken before anything else. A folder of KAVAL, a whole drive and a folder on another computer are refused.
- Every line of an answer carries its file and row. An answer without a source is a fault. Show the source beside or under the line, never where a small screen cuts it off.
- Fixed rules answer. When they do not understand, they say so and offer buttons. A general answer to a narrow question is a wrong answer: see `vague` in `core/ask.js`. The AI may add one button and never an answer, because it was right on 8 of 60 hard questions.
- No answer says who is guilty. Patterns are signs to check. Sections of law come only when asked, marked as advice for the Legal Cell. KAVAL never fills in the legal power of a letter.
- The words of a question stay with the case. The history holds the case, what the question was about, the version of the rules and the fingerprint of the AI if it helped. Nothing from a case goes into a log file.
- The right `case` belongs to officers and supervisors. An officer sees their own cases. An administrator never gets it.
- When another person signs in, every page is emptied before the new one is drawn (`enter` in `ui/signin.js`). Anything a page remembers about a case or an account number must be forgotten there too. Each sign-in and sign-out starts a new turn in `ui/api.js`, and a late answer from an earlier turn is dropped.
- The styles of the Cases page start with `:where(#view-cases,#caseBox)`. A class name there may also be used on another page, so never leave that out.
- The screen locks after the time the administrator chose (30 minutes at first). Only the session, unlock, sign-out and password routes answer while it is locked.
- `qa/questions.py` holds three lists used while writing the rules. `LATER` in `qa/unseen/questions.py` was run once and is the one on the Proof page. Do not change a rule after reading `LATER`.
- `docs/TRACKER.md` compares KAVAL with the official requirements. `scripts/tracker.py` writes it. Change a state there only when the code and its test say so.
- `/api/v1/health` reports 9.0 and the data file is version 6. Older files are copied first and then upgraded.

## Changes since version 9 (version 10)
- A page on a shared service (Google Sites, a link page, a social network) stands alone under its full address. The name, age and server belong to the service, so those checks say "does not apply", and two pages are never joined because they use the same service.
- A daily file may hold 5,000 complaints or 20 MB. A line that cannot be used is left out and explained. The rest go in. A file with no usable line still changes nothing.
- KAVAL remembers clues (`core/known.js`, `core/service/memory.py`). A state such as "known to be fine" was said by a person. The memory itself never calls anything safe.
- An evidence file beside a complaint or a website (`core/service/proofs.py`) gets a SHA-256 and is withdrawn with a reason, never deleted. Programs and app files are not kept. Only their description is.
- An owner's name or an earlier server alone never joins two sites. An officer can take out a wrong link between sites, or a complaint from a group, with a reason, and put it back.
- The red-flag settings have a version and a print. Each answer keeps the one it used.
- `core/tests/flags.cjs` holds one page that must raise each red flag and one that must not. A new flag without both fails there. The line that names the receiver of money is left out when the receiver is compared with the site.
- Patrol has six kinds of scam. The four newer ones (loans, jobs, shopping, bills) list a line only when it is about that kind and has a strong sign. Their list is `qa/unseen/more.py`. `LATER` there was run once: 19 of 48. Do not change a patrol rule after reading it.
- A target that an officer keeps gets a number, `PF-0001`. It is not a complaint number and is never used twice. A website that only a patrol found shows "None" as its complaint. KAVAL offers a link when a complaint names the same clue, and only an officer makes it. A finding never becomes a complaint and never leads to a notice.
- `qa/measure.py` works in parts. A part that was not run keeps its old numbers, so run all of them before a release.
- `docs/TRACKER.md` now holds two lists: the hackathon brief, (a) to (p), and the one for police cases.
- `/api/v1/health` reports 10.0 and the data file is version 7. Older files are copied first and then upgraded, and findings kept earlier get their numbers.
