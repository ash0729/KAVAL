# KAVAL | Three-agent build and release plan
Tamil Nadu cyber patrolling prototype · 22 December 2026 to 5 January 2027 · all times IST

## 1. What you can show now
Open KAVAL-Demo.html in a desktop browser after extracting the ZIP. No account, server, model, package install or internet required for this version. Use Sample CSV to save the exact template. Use synthetic data only. Six rows demonstrate two different levels of corroboration and two misleading contact matches. Try the review script below before making changes. Keep an untouched copy outside the worktrees.

Implemented here: local CSV ingestion, validation, search, filtering, rule-based relationship review, contact exclusions, in-memory decisions, JSON export and browser print. The payee and role fields are supplied by the sample. Tamil and Tanglish display does not imply language understanding. There is no trained model, live website inspection, automatic extraction from free text, persistent DB, actual notice generation or XLSX support in this starter. This is an interactive baseline. Everything in future tickets is planned until tested. The plan uses the supplied PDF and described requirements. Reconcile with the original event brief before claiming completeness.

## 2. The basic architecture
The three paid assistants write the code. They do not have to be present in the final app. A worktree is a separate folder with its own branch and files backed by the same Git history. A contract is the list of fields and actions the components agree to exchange. A release candidate is a combined copy tested before it becomes main. The bundle is one generated HTML file that works offline.

| Person or model | Folder | Owns | Waiting for |
|---|---|---|---|
| Opus 5.5 extra-high when available | KAVAL-core | Rules, data, optional local AI, complex fixes | Nothing for C0–C2 |
| GPT-6.2 Sol | KAVAL-ui | Officer interface, navigation, print and accessibility | Uses existing sample immediately |
| DeepSeek Flash via Command Code | KAVAL-qa | Fixtures, automated and manual testing, metrics | Tests the existing sample immediately |
| Same Opus, separate scheduled session | KAVAL | Contracts, integration and release | Three tested SHAs |
| You | Presentation laptop | Confirm model access, review demo and choose release | One working build |

Give Opus roughly half of the engineering and review budget, Sol 30% and DeepSeek 20% as a starting allocation. These are planning estimates. Use high effort for ambiguous design, security review and merge failures. Use normal effort for simple edits. Never run multiple writers in one folder. No fourth paid model is needed.

## 3. Windows setup in order
1. Extract the ZIP into a short local path such as C:\Projects. The original folder should be C:\Projects\KAVAL with README.md directly inside. Keep outside existing repositories, shared cloud folders and synced production directories. Use Git for Windows, Python 3.12 and Node 22 or newer. The standalone demo needs none of these.
2. Open PowerShell in that folder. The scripts below use python. If your Windows installation provides py instead, use py -3.12 in place of python. Verify a Git commit identity is configured for later agent commits. Setup uses a temporary local author for the original starter commit only.

    git --version
    python --version
    node --version
    git config user.name
    git config user.email
    python scripts/check.py
    python scripts/setup.py
    git worktree list

Run setup once only. It creates main, demo-v0 and three sibling folders. If you already have a repository, copy the starter into a new independent folder first and use its history until you deliberately integrate with the old project. If setup stops halfway inspect git worktree list and retain all existing work. Do not rerun against existing trees.

3. For browser checks only, install Playwright once in a local virtual environment in the original folder. These downloads require internet during setup. Use the same interpreter by full path from sibling trees. Test offline after installing.

    python -m venv .venv
    .\.venv\Scripts\python.exe -m pip install playwright
    .\.venv\Scripts\python.exe -m playwright install chromium
    .\.venv\Scripts\python.exe scripts/check.py --browser

