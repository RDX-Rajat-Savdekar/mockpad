from datetime import datetime, timedelta
from time import perf_counter

from tide.readings import Reading
from tide.report import rolling_high

SECONDS_ALLOWED = 1.0


def test_a_month_of_readings_stays_quick():
    start = datetime(2026, 3, 1)
    readings = [
        Reading("pier", start + timedelta(minutes=10 * n), (n * 37 % 101) / 50)
        for n in range(31 * 24 * 6)
    ]
    started = perf_counter()
    result = rolling_high(readings, "pier", hours=48)
    assert len(result) == len(readings)
    assert perf_counter() - started <= SECONDS_ALLOWED, "A month of readings took too long"
