from datetime import datetime, timedelta

import pytest

from lockers.bank import LockerBank
from lockers.models import AlreadyReturned, Locker

MONDAY = datetime(2026, 3, 2, 9, 0)
DAY = timedelta(days=1)


def test_parcels_go_back_after_7_days_oldest_first():
    bank = LockerBank([Locker("S1", "small"), Locker("S2", "small"), Locker("S3", "small")])
    bank.store("second", "small", MONDAY + DAY)
    bank.store("first", "small", MONDAY)
    bank.store("recent", "small", MONDAY + 5 * DAY)
    assert bank.return_unclaimed(MONDAY + 9 * DAY) == ["first", "second"]


def test_exactly_7_days_is_not_too_long():
    bank = LockerBank([Locker("S1", "small")])
    bank.store("a", "small", MONDAY)
    assert bank.return_unclaimed(MONDAY + 7 * DAY) == []


def test_a_returned_parcel_frees_its_locker():
    bank = LockerBank([Locker("S1", "small")])
    bank.store("a", "small", MONDAY)
    bank.return_unclaimed(MONDAY + 8 * DAY)
    assert bank.store("b", "small", MONDAY + 8 * DAY) == "S1"


def test_a_customer_who_is_too_late_is_told_why():
    bank = LockerBank([Locker("S1", "small")])
    bank.store("a", "small", MONDAY)
    bank.return_unclaimed(MONDAY + 8 * DAY)
    with pytest.raises(AlreadyReturned):
        bank.collect("a", MONDAY + 8 * DAY)