4. Sign in to Claude Code and Codex using your installed clients. Restart OpenBot if needed. Choose the local Claude Code and Codex providers. Select the requested models from the actual session lists and check effort availability. Record the exact model IDs in your private run notes. A chat subscription is not proof that a given client exposes the model.
5. On Windows check Get-Command cmdc,command-code -ErrorAction SilentlyContinue. The Windows system cmd.exe is unrelated. Start the installed Command Code CLI through cmdc, sign in if needed, choose /model and select the exact available DeepSeek Flash release. Use /acp to inspect the connection details. In OpenBot create a custom ACP agent, point the command to the actual installed Command Code launcher and supply the single argument acp. The official example uses command-code with args ["acp"]. Test agent detection and confirm selected model in the new session. If a PowerShell shim fails to launch use the vendor-supported executable or use Command Code interactively in KAVAL-qa. Do not paste keys into prompts. Go credits and provider rate limits still apply. Do not assume that the 12.14 build label is available.
6. Bind each agent to the exact sibling worktree in the table. If OpenBot creates its own workspace by default, choose or attach the existing folder and verify with git rev-parse --show-toplevel and git branch --show-current. If it cannot attach a folder, launch the corresponding authenticated CLI from that worktree. Send each the matching prompts/01, 02 or 03 file contents. Ask each to report its current folder and first passing check. No agent receives universal access to your PC.
7. Use prompts/04 only with the same Opus after its coding job stops. The source of truth is local Git commits, not chat memory. Only the lead regenerates and commits the release HTML. Do not schedule auto-publishing or unattended outbound actions.

## 4. First 46 hours
The demo target is before 25 December, interpreted as 24 December 2026. The full 15 days cannot fit into that window. Protect the ready baseline and add only tested features.

| IST | Core | Interface | QA | Release decision |
|---|---|---|---|---|
| Dec 22, 22:00–23:30 or immediately | C0 and C1 | U0 | Q0 | Save an untouched v0 now |
| Overnight to Dec 23, 09:00 | Extraction with spans | Review navigation | Seeded data | Each returns a tested commit |
| Dec 23, 09:00–12:00 | C1 edge cases | U1 and print | Q1 fixtures | Merge window 01 at noon |
| Dec 23, 13:00–19:00 | C2 watchlist | U2 findings | Q2 workflow tests | Window 02 at 19:00 |
| Dec 23, 20:00–Dec 24, 09:00 | Fix priority defects | Accessibility | Offline regression | Freeze candidate at 09:00 |
| Dec 24, 09:00–12:00 | C3 | U3 | Q3 | Last fixes only |
| Dec 24, 12:00–16:00 | Integration | Projector check | Fresh-copy check | Tag demo-dec24 if green |
| Dec 24, 16:00–19:00 | Standby | Record walkthrough | Verify backups | Rehearse twice, present by evening |

If starting late, keep v0. Cut animation, extra charts, model integration and secondary screens first. Do not waive evidence, role exclusions, usable import, export or honest demo labels. If the event requires a missing feature, explicitly mark it pending.

## 5. Full 15-day programme
| Day | Opus | Sol | DeepSeek | Acceptance |
|---|---|---|---|---|
| 1 · Dec 22 | Contract and baseline | Visual audit | Test baseline | Three distinct branches |
| 2 · Dec 23 | Extraction and domain checks | Evidence and navigation | 30/500-row samples | Integrated CSV walkthrough |
| 3 · Dec 24 | Freeze candidate | Print and rehearse | Offline clean copy | Backup and live demo |
| 4 · Dec 25 | FastAPI and JSON examples | Adapter with fixture mode | Contract tests | One batch round trip |
| 5 · Dec 26 | XLSX mapping and limits | Sheet preview and error states | Malformed files | Bad import leaves data intact |
| 6 · Dec 27 | SQLite, event history | Decision history | Restart and duplicate import | No duplicate counts |
| 7 · Dec 28 | Roles, normalisation, language rules | Highlight spans and corrections | Language labels | Ambiguity goes to review |
| 8 · Dec 29 | Candidate links and exclusions | Evidence graph | False merges | Shared help line never sufficient |
| 9 · Dec 30 | Campaign features, timeline, trend | Compare windows | Sparse histories | No unsupported growth alarm |
| 10 · Dec 31 | Paired fixture comparison | Side-by-side evidence | Benign layout controls | Explain discrepancy or unknown |
| 11 · Jan 1 | Bounded optional local model | Cited answers and fallback | Untrusted instructions | No tool or decision side effects |
| 12 · Jan 2 | Draft checklist and provenance | Watermarked internal export | Stale/missing input | Block incomplete drafts |
| 13 · Jan 3 | Tune based on development errors | Accessibility and speed | Unseen evaluation | Report counts and gaps |
| 14 · Jan 4 | Package dependencies | Presentation layout | Clean-machine run | Start offline after setup |
| 15 · Jan 5 | Release tag and rollback | 90-second recording | Final report | Rehearsed demo, no open blockers |

