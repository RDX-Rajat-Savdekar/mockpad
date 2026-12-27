from dataclasses import dataclass
from datetime import datetime


@dataclass(frozen=True)
class Reading:
    station: str
    time: datetime
    level: float


def parse_line(line):
    station, time, level = line.split(",")
    return Reading(station.strip(), datetime.fromisoformat(time.strip()), float(level))


def load(lines):
    """Readings in time order, with corrections applied."""
    latest = {}
    for line in lines:
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        reading = parse_line(line)
        latest[reading.station, reading.time] = reading
    return sorted(latest.values(), key=lambda reading: reading.time)
