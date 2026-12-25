"""Seed initial system caption styles (all 17 presets), pricing plans, feature flags, and music metadata."""
from __future__ import annotations

from sqlalchemy.orm import Session

from app.models import CaptionStyle, FeatureFlag, MusicTrack, PricingPlan

SYSTEM_CAPTION_STYLES = [
    ("Karaoke", "karaoke", {"fontFamily": "Inter", "fontSize": 34, "fontWeight": 800, "textColor": "#FFFFFF", "highlightColor": "#22D3EE", "outlineColor": "#000000", "outlineWidth": 3, "shadow": True, "bgColor": "transparent", "position": "bottom", "alignment": "center", "wordsPerLine": 4, "animation": "karaoke"}),
    ("Gradient", "gradient", {"fontFamily": "Plus Jakarta Sans", "fontSize": 36, "fontWeight": 800, "textColor": "#F472B6", "highlightColor": "#818CF8", "outlineColor": "#09090B", "outlineWidth": 2, "shadow": True, "bgColor": "transparent", "position": "center", "alignment": "center", "wordsPerLine": 3, "animation": "gradient"}),
    ("Hype", "hype", {"fontFamily": "Impact", "fontSize": 40, "fontWeight": 900, "textColor": "#FFFFFF", "highlightColor": "#FACC15", "outlineColor": "#000000", "outlineWidth": 4, "shadow": True, "bgColor": "transparent", "position": "center", "alignment": "center", "wordsPerLine": 2, "animation": "pop"}),
    ("Cinematic", "cinematic", {"fontFamily": "Georgia", "fontSize": 28, "fontWeight": 600, "textColor": "#F8FAFC", "highlightColor": "#E2E8F0", "outlineColor": "#000000", "outlineWidth": 1, "shadow": True, "bgColor": "rgba(0,0,0,0.45)", "position": "bottom", "alignment": "center", "wordsPerLine": 6, "animation": "fade"}),
    ("Neon", "neon", {"fontFamily": "Space Grotesk", "fontSize": 34, "fontWeight": 800, "textColor": "#E0F2FE", "highlightColor": "#38BDF8", "outlineColor": "#0EA5E9", "outlineWidth": 2, "shadow": True, "bgColor": "transparent", "position": "bottom", "alignment": "center", "wordsPerLine": 4, "animation": "glow"}),
    ("Minimal", "minimal", {"fontFamily": "Inter", "fontSize": 26, "fontWeight": 600, "textColor": "#FFFFFF", "highlightColor": "#A5B4FC", "outlineColor": "transparent", "outlineWidth": 0, "shadow": True, "bgColor": "rgba(15,23,42,0.55)", "position": "bottom", "alignment": "center", "wordsPerLine": 5, "animation": "fade"}),
    ("Punch", "punch", {"fontFamily": "Montserrat", "fontSize": 38, "fontWeight": 900, "textColor": "#FFFFFF", "highlightColor": "#F97316", "outlineColor": "#000000", "outlineWidth": 4, "shadow": True, "bgColor": "transparent", "position": "center", "alignment": "center", "wordsPerLine": 2, "animation": "punch"}),
    ("Editorial", "editorial", {"fontFamily": "Playfair Display", "fontSize": 30, "fontWeight": 700, "textColor": "#FAF9F6", "highlightColor": "#FDE68A", "outlineColor": "#111827", "outlineWidth": 1, "shadow": False, "bgColor": "rgba(17,24,39,0.7)", "position": "bottom", "alignment": "left", "wordsPerLine": 5, "animation": "slide"}),
    ("Jelly", "jelly", {"fontFamily": "Poppins", "fontSize": 34, "fontWeight": 800, "textColor": "#FDF2F8", "highlightColor": "#EC4899", "outlineColor": "#831843", "outlineWidth": 3, "shadow": True, "bgColor": "transparent", "position": "center", "alignment": "center", "wordsPerLine": 3, "animation": "jelly"}),
    ("Billboard", "billboard", {"fontFamily": "Inter", "fontSize": 32, "fontWeight": 900, "textColor": "#09090B", "highlightColor": "#6D5EF8", "outlineColor": "transparent", "outlineWidth": 0, "shadow": False, "bgColor": "#FACC15", "position": "bottom", "alignment": "center", "wordsPerLine": 4, "animation": "block"}),
    ("Thunder", "thunder", {"fontFamily": "Oswald", "fontSize": 40, "fontWeight": 800, "textColor": "#FFFFFF", "highlightColor": "#34D399", "outlineColor": "#064E3B", "outlineWidth": 4, "shadow": True, "bgColor": "transparent", "position": "center", "alignment": "center", "wordsPerLine": 2, "animation": "shake"}),
    ("Bounce", "bounce", {"fontFamily": "Nunito", "fontSize": 35, "fontWeight": 800, "textColor": "#FFFFFF", "highlightColor": "#A78BFA", "outlineColor": "#1E1B4B", "outlineWidth": 3, "shadow": True, "bgColor": "transparent", "position": "bottom", "alignment": "center", "wordsPerLine": 3, "animation": "bounce"}),
    ("Newsroom", "newsroom", {"fontFamily": "Roboto", "fontSize": 26, "fontWeight": 700, "textColor": "#FFFFFF", "highlightColor": "#EF4444", "outlineColor": "transparent", "outlineWidth": 0, "shadow": False, "bgColor": "#111827", "position": "bottom", "alignment": "left", "wordsPerLine": 7, "animation": "ticker"}),
    ("Highlight", "highlight", {"fontFamily": "Inter", "fontSize": 34, "fontWeight": 800, "textColor": "#FFFFFF", "highlightColor": "#10B981", "outlineColor": "#000000", "outlineWidth": 2, "shadow": True, "bgColor": "transparent", "position": "center", "alignment": "center", "wordsPerLine": 3, "animation": "highlight"}),
    ("Bubble", "bubble", {"fontFamily": "Fredoka", "fontSize": 34, "fontWeight": 700, "textColor": "#111827", "highlightColor": "#6366F1", "outlineColor": "#FFFFFF", "outlineWidth": 3, "shadow": False, "bgColor": "rgba(255,255,255,0.92)", "position": "bottom", "alignment": "center", "wordsPerLine": 3, "animation": "bubble"}),
    ("Trailer", "trailer", {"fontFamily": "Cinzel", "fontSize": 32, "fontWeight": 700, "textColor": "#F8FAFC", "highlightColor": "#F59E0B", "outlineColor": "#000000", "outlineWidth": 2, "shadow": True, "bgColor": "transparent", "position": "center", "alignment": "center", "wordsPerLine": 4, "animation": "cinematic-zoom"}),
    ("Handwritten", "handwritten", {"fontFamily": "Caveat", "fontSize": 38, "fontWeight": 700, "textColor": "#FEF9C3", "highlightColor": "#FB7185", "outlineColor": "#18181B", "outlineWidth": 2, "shadow": True, "bgColor": "transparent", "position": "bottom", "alignment": "center", "wordsPerLine": 4, "animation": "draw"}),
]