For a ten-day build end on Dec 31 with the D10 scope. Use deterministic rules and the manual review export. Move optional model, notices, QR/OCR and deeper semantic clustering to the next milestone. Keep the release test even if it costs a feature. Verify event submission dates and abstract format separately.

## 6. Running in the background
Use OpenBot's queues or equivalent bounded jobs. Keep the PC awake, powered, connected while coding and locked when unattended. Check that a queued task actually resumes in your setup before relying on it. Agents can use remote providers while coding. Input only synthetic data. Give each a single ready ticket and a queue of independent follow-ons. Use 60–90 minute checkpoints and two reviews daily after Dec 24, at 10:00 and 19:00 IST. At each checkpoint commit a coherent slice, name remaining tests, and stop if the next task depends on another branch. Never repeatedly poll on paid models. On rate limit save progress, wait for the provider's reset and resume from the handoff. No budget assumptions or automatic top-ups. Do not disable permission prompts to make the machine run continuously.

Suggested queue message for each model

> Read your role prompt and AGENTS.md. Execute the earliest unblocked ticket for today within the assigned folder. Return the agreed handoff with git SHA, commands, measured outcomes and limitations. Continue only into a queued independent ticket. If blocked, record the smallest reproduction. No publication, live targets, account changes or destructive operations. Stop before the integration window.

When agents disagree, the agreement and executable tests win over confidence. If a test conflicts with the brief, pause that feature and have the lead document the decision. A stalled QA provider can be covered by running the supplied tests from main. A stalled UI provider leaves the original interface available. A stalled core provider leaves the deterministic baseline available.

## 7. Demonstration and release gates
0–15 seconds · Open the local file. Identify the six synthetic complaints and two shared payees. Explain that these are triage leads.
15–35 seconds · Select TN-044 and compare TN-045. Both share the same reported contact and payee. The review priority is High.
35–55 seconds · Search Salem. TN-043 shares a support contact with TN-041. Show the exclusion. Search Madurai to demonstrate a shared payee where a contact also appears in a victim field.
55–75 seconds · Flag one record for review. Export the JSON, open it locally, and show the reason, source ID and reviewer timestamp. Print to PDF if available.
75–90 seconds · Clear search, import the sample again and show validation. Explain that supplied roles, rule-based priorities and synthetic examples are the current boundary. Do not present the development models as runtime AI.

Before the presentation require no horizontal scrolling on the projector, legible Tamil using an installed Tamil font, no network requests, exactly two High, two Review and two Routine sample records, an excluded support match, a disabled JSON export before decision, correct exported ID, bad import preserving prior data, and two complete rehearsals. Keep a second HTML copy and a short screen recording. If browser testing fails, do not promote the candidate. Use a previously rehearsed version.

## 8. Evaluation and stretch tasks
Track each metric with numerator, denominator, build SHA, dataset seed, laptop spec and elapsed time. Keep held-out campaigns separate from tuning examples. Track extraction precision TP/(TP+FP), recall TP/(TP+FN) and F1 by identifier and language. Count incorrect pair proposals separately from missed links. Report unknowns and excluded cases. Compare review time on matched synthetic tasks with and without assistance. Do not claim real police time savings. For a technical target try 500 rows in under two seconds for rule processing on the presentation laptop. Measure first. Label empty denominators unavailable.

Only after the gates pass add optional screenshot OCR or QR reading on local test images, never open decoded URLs. For investment context show an absent validated-handle pattern as a verification reminder only. An offline format match cannot verify SEBI registration. Use officer corrections as reviewed examples, never silently retrain. Compare priority with one evidence item removed. Keep notice templates editable and pending qualified review. No claim of legal validity, no officer impersonation, no external send and no genuine case data in this prototype.

## References for setup
- [OpenBot providers, custom ACP and Windows](https://github.com/krunstudio/openbot)
- [Command Code ACP](https://commandcode.ai/docs/acp), [interactive model selection](https://commandcode.ai/docs/interactive-mode) and [Go limits](https://commandcode.ai/docs/plans/go)
- [Git worktree](https://git-scm.com/docs/git-worktree)
- [Research on untrusted phishing-page content](https://arxiv.org/abs/2602.05484)
