"""Fix stale alembic_version entry and stamp the correct revision."""
import asyncio
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy import text
from app.config import get_settings

async def fix():
    settings = get_settings()
    engine = create_async_engine(settings.DATABASE_URL)
    
    async with engine.begin() as conn:
        # Check current alembic version
        result = await conn.execute(text("SELECT version_num FROM alembic_version"))
        rows = result.fetchall()
        print(f"Current alembic_version entries: {rows}")
        
        # Clear stale entries
        await conn.execute(text("DELETE FROM alembic_version"))
        print("Cleared stale alembic_version entries")
        
        # Stamp with the correct revision
        await conn.execute(text("INSERT INTO alembic_version (version_num) VALUES ('8a6b91350e13')"))
        print("Stamped alembic_version with '8a6b91350e13'")
        
        # Verify
        result = await conn.execute(text("SELECT version_num FROM alembic_version"))
        rows = result.fetchall()
        print(f"Updated alembic_version: {rows}")
    
    await engine.dispose()
    print("Done!")

asyncio.run(fix())
