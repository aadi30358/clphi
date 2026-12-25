"""Social media integrations, scheduling, credits, pricing, Razorpay/Stripe webhooks, and support."""
from __future__ import annotations

import hashlib
import hmac
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.models import (
    CreditTransaction,
    CreditWallet,
    PaymentTransaction,
    PricingPlan,
    ScheduledPost,
    SocialAccount,
    Subscription,
    SupportTicket,
    User,
)
from app.security import get_current_user

router = APIRouter(prefix="/api", tags=["integrations"])
settings = get_settings()

SOCIAL_PLATFORMS = [
    {"id": "youtube", "name": "YouTube", "note": "Requires Google OAuth 2.0 & YouTube Data API v3 upload quota."},
    {"id": "tiktok", "name": "TikTok", "note": "Requires TikTok Content Posting API app approval."},
    {"id": "instagram", "name": "Instagram", "note": "Requires Meta Business Account & Instagram Graph API."},
    {"id": "facebook", "name": "Facebook", "note": "Requires Meta Graph API page publishing permission."},
    {"id": "threads", "name": "Threads", "note": "Requires Meta Threads API access token."},
    {"id": "x", "name": "X (Twitter)", "note": "Requires X API v2 OAuth 2.0 write scope."},
]


class ScheduledPostRequest(BaseModel):
    clip_id: Optional[str] = None
    social_account_id: Optional[str] = None
    platform: str
    title: str = Field(min_length=1, max_length=255)
    description: str = ""
    hashtags: list[str] = []
    scheduled_for: datetime


class CheckoutRequest(BaseModel):
    plan_slug: Optional[str] = None
    credit_pack: Optional[int] = None
    billing_cycle: str = "monthly"
    provider: str = "razorpay"  # razorpay | stripe
    currency: str = "INR"


class SupportTicketRequest(BaseModel):
    subject: str = Field(min_length=3, max_length=200)
    message: str = Field(min_length=5)
    priority: str = "normal"


@router.get("/pricing")
def list_pricing_plans(db: Session = Depends(get_db)):
    plans = db.query(PricingPlan).filter(PricingPlan.is_active.is_(True)).order_by(PricingPlan.sort_order).all()
    return {
        "plans": [
            {
                "id": p.id,
                "slug": p.slug,
                "name": p.name,
                "description": p.description,
                "monthly_price_usd": p.monthly_price_usd,
                "annual_price_usd": p.annual_price_usd,
                "monthly_price_inr": p.monthly_price_inr,
                "annual_price_inr": p.annual_price_inr,
                "credits_per_month": p.credits_per_month,
                "features": p.features_json,
                "is_popular": p.is_popular,
            }
            for p in plans
        ],
        "payment_providers": {
            "razorpay_configured": bool(settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET),
            "stripe_configured": bool(settings.STRIPE_SECRET_KEY),
        },
    }


