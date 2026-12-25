"""Authentication, user profile, and password reset endpoints."""
from __future__ import annotations

import secrets
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.models import AdminUser, CreditTransaction, CreditWallet, Notification, Profile, Subscription, User
from app.security import (
    check_rate_limit,
    create_access_token,
    get_current_user,
    hash_password,
    is_user_admin,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])
settings = get_settings()


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(default="", max_length=160)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(min_length=8, max_length=128)


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    company: Optional[str] = None
    role_title: Optional[str] = None
    preferred_language: Optional[str] = None
    theme: Optional[str] = None
    avatar_url: Optional[str] = None
    onboarding_completed: Optional[bool] = None


def _serialize_user(user: User, db: Session) -> dict:
    profile = db.query(Profile).filter(Profile.user_id == user.id).first()
    wallet = db.query(CreditWallet).filter(CreditWallet.user_id == user.id).first()
    admin = is_user_admin(user, db)
    sub = db.query(Subscription).filter(Subscription.user_id == user.id, Subscription.status == "active").first()
    return {
        "id": user.id,
        "email": user.email,
        "auth_provider": user.auth_provider,
        "email_verified": user.email_verified,
        "is_admin": admin,
        "created_at": user.created_at.isoformat(),
        "profile": {
            "full_name": profile.full_name if profile else "",
            "avatar_url": profile.avatar_url if profile else None,
            "company": profile.company if profile else None,
            "role_title": profile.role_title if profile else None,
            "preferred_language": profile.preferred_language if profile else "en",
            "theme": profile.theme if profile else "dark",
            "onboarding_completed": profile.onboarding_completed if profile else False,
        },
        "credits": wallet.balance if wallet else 0,
        "plan": sub.plan_slug if sub else "free",
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, request: Request, db: Session = Depends(get_db)):
    check_rate_limit(request, max_requests=20, window_seconds=60)
    email = payload.email.lower().strip()
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(status_code=400, detail="An account with this email already exists.")

    verify_token = secrets.token_urlsafe(24)
    user = User(
        email=email,
        password_hash=hash_password(payload.password),
        auth_provider="email",
        email_verified=False,
        verification_token=verify_token,
    )
    db.add(user)
    db.flush()

    db.add(Profile(user_id=user.id, full_name=payload.full_name.strip() or email.split("@")[0]))
    db.add(CreditWallet(user_id=user.id, balance=60, lifetime_earned=60, lifetime_spent=0))
    db.add(CreditTransaction(
        user_id=user.id,
        amount=60,
        balance_after=60,
        tx_type="signup_bonus",
        description="Welcome credits for new account",
    ))
    db.add(Subscription(user_id=user.id, plan_slug="free", billing_cycle="monthly", provider="internal", status="active"))
    db.add(Notification(
        user_id=user.id,
        title="Welcome to CutPulse!",
        message="Your workspace is ready with 60 starter credits. Upload a video to begin.",
        level="success",
        link="/dashboard/create",
    ))

    is_admin = email == settings.ADMIN_EMAIL.lower().strip()
    if is_admin:
        db.add(AdminUser(user_id=user.id, role="super_admin", permissions=["all"]))

    db.commit()
    db.refresh(user)
    token = create_access_token(user.id, user.email, is_admin=is_admin)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": _serialize_user(user, db),
        "verification_required": True,
        "dev_verification_token": verify_token if settings.APP_ENV == "development" else None,
    }


@router.post("/login")
def login(payload: LoginRequest, request: Request, db: Session = Depends(get_db)):
    check_rate_limit(request, max_requests=30, window_seconds=60)
    email = payload.email.lower().strip()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="This account has been suspended.")

    admin = is_user_admin(user, db)
    token = create_access_token(user.id, user.email, is_admin=admin)
    return {"access_token": token, "token_type": "bearer", "user": _serialize_user(user, db)}


@router.get("/me")
def get_me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return {"user": _serialize_user(user, db)}


@router.patch("/profile")
def update_profile(
    payload: ProfileUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(Profile).filter(Profile.user_id == user.id).first()
    if not profile:
        profile = Profile(user_id=user.id)
        db.add(profile)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(profile, field, value)
    db.commit()
    return {"user": _serialize_user(user, db)}


@router.post("/verify-email")
def verify_email(token: str, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.verification_token == token).first()
    if not user:
        raise HTTPException(status_code=400, detail="Invalid or expired verification token.")
    user.email_verified = True
    user.verification_token = None
    db.commit()
    return {"verified": True, "email": user.email}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    reset_token = None
    if user:
        reset_token = secrets.token_urlsafe(24)
        user.reset_token = reset_token
        db.commit()
    return {
        "message": "If an account exists for that email, password reset instructions have been prepared.",
        "dev_reset_token": reset_token if settings.APP_ENV == "development" and reset_token else None,
    }


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.reset_token == payload.token).first()
    if not user:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token.")
    user.password_hash = hash_password(payload.new_password)
    user.reset_token = None
    db.commit()
    return {"message": "Password updated successfully."}


@router.get("/providers")
def auth_providers():
    return {
        "email": True,
        "google_oauth": bool(settings.GOOGLE_CLIENT_ID and settings.SUPABASE_URL),
        "supabase_configured": bool(settings.SUPABASE_URL and settings.SUPABASE_ANON_KEY),
        "note": (
            "Configure SUPABASE_URL, SUPABASE_ANON_KEY, and GOOGLE_CLIENT_ID to enable Google Sign-In."
            if not (settings.GOOGLE_CLIENT_ID and settings.SUPABASE_URL)
            else "Google Sign-In is configured via Supabase Auth."
        ),
    }
