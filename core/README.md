# Core rules: what the interface and QA can use

`core/engine.js` runs offline in the browser. It opens no links and uses no model. The v1 fields (`peers`, `excluded`, `priority`) behave exactly as in `demo-v0`. Everything below is additional.

    Kaval.parseCSV(text)                                    // unchanged, throws on bad input
    Kaval.analyze(rows)                                     // watchlist.status is "unknown"
    Kaval.analyze(rows, {watchlist: Kaval.demoWatchlist})   // invented .example list

Each result also carries:

    findings: [{kind, value, sourceField:"story", start, end, status, reason}]
    links:    [{otherId, status:"candidate"|"excluded", basis:["payee","contact"], reason}]
    watchlist: {status, reason, checks:[{host, status, reason, matches:[
                {reference, name, list, type, label, differences:[{at, expected, found}], reason}]}]}

**findings**
- `kind`: `url`, `domain`, `phone`, `whatsapp`, `telegram`, `upi`, `email`, `handle`.
- `story.slice(start, end)` is the original text. `value` is the tidied form. Two findings can cover the same text, such as a phone that is also a WhatsApp number.
- `observed`: written plainly. `inferred`: depends on nearby words. `unknown`: ambiguous, the officer decides. `excluded`: the complainant's own detail or a support contact.
- Never copy a finding into `payee`. The rules do not either.

**watchlist**
- `status`: `match`, `lookalike`, `unknown`, `no-match`. Never show `no-match` or `unknown` as safe.
- `checks` is sorted most serious first and the overall `status` is the first one. A genuine site sorts last, so it never hides a look-alike.
- A `match` with `list: "genuine"` is the real site. Do not colour it as a threat. Only `list: "reported"` means previously reported.
- `differences[].at` counts characters in `label`. An empty `expected` means an extra character and an empty `found` means a missing one.
- A bad watchlist entry throws, like a bad CSV.

## Requests
- **UI:** show the findings, link reasons and watchlist, and pass a watchlist to `analyze`. Print `reason` as text. Do not turn values into links.
- **QA:** the shared sample has no sites, phones or UPI IDs in its stories, so the demo has no findings to show. `core/tests/narratives.csv` has seven invented complaints that do. Proposal: add some to `qa/cases.csv` and `ui/sample.js` together.

## Tests
    node qa/test.cjs
    node core/tests/run.cjs

## Known limits
- The tests were written alongside the rules, so they do not measure accuracy. That needs QA's separate labelled set, with Tamil labels checked by a speaker.
- "Call my number 98765 43210", quoted from a scammer, is wrongly excluded as the complainant's own. It stays visible with its reason.
- Not read: `hxxp://` or `example[.]com`, Tamil digits, numbers in words, handles without `@`, text inside images.
- Encoded names (`xn--`) are reported as `unknown`, not compared.
- The UPI suffix list was written from memory. Check it against the NPCI list before relying on it.

## Groups, signs, trend and notices (campaigns.js, gate.js)
Load after engine.js.

- `Kaval.review(rows, {demoWatchlist:true})` runs everything and returns `{results, campaigns, notJoined, trend}`.
- **Groups.** Complaints join on one strong clue (payment ID, phone, reported contact, site, Telegram) or on two different weak ones (wording or amount, same imitated name, unclear handle). Wording and amount count as one clue because both come from the scammer's script. A clue seen in three or more kinds of scam is treated as a common service and joins nothing. `notJoined` says what was left apart and why.
- **Warning signs.** Each has the exact words that triggered it. An empty list never means safe.
- **Trend.** Compares two full seven-day windows. A type needs 5 complaints in one window and a change of 3 before it is called rising or falling.
- **Notice gate.** `Kaval.checkNotice(draft, facts)` returns twelve items, each `pass`, `block` or `unknown`. `ready` is true only when all pass. Ranks and reasons are settings for police to approve, not legal advice.

## Places, sources and packages (places.js, sources.js, gate.js)
- **Places.** `Kaval.placeOf(text)` turns a spelling into one of the 38 districts, or `''`. `Kaval.places(results, filters)` counts complaints per district, pairs of districts that share a scam, and what was left out. `Kaval.geojson(...)` writes the map file. Points are district centres, never the place where something happened.
- **Reply files.** `Kaval.readSource(id, rows)` returns `{records, warnings, left}`. Every line that is left out is counted and explained.
- **Clues.** `Kaval.clueTable(facts)` lists every clue with what each source said. A look-up counts only after two people agree. An answer older than seven days is marked old.
- **Disagreements.** `Kaval.disagreements(facts)` returns both sides, why it matters and what to do next. It has no winner field. `basis` is a fingerprint of the facts, so a settled one opens again when a fact changes.
- **Packages.** `Kaval.checkPackage(package, facts)` returns seven checks. `Kaval.shareable(result, detail)` removes or covers the complainant's details.

