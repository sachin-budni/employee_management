# File: backend/app/services/auto_checkout.py
import asyncio
import logging
from app import now_ist
from datetime import date, datetime, time, timezone, timedelta

from sqlalchemy import select, and_
from app.database import AsyncSessionLocal
from app.models.attendance import Attendance

logger = logging.getLogger("auto_checkout")

AUTO_CHECKOUT_TIME = time(23, 30)  # 11:30 PM local


async def auto_checkout_pending():
    """Check out all employees who checked in today but haven't checked out."""
    async with AsyncSessionLocal() as session:
        try:
            today = date.today()
            result = await session.execute(
                select(Attendance).where(
                    and_(
                        Attendance.date == today,
                        Attendance.check_in.isnot(None),
                        Attendance.check_out.is_(None),
                    )
                )
            )
            records = list(result.scalars().all())
            if not records:
                logger.info("Auto-checkout: no pending records for %s", today)
                return

            now = now_ist()
            for record in records:
                work_hours = (now - record.check_in).total_seconds() / 3600
                record.check_out = now
                record.work_hours = round(work_hours, 2)
                record.notes = (record.notes or "") + " | Auto checked-out at 11:30 PM"

            await session.commit()
            logger.info("Auto-checkout: %d employee(s) checked out for %s", len(records), today)
        except Exception:
            await session.rollback()
            logger.exception("Auto-checkout failed")


def _seconds_until(target: time) -> float:
    """Seconds from now until the next occurrence of `target` time today or tomorrow."""
    now = datetime.now()
    target_dt = datetime.combine(now.date(), target)
    if target_dt <= now:
        target_dt += timedelta(days=1)
    return (target_dt - now).total_seconds()


async def scheduler_loop():
    """Run auto-checkout at 11:30 PM every day."""
    while True:
        wait = _seconds_until(AUTO_CHECKOUT_TIME)
        logger.info("Auto-checkout scheduled in %.0f seconds", wait)
        await asyncio.sleep(wait)
        await auto_checkout_pending()
        # Sleep a bit to avoid double-firing within the same minute
        await asyncio.sleep(60)
