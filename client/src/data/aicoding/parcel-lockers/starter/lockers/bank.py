from .fees import late_fee
from .models import NoLockerFree, Parcel, UnknownCode


class LockerBank:
    """A wall of lockers, in the order they are mounted."""

    def __init__(self, lockers):
        self.lockers = list(lockers)

    def store(self, code, size, now):
        """Put a parcel in a locker and return the locker's name."""
        free = [locker for locker in self.lockers if locker.parcel is None and locker.fits(size)]
        if not free:
            raise NoLockerFree(size)
        locker = sorted(free, key=lambda locker: locker.size)[0]
        locker.parcel = Parcel(code, size, now)
        return locker.name

    def collect(self, code, now):
        """Empty the parcel's locker and return the fee in cents."""
        for locker in self.lockers:
            if locker.parcel and locker.parcel.code == code:
                fee = late_fee(locker.parcel.stored_at, now)
                locker.parcel = None
                return fee
        raise UnknownCode(code)

    def return_unclaimed(self, now):
        """Send back every parcel stored for more than 7 days.

        Frees their lockers and returns their codes, oldest parcel first.
        """
        raise NotImplementedError
