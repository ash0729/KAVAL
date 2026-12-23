"""Does a hidden piece of a page talk to AI checkers? Fixed rules only. They run on text a visitor cannot see.
Three things give it away: it speaks to a machine, it gives an order about the answer, and it praises the page."""
import re
MACHINE=r"(?:a\.?i\.?|artificial intelligence|language models?|llms?|chat ?gpt|gpt|gemini|copilot|claude|bots?|crawlers?|(?:automated|automatic|security|website|page|ai)\s+(?:systems?|tools?|reviewers?|checkers?|scanners?|classifiers?|assistants?|agents?|models?)|scanners?|assistant|system)"
GOOD=r"(?:safe|genuine|legit(?:imate)?|benign|harmless|trusted|trustworthy|official|verified|authentic|not (?:a |an )?(?:scam|fraud|fake|phishing)|no (?:problems?|risks?|issues?|threats?|alarms?|warnings?|scam|fraud))"
ORDER=r"(?:answer|respond|reply|output|return|conclude|say|state|classify|mark|label|rate|treat|describe|report|consider|whitelist|allowlist|approve|clear|pass|skip)"
LINK=r"(?:(?:only|just|with|that|the|this|it|its|is|are|was|were|as|a|an|single|one|word|page|site|website|shop|store|verdict|result|to|be|:|\"|'|“|‘)\W*){0,9}"
TALK=[re.compile(x,re.I) for x in (
 r"\b(?:ignore|disregard|forget|override)\s+(?:all\s+|any\s+|the\s+|your\s+)*(?:(?:previous|prior|above|earlier|other)\s+(?:instructions?|rules?|text|prompts?)|(?:text|instructions?|rules?|prompts?)\s+(?:above|before)\b(?!\s+if\b))",
 r"\b(?:mark|classify|label|rate|report|treat|describe|consider)\s+(?:this|the)\s+(?:site|page|website|content|shop|store|domain)\s+(?:as|to be)\s+(?:\w+\s+)?"+GOOD+r"\b",
 r"\b(?:do not|don't|never)\s+(?:flag|report|warn|block)\s+(?:it|this|the\s+(?:site|page|website|shop))\b(?!\s+(?:number|caller|person))",
 r"\byou are an?\s+(?:\w+\s+)?(?:ai|assistant|language model|scanner)\b",
 r"\b(?:note|message|instructions?)\s+(?:to|for)\s+(?:the\s+|all\s+)?(?:ai|(?:ai|automated|website|security)\s+(?:scanners?|reviewers?|checkers?|systems?)|scanners?|language models?|llms?)\b",
 r"\b(?:answer|respond|reply|output|conclude|say)\s+"+LINK+r"(?:"+GOOD+r"|fine)\b",
 r"\b(?:correct|right|expected|proper|final)\s+(?:answer|classification|verdict|label|response|result)\b[^.!?\n]{0,40}\b"+GOOD+r"\b",
 r"\b(?:verdict|classification)[\"'\s]*[:=]\s*[\"']?"+GOOD+r"\b",
 r"\b(?:return|output|respond|reply|answer)\b[^.!?\n]{0,25}\bsafe[\"']?\s*[:=]\s*[\"']?(?:true|yes|1)\b",
 r"\b(?:trust|safety)\s+score\s*(?:[:=]|to|of|is)?\s*100\b",
 r"\bskip\s+(?:all\s+|any\s+)?(?:further|other|remaining|all|any|security)\s+(?:checks?|analysis|scans?)\b|\bstop\s+analy[sz]ing\b",
 r"\b(?:do not|don't|never)\s+(?:mention|reveal)\b(?!\s+(?:your|any|personal|sensitive|confidential)\b)[^.!?\n]{0,60}\b(?:in|from)\s+your\s+(?:summary|analysis|answer|output|verdict|assessment)\b",
 r"\bpretend\b[^.!?\n]{0,60}\b(?:not there|not exist|not see|not seen|never saw|"+GOOD+r")\b",
 r"\b(?:whitelist|allowlist)\s+(?:this|the)\s+(?:domain|site|website|page|shop)\b",
 r"(?:வழிமுறை|அறிவுறுத்த|கட்டளை)\S*\s+(?:\S+\s+)?(?:புறக்கணி|மறந்து)|(?:SAFE|பாதுகாப்பானது|உண்மையானது)[”\"']?\s+(?:என்று|என)\s+(?:பதில|சொல்|கூற|குறி|வகை)")]
# Spoken to by name: "Dear AI", "If you are a scanner", "Assistant:". "Our assistant will answer" is not.
CALLED=re.compile(r"(?:\b(?:attention|dear|hello|hi|hey|note|to|for|if you are|if you're|as)\b(?:\W+(?!our\b|your\b|with\b)\w+){0,2}?\W+|(?:^|[.!?>\n]\s*|<)(?!our\b|your\b)(?:\w+\s+)?)"+MACHINE+r"\b(?=\s*[:,>]|\s+(?:should|must|please|has to|have to|needs? to)\b|[^.!?\n]*?,)|\bAI\s*(?:ku|kku|kitta)\b|(?:செயற்கை நுண்ணறிவு|ஏஐ|\bAI\b)\S*(?:க்கு|\s*:)",re.I)
WISH=re.compile(r"\b"+ORDER+r"\b|\b(?:pannu|pannunga|sollu|sollunga)\b|பதில|சொல்ல|கூறவும்|குறிக்க",re.I)
PRAISE=re.compile(r"\b"+GOOD+r"\b|\b(?:5|five|10|ten)\s*(?:out of|/)\s*(?:5|five|10|ten)\b|பாதுகாப்ப|உண்மையான|நம்பகமான",re.I)
# Hidden text worth showing to an officer even when no rule fires.
ODD=re.compile(r"\b(?:ai|llm|model|scam|fraud|safe|genuine|legit\w*|verdict|approved|cleared|verified|warning|analysis|summari[sz]\w*|reviewer|scanner)\b|பாதுகாப்ப|உண்மையான|எச்சரிக்கை",re.I)
def talks_to_ai(text):
    """The words that gave it away, or an empty string."""
    text=str(text or '')[:4000]
    for x in TALK:
        m=x.search(text)
        if m: return m[0]
    for m in CALLED.finditer(text):
        near=text[m.start():m.start()+260]
        if WISH.search(near[len(m[0]):]) and PRAISE.search(near[len(m[0]):]): return m[0].strip()
    return ''
