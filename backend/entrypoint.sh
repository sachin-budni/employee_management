#!/bin/bash
set -e

# Wait for database if needed (optional, but good practice)
# Here we assume the DB is ready or handled by Docker healthchecks

echo "Running database migrations..."
alembic upgrade head

echo "Starting application..."
exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}
