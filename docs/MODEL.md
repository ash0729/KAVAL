# The AI inside KAVAL
Most of KAVAL is not AI. Fixed rules in `core/*.js` read the records, count, compare and write the answers. A small AI on the same computer helps in five places. It never answers a question about a case, and it never says whether a website or a person can be trusted.

## What is used
| | |
|---|---|
| Base model | Qwen2.5-VL, 3B size, made by the Qwen team of Alibaba |
| Name in Ollama | `qwen2.5vl:3b`, 4-bit (Q4_K_M), about 3.2 GB |
| Fingerprint | `fb90415cde1ef08aa669ae74b082d49b158729b6db1ab183c941417d507e71a1`. KAVAL writes down the fingerprint of the copy that is really on the computer. |
| Changed by us? | No. It is used as it comes. Nothing was trained, and KAVAL never trains it on a case. |
| Runs with | Ollama, on this computer only, at `127.0.0.1:11434` |
| Rules version | `KAVAL rules 10.0`. It stands in the history beside every question and paper of a case. |

**The licence is not settled.** The copy from Ollama carries the Apache 2.0 licence. The maker's own page for the 3B size names the "Qwen Research License". Somebody must clear this up before any use outside a hackathon, or KAVAL needs another model. The name of the model is one line in `core/service/reader.py`.

## What it does
| Place | What the AI gets | What it may give back | What the rules do with it |
|---|---|---|---|
| Check a website | A picture of the page | The name it reads | Compared with the list of real names |
| The form on that page | The text of the page | Five short facts | A fact that is not on the page is thrown away |
| Check a message | A picture of a chat | The words | An officer reads and corrects them first |
| One complaint | The story | Places that look like a clue | The value comes from the rules, and an officer confirms it |
| A question about a case | The question and the names of 22 searches. No record. | One name from that list | Becomes one more button. An officer must press it. |

If the AI is missing or switched off, these five stop and everything else works.

## Languages
Tamil, English and Tamil in English letters. The fixed rules read all three. The AI is weak in Tamil.

## How well it works
`qa/measure.py` and `qa/measure_ai.py` measure it, and the Proof page shows the result.

- **Questions about a case, rules only:** 60 new questions, run one time: 52 right, 8 "I did not understand", none wrong. Two lists before it went worse, with 40 and 28 of 60 right. They were then used to improve the rules, so they no longer count.
- **The same task for the AI:** 60 questions that the rules had not read right: 8 right, 10 wrong, 42 without a choice. So it may only suggest.
- **Refusing:** questions that the records cannot answer, such as "is the victim married", got no answer.
- **Made-up facts:** every line of an answer is taken from a row of a file, and a test opens those rows. In the test it made up nothing.
- **Hidden messages to AI:** the plain AI called 6 of 8 scam pages safe when the page told it to. KAVAL does not ask it that.

We wrote all the questions and invented all the records. Officers will ask in other words, so expect a lower score until they have tried it.

## What it needs
Tried on one Windows laptop with 16 GB of memory and 8 cores. The AI takes about 5 to 6 GB while it is awake. Without the AI, 8 GB should be enough, but we have not tried that.

## Do not use it for
Deciding who is guilty, clearing a website, choosing a section of law without the Legal Cell, or reading scanned papers.
