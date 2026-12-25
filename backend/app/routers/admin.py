"""Protected admin dashboard endpoints."""
from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.models import (
    CreditWallet,
    FeatureFlag,
    GeneratedClip,
    PaymentTransaction,
    PricingPlan,
    ProcessingJob,
    Project,
    SourceVideo,
    SupportTicket,
    User,
)
from app.security import get_admin_user

router = APIRouter(prefix="/api/admin", tags=["admin"])
settings = get_settings()


class FlagUpdateRequest(BaseModel):
    enabled: bool


class PlanUpdateRequest(BaseModel):
    monthly_price_usd: Optional[float] = None
    annual_price_usd: Optional[float] = None
    monthly_price_inr: Optional[float] = None
    annual_price_inr: Optional[float] = None
    credits_per_month: Optional[int] = None
    is_active: Optional[bool] = None


class CreditAdjustRequest(BaseModel):
    balance: int


@router.get("/overview")
def admin_overview(admin: User = Depends(get_admin_user), db: Session = Depends(get_db)):
    total_users = db.query(User).count()
    active_users = db.query(User).filter(User.is_active.is_(True)).count()
    total_projects = db.query(Project).count()
    total_videos = db.query(SourceVideo).count()
    total_clips = db.query(GeneratedClip).count()
    failed_jobs = db.query(ProcessingJob).filter(ProcessingJob.status == "Failed").count()
    total_storage_bytes = db.query(func.coalesce(func.sum(SourceVideo.file_size_bytes), 0)).scalar() or 0
    verified_revenue = (
        db.query(func.coalesce(func.sum(PaymentTransaction.amount), 0.0))
        .filter(PaymentTransaction.webhook_verified.is_(True))
        .scalar()
        or 0.0
    )

    return {
        "metrics": {
            "total_users": total_users,
            "active_users": active_users,
            "total_projects": total_projects,
            "total_videos": total_videos,
            "total_clips": total_clips,
            "failed_jobs": failed_jobs,
            "storage_mb": round(float(total_storage_bytes) / (1024 * 1024), 2),
            "verified_revenue": float(verified_revenue),
        },
        "capabilities": settings.capabilities(),
    }


@router.get("/users")
def admin_list_users(admin: User = Depends(get_admin_user), db: Session = Depends(get_db)):
    users = db.query(User).order_by(User.created_at.desc()).limit(100).all()
    out = []
    for u in users:
        wallet = db.query(CreditWallet).filter(CreditWallet.user_id == u.id).first()
        out.append({
            "id": u.id,
            "email": u.email,
            "is_active": u.is_active,
            "email_verified": u.email_verified,
            "credits": wallet.balance if wallet else 0,
            "created_at": u.created_at.isoformat(),
        })
    return {"users": out}


@router.patch("/users/{user_id}/credits")
def admin_adjust_credits(
    user_id: str,
    payload: CreditAdjustRequest,
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db),
):
    wallet = db.query(CreditWallet).filter(CreditWallet.user_id == user_id).first()
    if not wallet:
        raise HTTPException(status_code=404, detail="Wallet not found.")
    wallet.balance = max(0, payload.balance)
    db.commit()
    return {"user_id": user_id, "balance": wallet.balance}


@router.get("/jobs")
def admin_list_jobs(admin: User = Depends(get_admin_user), db: Session = Depends(get_db)):
    jobs = db.query(ProcessingJob).order_by(ProcessingJob.created_at.desc()).limit(100).all()
    return {
        "jobs": [
            {
                "id": j.id,
                "project_id": j.project_id,
                "user_id": j.user_id,
                "status": j.status,
                "progress": j.progress,
                "current_step": j.current_step,
                "error_message": j.error_message,
                "created_at": j.created_at.isoformat(),
            }
            for j in jobs
        ]
    }


@router.get("/feature-flags")
def admin_list_flags(admin: User = Depends(get_admin_user), db: Session = Depends(get_db)):
    flags = db.query(FeatureFlag).order_by(FeatureFlag.key).all()
    return {
        "flags": [
            {"id": f.id, "key": f.key, "name": f.name, "description": f.description, "enabled": f.enabled}
            for f in flags
        ]
    }


@router.patch("/feature-flags/{flag_id}")
def admin_toggle_flag(
    flag_id: str,
    payload: FlagUpdateRequest,
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db),
):
    flag = db.query(FeatureFlag).filter(FeatureFlag.id == flag_id).first()
    if not flag:
        raise HTTPException(status_code=404, detail="Feature flag not found.")
    flag.enabled = payload.enabled
    db.commit()
    return {"id": flag.id, "key": flag.key, "enabled": flag.enabled}


@router.patch("/pricing/{plan_id}")
def admin_update_plan(
    plan_id: str,
    payload: PlanUpdateRequest,
    admin: User = Depends(get_admin_user),
    db: Session = Depends(get_db),
):
    plan = db.query(PricingPlan).filter(PricingPlan.id == plan_id).first()
    if not plan:
        raise HTTPException(status_code=404, detail="Pricing plan not found.")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(plan, k, v)
    db.commit()
    return {"id": plan.id, "slug": plan.slug, "credits_per_month": plan.credits_per_month}


@router.get("/tickets")
def admin_list_tickets(admin: User = Depends(get_admin_user), db: Session = Depends(get_db)):
    tickets = db.query(SupportTicket).order_by(SupportTicket.created_at.desc()).limit(100).all()
    return {
        "tickets": [
            {
                "id": t.id,
                "user_id": t.user_id,
                "subject": t.subject,
                "message": t.message,
                "status": t.status,
                "priority": t.priority,
                "created_at": t.created_at.isoformat(),
            }
            for t in tickets
        ]
    }
