# KAVAL
A hackathon prototype for cyber patrolling in Tamil Nadu. It reads many scam complaints together, shows which ones belong to the same scam, checks the websites they name, and explains why. It also reads the call records and bank statements of one police case and answers questions about them. Officers make every decision. The practice data is invented.

**New here? Read [the very simple guide](guide/KAVAL-Guide.pdf).** Presenting it? Use [the slides](guide/KAVAL-Slides.pptx).

## Start
- **Show it to someone:** run `Start-Demo.cmd`. It makes a fresh practice copy, already filled in, and does not touch your own work.
- **Use it yourself:** run `Start-KAVAL.cmd`. The first start on a new computer needs Python 3.12 or newer and internet. After that it works offline at `http://127.0.0.1:8765`. Two things need internet: opening a real website, and searching the names of new websites. Both wait for your yes.
- **Just look:** open `KAVAL-Demo.html`. No setup, no internet, no sign-in, nothing saved.
- **Local AI (optional):** install Ollama and run `ollama pull qwen2.5vl:3b` once. KAVAL starts the AI when it is needed and stops it when KAVAL closes. Without it the rules still check websites. Only reading pictures, pointing at unclear words and the AI form stop.

## Patrol before a complaint
Open **Patrol**, choose one of six kinds of scam (trading, banking, loans, jobs, shopping, or bills and refunds), and choose a practice pile or your own list (CSV or text, up to 1 million lines or 400 MB). KAVAL keeps the lines about that kind of scam, looks for warning signs, and joins lines that share a payment ID, phone or site into one target. The first 20 come with their reasons in words. Keep a target, or say why it is not a scam. KAVAL remembers the answer the next time.

A target you keep gets its own number, such as PF-0001. It is not a complaint number. When a complaint names the same payment ID, phone or site later, KAVAL offers to link the two.

A patrol only reads. It opens no site. On this laptop 1 million invented lines take 5 to 8 seconds. The list has no score, and the lines behind it are "waiting", never "safe". In a test with 30 new posts about trading and banking scams it found 15. For the four newer kinds it found 19 of 48. So silence means nothing. The Proof page shows these numbers.

### New websites, every day
When a website gets a certificate, its name is written in a public record. KAVAL can read the record that Let's Encrypt keeps and list the names that copy an Indian bank, broker, shop or office, or that put money and a promise together.

- **By hand:** on Patrol choose **New websites, live**, then **Yes, read the names**.
- **Every day:** press **Set up the daily search**, choose the hour and tick the yes. It runs only while KAVAL is open. A missed day is searched soon after KAVAL opens. If the record does not answer, KAVAL tries three times that day. Results show as a yellow dot on **Patrol** and at the top of the list on **Today**.
- **How much:** 1 million certificates (2 to 5 minutes), 5 million, or the whole last day (about an hour). A smaller amount is spread evenly over the day, and the page says what share was read.
- **What leaves the computer:** only requests for parts of the record. Its keeper can see this computer's internet address. No clue, name or complaint is sent, and none of the listed sites is opened.
- **To stop it:** press **Stop** or **Turn off**. An administrator can switch the connection off for everybody on the Connections page.

On 25 December 2026 it read 1.2 million real names in 143 seconds, looked for banking scams and listed six. Nobody opened those sites, so they are reasons to look, not proven scams. On 40 invented scam names it had never seen, it listed 28.

## Follow the money
Two complaints can name different payment IDs that fill the same bank account. No complaint can show that. Only a bank can, so **Money trail** works with the bank's written answer.

1. **Ask.** **Bank requests** lists what to ask and whom. KAVAL writes the letter and an answer sheet. A second person approves it, and you carry it yourself.
2. **Bring the answer.** Add the bank's Excel or CSV file on **Money trail**. It can hold which account each payment ID pays into, the account statement, or both.
3. **Read the trail.** KAVAL puts the payment IDs together, shows where the money went next, what may still be there, and which payments fit no complaint yet.

In the practice data five complaints from five districts share nothing. The invented bank answer shows that all five paid into one account, opened six days before the first payment.

A link counts only when a bank wrote it down. Names that look alike join nothing. When two replies disagree, KAVAL waits for an officer. A shared account shows where the money went, not who took it. Full account numbers stay covered: an officer must write a reason to see one, and the history keeps it. KAVAL has no link to any bank or to NPCI.

## Ask a police case
**Cases** works on one crime number and one folder. It needs no complaint, no patrol and no internet.

1. **Open a case.** Type the crime number and choose the folder. KAVAL lists the files and waits. It never changes one.
2. **Read the files.** Call records, internet records, subscriber forms and bank statements, as CSV, Excel or a PDF with real text. KAVAL writes down the SHA-256 of a file before it reads it. Lines that cannot be used are counted and shown with the reason.
3. **Ask.** In English, Tamil or a mix: "Which calls were within 5 minutes of a payment?", "இரவில் யாருடன் பேசினார்?" Every line of the answer names its file and row, and one press opens that row. "only 3" goes on from the last question.
4. **Write.** Letters to a phone company or bank, a summary and a report, in Word, PDF and plain text. Your own Word file works too. Nothing is sent, and an old version is never replaced.

