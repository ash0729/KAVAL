# KAVAL
A hackathon prototype for cyber patrolling in Tamil Nadu. It reads many scam complaints together, shows which ones belong to the same scam, and explains why. An officer makes every decision. All data here is invented.

**New here? Read [the very simple guide](guide/KAVAL-Guide.pdf).**

## Start
- **Just look:** open `KAVAL-Demo.html`. No setup, no internet, nothing saved.
- **Use everything:** run `Start-KAVAL.cmd`. The first start on a new computer needs Python 3.12 or newer and internet. After that it works offline at `http://127.0.0.1:8765`.
- **Local AI (optional):** Ollama with `qwen2.5vl:3b`. Everything except reading screenshots and filling the AI form works without it.

## How it is built
| Folder | What is in it |
|---|---|
| `core/*.js` | The rules: clues, look-alike sites, groups, warning signs, trends, notice checks. One copy, used by the page and by the app. |
| `core/service/` | The local app: Excel import, saved decisions, chained history, Site lab, AI reader, drafts, evidence pack. |
| `ui/` | The screens. Plain HTML, CSS and JavaScript with no outside libraries. |
| `qa/` | Practice data, unseen test complaints, measurements and tests. |
| `guide/` | The simple guide and its pictures. |
| `docs/PLAN.md` | The original build plan. |

The Python app runs the same JavaScript rules through the Node program that Playwright already installs. This differs from the plan, which was to rewrite the rules in Python. One copy cannot drift from the other.

## Checks
`.venv\Scripts\python.exe scripts\check.py` runs everything in about two minutes. Add `--ai` to include the local AI.

`.venv\Scripts\python.exe qa\measure.py` measures accuracy again and updates the Proof page. After changing anything in `ui/` or `core/*.js`, run `scripts\bundle.py` to rebuild `KAVAL-Demo.html`. Never edit that file by hand.

## Limits kept on purpose
- The app listens on this computer only. It has no accounts, so do not put it on a network.
- The Site lab opens only the ten practice sites in `core/service/practice_sites.py`. Every other address is refused.
- Nothing is ever sent. Drafts are marked "not issued" and their legal wording is a placeholder.
- The list of UPI endings and the officer ranks need checking by someone who knows the current rules.
- The Tamil wording needs a check by a fluent reader.
