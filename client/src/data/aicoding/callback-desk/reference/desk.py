from dataclasses import dataclass
from datetime import datetime, timedelta

TRY_AGAIN_AFTER = timedelta(minutes=15)
MAX_TRIES = 3


@dataclass
class Callback:
    phone: str
    name: str
    asked_at: datetime
    language: str = "en"
    not_before: datetime | None = None
    tries: int = 0
    with_agent: bool = False


class Desk:
    def __init__(self):
        self.open = {}  # phone -> Callback, in the order people asked

    def ask(self, phone, name, now, language="en"):
        """Add someone to the line. Asking again keeps their first place."""
        self.open.setdefault(phone, Callback(phone, name, now, language))

    def next_call(self, now, languages=("en",)):
        """The callback an agent should make now, or None if there is nobody to ring.

        Two agents must never be given the same person.
        """
        for callback in self.open.values():
            resting = callback.not_before and now < callback.not_before
            if not callback.with_agent and not resting and callback.language in languages:
                callback.with_agent = True
                return callback
        return None

    def finish(self, callback, answered, now):
        """Record how the call went.

        If nobody answered, try again after 15 minutes. Give up after 3 tries.
        """
        callback.tries += 1
        callback.with_agent = False
        callback.not_before = now + TRY_AGAIN_AFTER
        if answered or callback.tries >= MAX_TRIES:
            del self.open[callback.phone]

    def stranded(self, languages):
        """People nobody on shift can talk to, longest wait first."""
        return [callback for callback in self.open.values() if callback.language not in languages]
