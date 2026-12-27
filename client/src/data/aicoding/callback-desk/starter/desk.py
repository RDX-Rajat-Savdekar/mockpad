from dataclasses import dataclass
from datetime import datetime, timedelta

TRY_AGAIN_AFTER = timedelta(minutes=15)
MAX_TRIES = 3


@dataclass
class Callback:
    phone: str
    name: str
    asked_at: datetime


class Desk:
    def ask(self, phone, name, now):
        """Add someone to the line. Asking again keeps their first place."""
        raise NotImplementedError

    def next_call(self, now):
        """The callback an agent should make now, or None if there is nobody to ring.

        Two agents must never be given the same person.
        """
        raise NotImplementedError

    def finish(self, callback, answered, now):
        """Record how the call went.

        If nobody answered, try again after 15 minutes. Give up after 3 tries.
        """
        raise NotImplementedError
