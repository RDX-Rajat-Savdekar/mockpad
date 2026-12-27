# Tide watch

Harbor staff read water levels from small stations along the coast. Each station
sends a line of text every 10 minutes:

    station,time,level in metres
    pier,2026-03-01T06:00,1.42

- `tide/readings.py`: turns those lines into readings
- `tide/report.py`: answers questions about one station

## Rules

- Lines starting with `#` and empty lines are ignored.
- A station may send the same time twice to correct a level. The last one counts.
