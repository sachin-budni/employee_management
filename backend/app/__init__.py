# File: backend/app/__init__.py
from datetime import datetime, timedelta, timezone

# Indian Standard Time (GMT+05:30)
IST = timezone(timedelta(hours=5, minutes=30))


def now_ist() -> datetime:
    """Return the current datetime in IST (naive — no tzinfo attached)."""
    return datetime.now(IST).replace(tzinfo=None)
