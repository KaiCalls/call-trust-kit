"""
Pipecat adapter example (illustrative; fictional data).

Shows where call-trust-kit decisions plug into a Pipecat pipeline. The kit's pure
decisions (quiet hours, disclosure, opt-out) are produced by the kit (its CLI or a
port of the pure functions) and consumed here. No network calls.

Corresponding kit calls are noted inline, e.g.:
  checkQuietHours(...) -> { allowed, reason, nextAllowedTime }
  getRequiredDisclosure(...) -> { text, metadata }
  deriveConsentTransition(...) / classifyKeyword(...)
"""

STOP_KEYWORDS = {"STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT"}


# ── 1. Pre-call: gate the pipeline on the quiet-hours decision ─────────────────
class QuietHoursGate:
    """Wraps the kit's checkQuietHours() result, computed before the pipeline runs."""

    def __init__(self, quiet_decision: dict):
        # quiet_decision is the JSON from `call-trust` / the kit's checkQuietHours().
        self.quiet_decision = quiet_decision

    def allow_start(self) -> bool:
        return bool(self.quiet_decision.get("allowed"))


# ── 2. First bot turn: inject the disclosure text ─────────────────────────────
class DisclosureInjector:
    """Prepends the kit's getRequiredDisclosure().text to the first bot turn."""

    def __init__(self, disclosure_text: str):
        self.disclosure_text = disclosure_text
        self._injected = False

    def first_bot_turn(self, greeting: str) -> str:
        if self._injected:
            return greeting
        self._injected = True
        return f"{self.disclosure_text} {greeting}".strip()


# ── 3. Transcription frame: opt-out detection ─────────────────────────────────
def on_user_transcript(text: str, caller_phone: str) -> dict | None:
    token = "".join(ch for ch in text.upper() if ch.isalpha())
    if token not in STOP_KEYWORDS:
        return None
    # Mirrors deriveConsentTransition(current, { type: 'inbound_message', keyword }).
    return {
        "eventType": "opt_out",
        "phone": caller_phone,
        "channel": "voice",
        "reason": "consumer_request",
        "keyword": token,
        "source": "pipecat_transcription",
    }


if __name__ == "__main__":
    gate = QuietHoursGate({"allowed": True})
    print("allow_start:", gate.allow_start())

    injector = DisclosureInjector("You are speaking with an AI assistant for this business.")
    print("first turn:", injector.first_bot_turn("How can I help you today?"))

    print("opt-out:", on_user_transcript("stop", "+15555550150"))
