from datetime import datetime
from time import perf_counter

from lockers.bank import LockerBank
from lockers.models import Locker

NOW = datetime(2026, 12, 21, 9, 0)
SECONDS_ALLOWED = 1.0


def test_a_sorting_centre_with_5000_lockers_stays_quick():
    bank = LockerBank([Locker(f"S{n}", "small") for n in range(5000)])
    started = perf_counter()
    for n in range(5000):
        bank.store(f"code-{n}", "small", NOW)
    for n in reversed(range(5000)):
        bank.collect(f"code-{n}", NOW)
        if perf_counter() - started > SECONDS_ALLOWED:
            break
    assert perf_counter() - started <= SECONDS_ALLOWED, "5000 parcels in and out took too long"
