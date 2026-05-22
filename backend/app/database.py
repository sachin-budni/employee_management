# File: backend/app/database.py
import logging
import re
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase
from app.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

# Mask password in URL for logging
masked_url = re.sub(r'://([^:]+):([^@]+)@', r'://\1:****@', settings.DATABASE_URL)
logger.info("=" * 60)
logger.info("Connecting to database: %s", masked_url)
logger.info("Pool size: 5 | Max overflow: 3 | Pre-ping: True")
logger.info("=" * 60)

engine = create_async_engine(
    settings.DATABASE_URL,
    echo=settings.DEBUG,
    pool_size=5,
    max_overflow=3,
    pool_pre_ping=True,
    pool_recycle=3600,
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


class Base(DeclarativeBase):
    pass


async def get_db() -> AsyncSession:
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()
