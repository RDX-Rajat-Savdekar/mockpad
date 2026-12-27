from datetime import date, datetime

from tide.readings import load
from tide.report import highest, rolling_high

MARCH_1 = date(2026, 3, 1)


def test_comments_and_empty_lines_are_ignored():
    assert len(load(["# pier log", "", "pier,2026-03-01T06:00,1.42"])) == 1


def test_a_correction_replaces_the_first_level():
    readings = load(["pier,2026-03-01T06:00,9.99", "pier,2026-03-01T06:00,1.42"])
    assert highest(readings, "pier", MARCH_1) == 1.42


def test_highest_level_with_two_stations():
    readings = load([
        "pier,2026-03-01T06:00,1.90",
        "pier,2026-03-01T06:10,1.40",
        "lighthouse,2026-03-01T06:00,0.70",
        "lighthouse,2026-03-01T06:10,0.80",
    ])
    assert highest(readings, "lighthouse", MARCH_1) == 0.80
    assert highest(readings, "pier", MARCH_1) == 1.90


def test_a_silent_day_has_no_highest_level():
    assert highest([], "pier", MARCH_1) is None


def test_rolling_high_forgets_old_levels():
    readings = load([
        "pier,2026-03-01T00:00,2.0",
        "pier,2026-03-01T01:00,1.0",
        "pier,2026-03-01T02:00,1.5",
        "pier,2026-03-01T03:00,1.2",
    ])
    assert rolling_high(readings, "pier", hours=1) == [
        (datetime(2026, 3, 1, 0), 2.0),
        (datetime(2026, 3, 1, 1), 2.0),
        (datetime(2026, 3, 1, 2), 1.5),
        (datetime(2026, 3, 1, 3), 1.5),
    ]