### Add a new kind of reply file
1. Describe its columns and status words in `SOURCES` in `core/sources.js`. Mark each column as needed or optional.
2. Add one `FileConnector` line to `ALL` in `core/service/connectors.py`, and a practice file with the same name in `qa/sources/`.
3. Run `scripts/connections.py`, `scripts/bundle.py` and `scripts/check.py`. The Connections page, the import, the practice button and the tests pick it up by themselves.

Something that is not a file needs a small class with a `state()` in the same list.

Tests: `run.cjs`, `groups.cjs` and `sources.cjs` in `core/tests/`.

## Money (money.js, service/money.py)
- `Kaval.money({results, campaigns, records, settled})` returns the accounts that payment IDs lead to, the IDs with two answers (`split`), names that only look alike (`likely`), IDs without an answer (`open`) and what to ask next (`asks`). `records` come from `Kaval.readSource('accounts', …)` and `Kaval.readSource('statements', …)`. No full account number is in what it returns.
- Each account lists its IDs with how sure the link is, the complaints behind them, money in and out, where it went, which payments fit a complaint, and `signs` with a reason for each. There is no score.
- `Kaval.MONEY_LIMITS` holds the limits for the signs: 80% gone within 24 hours, 6 payers in 48 hours, opened in the last 30 days, 3 payment IDs. They are starting values, not a rule from any bank.
- `Kaval.checkRequest(draft, facts)` returns six checks for a request to a bank. `Kaval.maskMoney(records)` covers account numbers in facts shown on a screen.
- `Kaval.accountNumber(records, id)` is the only function that gives a full number. Only `service/money.py` calls it, after a written reason or for an approved request.

Tests: `core/tests/money.cjs` and `qa/test_money.py`.

## Patrols (patrol.js, pile.js, patrol-run.cjs)
- `Kaval.patrol(category, {known, weights})` returns `{add, state, finish}`. Call `add` with each line, read `state` for the counts so far, and `finish` for the ranked targets. It keeps no line that shows no sign, so 1 million lines fit in about 160 MB.
- `Kaval.patrolReader(fileName, onLine)` reads a CSV or text file from pieces of any size. It picks the column that holds the posts and stops with a plain message if the file cannot be read.
- `Kaval.knownClues(results)` turns clues from complaints into something a patrol can look for.
- `Kaval.patrolKinds()` lists the kinds of scam. To add one, describe its words, names and signs in `core/patrol.js`, and add a practice story to `core/pile.js`.
- `Kaval.pile(i)` makes line `i` of the practice pile. The same number always gives the same line, so results can be compared.

Tests: `core/tests/patrol.cjs` and `qa/test_patrol.py`.

## New website names (names.js, service/daily.py)
- `Kaval.nameCase(category, host)` returns `null` when a name is not about the category, or `{signs}` with the reasons. No signs means the name waits. It is never called safe. The rules were finished before `LATER` in `qa/unseen/names.py` was run, so do not change them after reading that list.
- `Kaval.patrol(category, {record:true})` uses those rules in place of the ones for posts. `patrol-run.cjs` reads one certificate per line and runs both categories at once.
- `RecordLine` in `service/net.py` is the only way to the public record. It knows two hosts and one kind of path, follows no redirect and refuses private addresses.
- `service/daily.py` keeps the plan, the timer and the search. It spreads the files evenly over the last 24 hours, reads 16 at a time, and slows down when the record asks for it.

Tests: `core/tests/names.cjs` and `qa/test_daily.py`. They use the pretend record in `qa/fakeweb.py` and never the real one.

## Police cases (cases.js, ask.js, casepile.js, case-run.cjs, service/case*.py)
- `Kaval.readRecords(rows, only)` takes numbered lines `[[row, cells], …]`, works out the kind (`cdr`, `ipdr`, `caf`, `bank`) from the headings and returns `{kind, records, rejected, warnings}`. Each record keeps its row. A refused line keeps its reason.
- `Kaval.caseIndex(files)` puts the records of one case in order. Every other function takes this index.
- `Kaval.askCase(question, index, {last, known, others})` returns `{tool, args, say:{en,ta}, cols, rows, n}`. Each row has `src`, a list of `[file, row]`. `unread:true` means the question was not understood, and `tries` holds questions to press.
- `Kaval.readQuestion(question, index, last)` only understands. It is what the question lists in `qa/` test.
- `Kaval.caseFindings`, `Kaval.caseSteps` and `Kaval.caseStrip` give what stands out, what to do next and the picture of calls and payments.
- To add a search: write it in `TOOLS`, its words in `ASKED`, one line in `TOOL_HELP`, its button in `MEAN` and its hint words in `HINT`. Then run the lists again.
- `service/records.py` opens CSV, Excel and PDF files. `service/pdftext.py` reads the text of a PDF without an outside library. The row of a PDF line is page × 1000 + line.
- `service/casepapers.py` writes Word, PDF and text, and fills an officer's Word file at places written as `{{case number}}`.

Tests: `core/tests/cases.cjs` and `qa/test_cases.py`. 100,000 calls are read there in about 9 seconds.
