from datetime import timedelta
from heapq import heapify, heappop, heappush

from .fees import late_fee
from .models import SIZES, AlreadyReturned, NoLockerFree, Parcel, UnknownCode

KEEP_FOR = timedelta(days=7)


class LockerBank:
    """A wall of lockers, in the order they are mounted."""

    def __init__(self, lockers):
        self.lockers = list(lockers)
        self.free = {size: [] for size in SIZES}  # size -> heap of positions in the wall
        self.position_of = {}  # code -> position of the locker holding it
        self.returned = set()
        for position, locker in enumerate(self.lockers):
            if locker.parcel:
                self.position_of[locker.parcel.code] = position
            else:
                self.free[locker.size].append(position)
        for heap in self.free.values():
            heapify(heap)

    def store(self, code, size, now):
        """Put a parcel in a locker and return the locker's name."""
        for bigger in SIZES[SIZES.index(size):]:
            if self.free[bigger]:
                position = heappop(self.free[bigger])
                break
        else:
            raise NoLockerFree(size)
        locker = self.lockers[position]
        locker.parcel = Parcel(code, size, now)
        self.position_of[code] = position
        self.returned.discard(code)
        return locker.name

    def collect(self, code, now):
        """Empty the parcel's locker and return the fee in cents."""
        if code in self.returned:
            raise AlreadyReturned(code)
        if code not in self.position_of:
            raise UnknownCode(code)
        return late_fee(self._empty(code).stored_at, now)

    def return_unclaimed(self, now):
        """Send back every parcel stored for more than 7 days.

        Frees their lockers and returns their codes, oldest parcel first.
        """
        parcels = [self.lockers[position].parcel for position in self.position_of.values()]
        late = sorted((p for p in parcels if now - p.stored_at > KEEP_FOR), key=lambda p: p.stored_at)
        for parcel in late:
            self._empty(parcel.code)
            self.returned.add(parcel.code)
        return [parcel.code for parcel in late]

    def _empty(self, code):
        position = self.position_of.pop(code)
        locker = self.lockers[position]
        parcel, locker.parcel = locker.parcel, None
        heappush(self.free[locker.size], position)
        return parcel