@router.get("/billing/overview")
def billing_overview(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    wallet = db.query(CreditWallet).filter(CreditWallet.user_id == user.id).first()
    sub = db.query(Subscription).filter(Subscription.user_id == user.id, Subscription.status == "active").first()
    txs = (
        db.query(CreditTransaction)
        .filter(CreditTransaction.user_id == user.id)
        .order_by(CreditTransaction.created_at.desc())
        .limit(30)
        .all()
    )
    payments = (
        db.query(PaymentTransaction)
        .filter(PaymentTransaction.user_id == user.id)
        .order_by(PaymentTransaction.created_at.desc())
        .limit(20)
        .all()
    )
    return {
        "wallet": {
            "balance": wallet.balance if wallet else 0,
            "lifetime_earned": wallet.lifetime_earned if wallet else 0,
            "lifetime_spent": wallet.lifetime_spent if wallet else 0,
        },
        "subscription": (
            {
                "plan_slug": sub.plan_slug,
                "billing_cycle": sub.billing_cycle,
                "provider": sub.provider,
                "status": sub.status,
            }
            if sub
            else None
        ),
        "credit_transactions": [
            {
                "id": t.id,
                "amount": t.amount,
                "balance_after": t.balance_after,
                "tx_type": t.tx_type,
                "description": t.description,
                "created_at": t.created_at.isoformat(),
            }
            for t in txs
        ],
        "payments": [
            {
                "id": p.id,
                "provider": p.provider,
                "amount": p.amount,
                "currency": p.currency,
                "purpose": p.purpose,
                "credits_granted": p.credits_granted,
                "status": p.status,
                "webhook_verified": p.webhook_verified,
                "created_at": p.created_at.isoformat(),
            }
            for p in payments
        ],
    }


@router.post("/billing/checkout")
def create_checkout(
    payload: CheckoutRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.provider == "razorpay" and not (settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET):
        raise HTTPException(
            status_code=503,
            detail="Razorpay credentials are not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in backend/.env.",
        )
    if payload.provider == "stripe" and not settings.STRIPE_SECRET_KEY:
        raise HTTPException(
            status_code=503,
            detail="Stripe credentials are not configured. Set STRIPE_SECRET_KEY in backend/.env.",
        )

    amount = 0.0
    credits_granted = 0
    purpose = "subscription"
    if payload.plan_slug:
        plan = db.query(PricingPlan).filter(PricingPlan.slug == payload.plan_slug).first()
        if not plan:
            raise HTTPException(status_code=404, detail="Pricing plan not found.")
        if payload.currency.upper() == "INR":
            amount = plan.annual_price_inr * 12 if payload.billing_cycle == "annual" else plan.monthly_price_inr
        else:
            amount = plan.annual_price_usd * 12 if payload.billing_cycle == "annual" else plan.monthly_price_usd
        credits_granted = plan.credits_per_month
    elif payload.credit_pack:
        purpose = "credit_pack"
        credits_granted = payload.credit_pack
        amount = round(payload.credit_pack * (8.0 if payload.currency.upper() == "INR" else 0.10), 2)
    else:
        raise HTTPException(status_code=400, detail="Provide either plan_slug or credit_pack.")

    tx = PaymentTransaction(
        user_id=user.id,
        provider=payload.provider,
        amount=amount,
        currency=payload.currency.upper(),
        purpose=purpose,
        credits_granted=credits_granted,
        status="pending",
        webhook_verified=False,
        metadata_json={"plan_slug": payload.plan_slug, "billing_cycle": payload.billing_cycle},
    )
    db.add(tx)
    db.commit()
    return {
        "payment_transaction_id": tx.id,
        "provider": payload.provider,
        "amount": amount,
        "currency": tx.currency,
        "status": "pending",
        "message": "Order created. Final credit grant occurs only after verified payment webhook.",
    }


@router.post("/webhooks/razorpay")
async def razorpay_webhook(
    request: Request,
    x_razorpay_signature: Optional[str] = Header(None),
    db: Session = Depends(get_db),
):
    if not settings.RAZORPAY_WEBHOOK_SECRET:
        raise HTTPException(status_code=503, detail="Razorpay webhook secret not configured.")
    body = await request.body()
    expected = hmac.new(
        settings.RAZORPAY_WEBHOOK_SECRET.encode("utf-8"),
        body,
        hashlib.sha256,
    ).hexdigest()
    if not x_razorpay_signature or not hmac.compare_digest(expected, x_razorpay_signature):
        raise HTTPException(status_code=401, detail="Invalid Razorpay webhook signature.")
    return {"received": True, "verified": True}


@router.get("/social/platforms")
def list_social_platforms(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    caps = settings.capabilities()
    configured_map = {
        "youtube": caps["youtube_oauth_configured"],
        "tiktok": caps["tiktok_oauth_configured"],
        "instagram": caps["meta_oauth_configured"],
        "facebook": caps["meta_oauth_configured"],
        "threads": caps["meta_oauth_configured"],
        "x": caps["x_oauth_configured"],
    }
    connected = db.query(SocialAccount).filter(SocialAccount.user_id == user.id).all()
    return {
        "platforms": [
            {**p, "oauth_configured": configured_map.get(p["id"], False)}
            for p in SOCIAL_PLATFORMS
        ],
        "accounts": [
            {
                "id": a.id,
                "platform": a.platform,
                "account_name": a.account_name,
                "handle": a.handle,
                "status": a.status,
                "created_at": a.created_at.isoformat(),
            }
            for a in connected
        ],
    }


@router.get("/social/scheduled-posts")
def list_scheduled_posts(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(ScheduledPost)
        .filter(ScheduledPost.user_id == user.id)
        .order_by(ScheduledPost.scheduled_for.asc())
        .all()
    )
    return {
        "posts": [
            {
                "id": r.id,
                "platform": r.platform,
                "title": r.title,
                "description": r.description,
                "hashtags": r.hashtags,
                "scheduled_for": r.scheduled_for.isoformat(),
                "status": r.status,
                "error_message": r.error_message,
            }
            for r in rows
        ]
    }


@router.post("/social/scheduled-posts", status_code=status.HTTP_201_CREATED)
def create_scheduled_post(
    payload: ScheduledPostRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    post = ScheduledPost(
        user_id=user.id,
        clip_id=payload.clip_id,
        social_account_id=payload.social_account_id,
        platform=payload.platform,
        title=payload.title,
        description=payload.description,
        hashtags=payload.hashtags,
        scheduled_for=payload.scheduled_for,
        status="scheduled",
    )
    db.add(post)
    db.commit()
    return {"id": post.id, "status": post.status}


@router.delete("/social/scheduled-posts/{post_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_scheduled_post(post_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    post = db.query(ScheduledPost).filter(ScheduledPost.id == post_id, ScheduledPost.user_id == user.id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Scheduled post not found.")
    db.delete(post)
    db.commit()


@router.post("/support/tickets", status_code=status.HTTP_201_CREATED)
def create_support_ticket(
    payload: SupportTicketRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ticket = SupportTicket(
        user_id=user.id,
        subject=payload.subject.strip(),
        message=payload.message.strip(),
        priority=payload.priority,
    )
    db.add(ticket)
    db.commit()
    return {"id": ticket.id, "status": ticket.status}


@router.get("/support/tickets")
def list_user_tickets(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(SupportTicket).filter(SupportTicket.user_id == user.id).order_by(SupportTicket.created_at.desc()).all()
    return {
        "tickets": [
            {
                "id": t.id,
                "subject": t.subject,
                "status": t.status,
                "priority": t.priority,
                "created_at": t.created_at.isoformat(),
            }
            for t in rows
        ]
    }
