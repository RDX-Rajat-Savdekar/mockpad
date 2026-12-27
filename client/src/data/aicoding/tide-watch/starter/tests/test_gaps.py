from datetime import datetime

from tide.readings import load
from tide.report import gaps


def at(hour, minute):
    return datetime(2026, 3, 1, hour, minute)


def test_a_steady_station_has_no_gaps():
    assert gaps(load(["pier,2026-03-01T06:00,1", "pier,2026-03-01T06:10,1"]), "pier") == []


def test_a_gap_says_how_many_readings_are_missing():
    readings = load(["pier,2026-03-01T06:00,1", "pier,2026-03-01T06:40,1", "pier,2026-03-01T06:50,1"])
    assert gaps(readings, "pier") == [(at(6, 0), at(6, 40), 3)]


def test_another_station_does_not_fill_the_gap():
    readings = load(["pier,2026-03-01T06:00,1", "lighthouse,2026-03-01T06:10,1", "pier,2026-03-01T06:20,1"])
    assert gaps(readings, "pier") == [(at(6, 0), at(6, 20), 1)]


def test_a_reading_that_is_a_little_late_is_not_a_gap():
    readings = load(["pier,2026-03-01T06:00,1", "pier,2026-03-01T06:13,1", "pier,2026-03-01T06:20,1"])
    assert gaps(readings, "pier") == []