DEFAULT_PLANS = [
    {
        "slug": "free",
        "name": "Starter Free",
        "description": "Explore CutPulse with monthly credits and core clipping tools.",
        "monthly_price_usd": 0,
        "annual_price_usd": 0,
        "monthly_price_inr": 0,
        "annual_price_inr": 0,
        "credits_per_month": 60,
        "features_json": ["60 processing credits / month", "Upload MP4, MOV & WebM", "Basic caption styles", "720p exports"],
        "is_popular": False,
        "sort_order": 0,
    },
    {
        "slug": "creator",
        "name": "Creator",
        "description": "For solo creators turning podcasts & videos into daily shorts.",
        "monthly_price_usd": 19,
        "annual_price_usd": 15,
        "monthly_price_inr": 1499,
        "annual_price_inr": 1199,
        "credits_per_month": 300,
        "features_json": ["300 processing credits / month", "All 17 animated caption styles", "1080p vertical exports", "SRT/VTT/TXT transcript exports", "No watermark"],
        "is_popular": True,
        "sort_order": 1,
    },
    {
        "slug": "pro",
        "name": "Pro Studio",
        "description": "For growing teams, podcasters, and agencies scaling short-form.",
        "monthly_price_usd": 49,
        "annual_price_usd": 39,
        "monthly_price_inr": 3999,
        "annual_price_inr": 3199,
        "credits_per_month": 1000,
        "features_json": ["1,000 processing credits / month", "Smart speaker tracking & split-screen", "Brand kits & custom templates", "Social scheduling calendar", "Supercuts & reaction studio", "Priority worker queue"],
        "is_popular": False,
        "sort_order": 2,
    },
]

DEFAULT_FLAGS = [
    ("ai_clipping", "AI Clipping Engine", "Enable automated Gemini highlight detection pipeline.", True),
    ("smart_reframe", "Smart Speaker Reframe", "Enable OpenCV face/speaker framing tools.", True),
    ("social_publishing", "Social Publishing", "Enable OAuth account connection and scheduling workflows.", True),
    ("razorpay_payments", "Razorpay Payments", "Enable INR checkout via Razorpay webhooks.", True),
    ("stripe_payments", "Stripe Payments", "Enable international checkout via Stripe webhooks.", True),
    ("reaction_studio", "Reaction & Voiceover Studio", "Enable browser webcam/mic recording tools.", True),
]

DEFAULT_MUSIC = [
    ("Midnight Pulse", "CutPulse Sound Lab", "electronic", 142.0, 124, "royalty_free"),
    ("Focus Horizon", "CutPulse Sound Lab", "ambient", 188.0, 88, "royalty_free"),
    ("Creator Momentum", "CutPulse Sound Lab", "upbeat", 126.0, 118, "royalty_free"),
    ("Cinematic Ascent", "CutPulse Sound Lab", "cinematic", 164.0, 96, "royalty_free"),
    ("Lo-Fi Coffee Break", "CutPulse Sound Lab", "lofi", 155.0, 82, "royalty_free"),
    ("Podcast Intro Spark", "CutPulse Sound Lab", "corporate", 95.0, 110, "royalty_free"),
]


def seed_defaults(db: Session) -> None:
    if db.query(CaptionStyle).filter(CaptionStyle.is_system.is_(True)).count() == 0:
        for name, slug, cfg in SYSTEM_CAPTION_STYLES:
            db.add(CaptionStyle(name=name, slug=slug, is_system=True, config_json=cfg))

    if db.query(PricingPlan).count() == 0:
        for plan in DEFAULT_PLANS:
            db.add(PricingPlan(**plan))

    if db.query(FeatureFlag).count() == 0:
        for key, name, desc, enabled in DEFAULT_FLAGS:
            db.add(FeatureFlag(key=key, name=name, description=desc, enabled=enabled))

    if db.query(MusicTrack).filter(MusicTrack.is_system.is_(True)).count() == 0:
        for title, artist, category, duration, bpm, lic in DEFAULT_MUSIC:
            db.add(
                MusicTrack(
                    title=title,
                    artist=artist,
                    category=category,
                    duration_seconds=duration,
                    bpm=bpm,
                    license_type=lic,
                    is_system=True,
                )
            )

    db.commit()