Fixed rules find and count everything. When they do not understand a question, KAVAL says so and shows the closest questions as buttons. The local AI may add one more button, never an answer. In a test with 60 questions it had never seen, KAVAL understood 52, said "I did not understand" to 8 and read none wrongly. We wrote those questions ourselves, so real ones will go worse.

An officer sees their own cases, a supervisor sees all, an administrator sees none. The screen locks after 30 minutes without work.

[The tracker](docs/TRACKER.md) shows each point of the hackathon brief and of the list for police cases, and whether KAVAL meets it. [About the AI](docs/MODEL.md) describes the model, its licence question and its limits.

## Check a real website
Type an address under **Check**. KAVAL reads the address first, without going online. If you press **Yes, open it twice**, it opens the page in a closed test browser as a computer and as a phone, compares the two, asks the public register how old the name is, and reads the name on the picture with the local AI. Fixed rules then give the answer. It never types, signs in, pays, downloads or passes a captcha. The site and the register can see this computer's internet address.

## Read a day's complaints
**Open complaints** takes an Excel or CSV file with up to 5,000 rows. Rows that KAVAL already has are left out. A line it cannot use is left out too, with the reason, and the rest go in. If a clue was seen before, in another complaint, a list, a notice or a patrol, the complaint says so.

You can keep a file, such as a bank slip or a photo, beside a complaint or a website. KAVAL writes down its SHA-256. If KAVAL linked two complaints or two sites that do not belong together, press **Wrong link** and say why.

The strength of each warning sign is in `data/weights.yaml`. Change it on the **Set the rules** page or in any text editor.

At the first start, choose **practice people** or make your own accounts. Practice people sign in with one press. Their password is public, so it works only in a copy that was set up for practice.

## Who can do what
| Role | Can | Cannot |
|---|---|---|
| Officer | Read, decide, check sites, look up clues, add bank answers, see a full account number with a reason, prepare papers, open their own cases | Approve papers or settle a serious disagreement |
| Supervisor | Everything an officer can, approve papers, and change the rules | Approve a paper they prepared |
| Auditor | Read everything and check the history | Change anything |
| Administrator | Add people, switch connections, change the rules, read the history, set when the screen locks | Decide, approve or open a case |

## How it is built
| Folder | What is in it |
|---|---|
| `core/*.js` | The rules: clues, look-alike sites, the website answer, patrols, groups, places, reply files, disagreements, notice and package checks, and the questions to a case. One copy, used by the page and by the app. |
| `core/service/` | The local app: accounts, connections, I4C look-ups, papers and approvals, history, website checks, AI reader. |
| `ui/` | The screens. Plain HTML, CSS and JavaScript with no outside libraries. |
| `qa/` | Practice data, unseen test complaints, measurements and tests. |
| `guide/` | The simple guide, the slides and their pictures. |
| `docs/` | The tracker of the official requirements, the description of the AI and the original build plan. |

The Python app runs the same JavaScript rules through the Node program that Playwright already installs. This differs from the plan, which was to rewrite the rules in Python. One copy cannot drift from the other.

## Checks
`.venv\Scripts\python.exe scripts\check.py` runs everything. Add `--ai` to include the local AI. It runs as many groups at once as the computer has memory for, and fewer on battery, so it takes between five minutes and half an hour. No test opens a real website: `qa\fakeweb.py` gives KAVAL a pretend internet instead.

`qa\story.py` clicks through the whole demo as two people. The app runs behind a wall that blocks every connection leaving the computer, and the test first proves that the wall works.

`qa\measure.py` measures accuracy again and updates the Proof page. Name a part to measure only that, for example `qa\measure.py patrol more`. After changing anything in `ui/` or `core/*.js`, run `scripts\bundle.py` to rebuild `KAVAL-Demo.html`. Never edit that file by hand. After changing `core/service/connectors.py`, run `scripts\connections.py` first. `scripts\tracker.py` writes the tracker.

## Limits kept on purpose
- **A patrol reads only the list it is given.** It is not connected to any social network or message app. The one exception is the search of new websites, which reads names from one public record after a person said yes. Websites with another company's certificate may be missing there, and the record also holds old websites that renewed theirs.
- **KAVAL is not connected to I4C or any other office.** People look up clues on the official site and write down the answer.
- The app listens on this computer only. The accounts separate people who share one computer. They are not a reason to put it on a network.
- The history shows if a saved step was changed. Someone who can write to the data folder could still rebuild the whole history. The fingerprints printed in approved papers are what would give that away.
- A real website is opened only after a person says yes, every time. Private and internal addresses are always refused.
- No answer means a site is safe. A site can recognise a test browser and behave well, and new tricks appear every day.
- **KAVAL is not connected to any bank, to NPCI or to a payment service.** It reads only the files an officer adds. The signs of a borrowed account use KAVAL's own starting limits. They need a bank's advice before real use.
- **The case part reads files and nothing else.** It says what the records hold, never who is guilty. Sections of law appear only when somebody asks, as advice for the Legal Cell. Scanned pages and old .xls files are refused with the reason.
- The case files are kept in one data file that is not encrypted. Turn on BitLocker in Windows before using anything real.
- Nothing is ever sent. Drafts are marked "not issued" and their legal wording is a placeholder.
- The officer ranks, the package reasons and the list of UPI endings need checking by someone who knows the current rules.
- The Tamil wording needs a check by a fluent reader.
