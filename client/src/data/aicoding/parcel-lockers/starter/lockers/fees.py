from datetime import timedelta

FREE_FOR = timedelta(days=3)
CENTS_PER_DAY = 50


def late_fee(stored_at, now):
    """Cents owed. Every day started after the free period counts as a full day."""
    late = now - stored_at - FREE_FOR
    if late <= timedelta(0):
        return 0
    days_started = -(-late // timedelta(days=1))
    return days_started * CENTS_PER_DAY
