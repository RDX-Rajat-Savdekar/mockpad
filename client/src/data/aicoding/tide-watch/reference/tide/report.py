from collections import deque
from datetime import timedelta


def highest(readings, station, day):
    """The highest level at a station on one day, or None if it sent nothing."""
    levels = [r.level for r in readings if r.station == station and r.time.date() == day]
    return max(levels, default=None)


def rolling_high(readings, station, hours=6):
    """For each of the station's readings, the highest level in the hours before it.

    The reading itself counts, and so does one from exactly `hours` ago.
    """
    window = timedelta(hours=hours)
    result = []
    # Levels fall from left to right, so the first is always the highest. A reading
    # lower than a newer one can never be the highest again and is dropped.
    candidates = deque()
    for current in readings:
        if current.station != station:
            continue
        while candidates and candidates[-1].level <= current.level:
            candidates.pop()
        candidates.append(current)
        while candidates[0].time < current.time - window:
            candidates.popleft()
        result.append((current.time, candidates[0].level))
    return result


def gaps(readings, station, every=timedelta(minutes=10)):
    """Where a station went quiet.

    Returns (last reading before, first reading after, how many are missing) for
    each gap, in time order.
    """
    times = [r.time for r in readings if r.station == station]
    found = []
    for before, after in zip(times, times[1:]):
        missing = round((after - before) / every) - 1
        if missing > 0:
            found.append((before, after, missing))
    return found
