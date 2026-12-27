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
    for current in readings:
        if current.station != station:
            continue
        recent = [
            r.level
            for r in readings
            if r.station == station and current.time - window <= r.time <= current.time
        ]
        result.append((current.time, max(recent)))
    return result


def gaps(readings, station, every=timedelta(minutes=10)):
    """Where a station went quiet.

    Returns (last reading before, first reading after, how many are missing) for
    each gap, in time order.
    """
    raise NotImplementedError
