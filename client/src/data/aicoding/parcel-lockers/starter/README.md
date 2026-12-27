# Parcel lockers

A shop has a wall of lockers for parcel pickup. A courier stores a parcel and the
customer collects it later with a code.

- `lockers/models.py`: lockers, parcels and the errors
- `lockers/fees.py`: what a late customer pays
- `lockers/bank.py`: storing and collecting

## Rules

- A parcel goes in the smallest free locker it fits in. If several are the same
  size, use the one that comes first in the wall.
- Pickup is free for 3 days. After that it costs 50 cents for each day started.
