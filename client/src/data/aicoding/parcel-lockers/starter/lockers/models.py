from dataclasses import dataclass
from datetime import datetime

SIZES = ("small", "medium", "large")


class NoLockerFree(Exception):
    pass


class UnknownCode(Exception):
    pass


class AlreadyReturned(Exception):
    """The parcel went back to its sender."""


@dataclass
class Parcel:
    code: str
    size: str
    stored_at: datetime


@dataclass
class Locker:
    name: str
    size: str
    parcel: Parcel | None = None

    def fits(self, size):
        return SIZES.index(size) <= SIZES.index(self.size)
