from datetime import datetime, timedelta

import pytest

from lockers.bank import LockerBank
from lockers.models import Locker, NoLockerFree, UnknownCode

MONDAY = datetime(2026, 3, 2, 9, 0)


def wall():
    return LockerBank([Locker("L1", "large"), Locker("M1", "medium"), Locker("S1", "small"), Locker("S2", "small")])


def test_a_parcel_can_be_collected_once():
    bank = wall()
    bank.store("ax7", "small", MONDAY)
    assert bank.collect("ax7", MONDAY) == 0
    with pytest.raises(UnknownCode):
        bank.collect("ax7", MONDAY)


def test_late_pickup_costs_50_cents_per_day_started():
    bank = wall()
    bank.store("ax7", "small", MONDAY)
    assert bank.collect("ax7", MONDAY + timedelta(days=4, hours=1)) == 100


def test_a_small_parcel_never_goes_in_a_bigger_locker_while_a_small_one_is_free():
    bank = wall()
    assert bank.store("a", "small", MONDAY) == "S1"
    assert bank.store("b", "small", MONDAY) == "S2"
    assert bank.store("c", "small", MONDAY) == "M1"


def test_a_large_parcel_still_fits_after_a_busy_morning():
    bank = wall()
    bank.store("a", "small", MONDAY)
    bank.store("b", "medium", MONDAY)
    assert bank.store("c", "large", MONDAY) == "L1"


def test_a_full_wall_turns_parcels_away():
    bank = LockerBank([Locker("S1", "small")])
    with pytest.raises(NoLockerFree):
        bank.store("a", "large", MONDAY)
