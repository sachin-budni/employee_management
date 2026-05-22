# File: backend/app/services/auth.py
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.repositories.user import UserRepository
from app.auth.jwt import (
    verify_password,
    hash_password,
    create_access_token,
    create_refresh_token,
    create_reset_token,
    decode_token,
    build_token_payload,
)
from app.schemas.auth import TokenResponse


class AuthService:
    def __init__(self, db: AsyncSession):
        self.user_repo = UserRepository(db)

    async def login(self, email: str, password: str) -> TokenResponse:
        user = await self.user_repo.get_by_email(email)
        if not user or not verify_password(password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password",
            )
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is deactivated",
            )

        payload = build_token_payload(user)

        if user.must_reset_password:
            reset_token = create_reset_token(payload)
            return TokenResponse(
                access_token="",
                refresh_token="",
                must_reset_password=True,
                reset_token=reset_token,
            )

        return TokenResponse(
            access_token=create_access_token(payload),
            refresh_token=create_refresh_token(payload),
        )

    async def reset_password(self, token: str, new_password: str) -> dict:
        token_payload = decode_token(token)
        if token_payload.get("type") != "reset":
            raise HTTPException(status_code=400, detail="Invalid reset token")

        user = await self.user_repo.get_by_employee_id(token_payload["employee_id"])
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        user.password_hash = hash_password(new_password)
        user.must_reset_password = False
        await self.user_repo.db.flush()
        return {"detail": "Password reset successfully"}

    async def refresh(self, refresh_token: str) -> TokenResponse:
        token_payload = decode_token(refresh_token)
        if token_payload.get("type") != "refresh":
            raise HTTPException(status_code=401, detail="Invalid refresh token")

        user = await self.user_repo.get_by_employee_id(token_payload["employee_id"])
        if not user or not user.is_active:
            raise HTTPException(status_code=401, detail="User not found or inactive")

        payload = build_token_payload(user)
        return TokenResponse(
            access_token=create_access_token(payload),
            refresh_token=create_refresh_token(payload),
        )
