from datetime import datetime
from time import perf_counter

from lockers.bank import LockerBank
from lockers.models import Locker

NOW = datetime(2026, 12, 21, 9, 0)
PARCELS = 5000
SECONDS_ALLOWED = 0.5


def test_a_sorting_centre_with_5000_lockers_stays_quick():
    bank = LockerBank([Locker(f"S{n}", "small") for n in range(PARCELS)])
    started = perf_counter()
    for n in range(PARCELS):
        bank.store(f"code-{n}", "small", NOW)
        assert perf_counter() - started <= SECONDS_ALLOWED, f"Only {n} of {PARCELS} parcels stored in time"
    for n in reversed(range(PARCELS)):
        bank.collect(f"code-{n}", NOW)
        assert perf_counter() - started <= SECONDS_ALLOWED, f"{n} parcels were still waiting when time ran out"
