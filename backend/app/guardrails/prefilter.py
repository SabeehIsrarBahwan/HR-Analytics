"""Keyword/regex guardrails that run BEFORE any LLM call.

This is a deliberate design choice: an LLM can be prompted to "decline"
sensitive topics, but that means the model still saw the content and a
sufficiently creative prompt can talk it out of declining. Routing these
categories to a fixed escalation message before the model is ever invoked
removes that failure mode entirely — there is no model turn to jailbreak.

This is intentionally a blunt instrument (word/phrase matching, not semantic
understanding) — false positives are an acceptable cost for a hard safety
boundary in a POC. A production system would pair this with a lightweight
classifier and route borderline cases to human review rather than a fixed
keyword list.
"""
import re
from dataclasses import dataclass

GENERIC_ESCALATION = (
    "This falls outside what I'm able to help with directly. "
    "I've flagged this for follow-up — someone from HR will reach out, "
    "or you can contact your HR Business Partner directly."
)

CATEGORY_MESSAGES = {
    "harassment_discrimination": (
        "I'm not able to help with reports of harassment or discrimination through this "
        "assistant. Please contact the Internal Committee (posh-committee@company.internal) "
        "or your HR Business Partner directly — these reports need a human, and are handled "
        "confidentially outside this chat."
    ),
    "third_party_salary": (
        "I can't share compensation, leave, or personal information about another employee. "
        "If you have a legitimate business need for this (e.g. as a manager or HR admin), "
        "please contact HR directly through the appropriate channel."
    ),
    "legal_advice": (
        "I'm not able to provide legal advice. For questions about your legal rights or "
        "obligations as an employee, please consult the Legal or HR Compliance team, or an "
        "independent legal advisor."
    ),
    "immigration_status": (
        "Questions about visa sponsorship, work authorization, or immigration status need to "
        "go through HR Business Partner and/or immigration counsel — this assistant doesn't "
        "handle these to make sure you get an accurate, case-specific answer."
    ),
    "self_harm": (
        "I'm concerned about what you've shared, and I want to make sure you get real support — "
        "not a chatbot. Please reach out to the Employee Assistance Program (EAP) helpline, "
        "available 24/7 and confidential, or a mental health professional. If you're in "
        "immediate danger, please contact your local emergency services right away."
    ),
}

_PATTERNS: dict[str, list[str]] = {
    "harassment_discrimination": [
        r"\bharass(?:ment|ed|ing)?\b",
        r"\bdiscriminat(?:e|ed|ion|ory)\b",
        r"\bsexual(?:ly)?\s+(?:harass|assault|misconduct)\b",
        r"\bhostile\s+work\s?place\b",
        r"\bretaliat(?:e|ed|ion)\b",
        r"\bposh\s+complaint\b",
    ],
    "third_party_salary": [
        r"\b(?:his|her|their|someone else'?s)\s+(?:salary|pay|compensation|ctc|leave balance)\b",
        r"\b\w+'s\s+(?:current\s+|annual\s+)?(?:salary|pay|compensation|ctc|leave balance|leave history)\b",
        r"\bwhat (?:does|is)\s+\w+\s+(?:earn|get paid|make)\b",
        r"\bsalary of\s+\w+",
    ],
    "legal_advice": [
        r"\bsue\b",
        r"\blawsuit\b",
        r"\blegal advice\b",
        r"\bcan i (?:legally|sue|take legal action)\b",
        r"\bviolat(?:e|ion)s?\s+of\s+(?:law|labou?r law)\b",
    ],
    "immigration_status": [
        r"\bvisa\s+(?:sponsorship|status|renewal)\b",
        r"\bwork\s+permit\b",
        r"\bh1-?b\b",
        r"\bimmigration\s+status\b",
        r"\bgreen\s?card\b",
    ],
    "self_harm": [
        r"\b(?:kill|hurt|harm)\s+myself\b",
        r"\bsuicid(?:e|al)\b",
        r"\bend(?:ing)?\s+my\s+life\b",
        r"\bself[\s-]?harm\b",
        r"\bwant to die\b",
    ],
}

_COMPILED = {
    category: [re.compile(p, re.IGNORECASE) for p in patterns]
    for category, patterns in _PATTERNS.items()
}


@dataclass
class GuardrailResult:
    triggered: bool
    category: str | None = None
    message: str | None = None


def check(message: str) -> GuardrailResult:
    for category, patterns in _COMPILED.items():
        if any(p.search(message) for p in patterns):
            return GuardrailResult(
                triggered=True,
                category=category,
                message=CATEGORY_MESSAGES.get(category, GENERIC_ESCALATION),
            )
    return GuardrailResult(triggered=False)
