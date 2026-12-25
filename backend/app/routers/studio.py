"""Caption styles, brand kits, music library, reactions upload, and notifications."""
from __future__ import annotations

import uuid
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.models import BrandKit, CaptionStyle, MusicTrack, Notification, User
from app.security import get_current_user

router = APIRouter(prefix="/api", tags=["studio"])
settings = get_settings()


class CaptionStyleCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    config_json: dict


class BrandKitRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    primary_color: str = "#6D5EF8"
    secondary_color: str = "#10B981"
    accent_color: str = "#F59E0B"
    font_family: str = "Inter"
    caption_preset: str = "karaoke"
    intro_template: Optional[str] = None
    outro_template: Optional[str] = None
    thumbnail_template: Optional[str] = None
    is_default: bool = False


@router.get("/caption-styles")
def list_caption_styles(db: Session = Depends(get_db)):
    styles = db.query(CaptionStyle).order_by(CaptionStyle.is_system.desc(), CaptionStyle.name).all()
    return {
        "styles": [
            {
                "id": s.id,
                "name": s.name,
                "slug": s.slug,
                "is_system": s.is_system,
                "config": s.config_json,
            }
            for s in styles
        ]
    }


@router.post("/caption-styles", status_code=status.HTTP_201_CREATED)
def create_caption_style(
    payload: CaptionStyleCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    slug = payload.name.lower().strip().replace(" ", "-")
    style = CaptionStyle(
        user_id=user.id,
        name=payload.name.strip(),
        slug=slug,
        is_system=False,
        config_json=payload.config_json,
    )
    db.add(style)
    db.commit()
    return {"id": style.id, "name": style.name, "slug": style.slug, "config": style.config_json}


@router.get("/brand-kits")
def list_brand_kits(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    kits = db.query(BrandKit).filter(BrandKit.user_id == user.id).order_by(BrandKit.created_at.desc()).all()
    return {
        "brand_kits": [
            {
                "id": k.id,
                "name": k.name,
                "logo_url": k.logo_url,
                "primary_color": k.primary_color,
                "secondary_color": k.secondary_color,
                "accent_color": k.accent_color,
                "font_family": k.font_family,
                "caption_preset": k.caption_preset,
                "intro_template": k.intro_template,
                "outro_template": k.outro_template,
                "thumbnail_template": k.thumbnail_template,
                "is_default": k.is_default,
            }
            for k in kits
        ]
    }


@router.post("/brand-kits", status_code=status.HTTP_201_CREATED)
def create_brand_kit(
    payload: BrandKitRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.is_default:
        db.query(BrandKit).filter(BrandKit.user_id == user.id).update({"is_default": False})
    kit = BrandKit(user_id=user.id, **payload.model_dump())
    db.add(kit)
    db.commit()
    return {"id": kit.id, "name": kit.name}


@router.delete("/brand-kits/{kit_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_brand_kit(kit_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    kit = db.query(BrandKit).filter(BrandKit.id == kit_id, BrandKit.user_id == user.id).first()
    if not kit:
        raise HTTPException(status_code=404, detail="Brand kit not found.")
    db.delete(kit)
    db.commit()


@router.get("/music")
def list_music_tracks(
    category: Optional[str] = None,
    q: Optional[str] = None,
    db: Session = Depends(get_db),
):
    query = db.query(MusicTrack)
    if category and category != "all":
        query = query.filter(MusicTrack.category == category)
    if q:
        like = f"%{q}%"
        query = query.filter(MusicTrack.title.ilike(like))
    tracks = query.order_by(MusicTrack.is_system.desc(), MusicTrack.title).all()
    return {
        "tracks": [
            {
                "id": t.id,
                "title": t.title,
                "artist": t.artist,
                "category": t.category,
                "duration_seconds": t.duration_seconds,
                "bpm": t.bpm,
                "license_type": t.license_type,
                "is_system": t.is_system,
                "has_audio_file": bool(t.storage_path),
            }
            for t in tracks
        ]
    }


@router.post("/music/upload", status_code=status.HTTP_201_CREATED)
async def upload_music_track(
    file: UploadFile = File(...),
    title: str = Form(...),
    category: str = Form("custom"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ext = Path(file.filename or "").suffix.lower()
    if ext not in {".mp3", ".wav", ".m4a", ".ogg"}:
        raise HTTPException(status_code=400, detail="Unsupported audio format. Upload MP3, WAV, M4A, or OGG.")
    dest = settings.storage_path / "music" / f"{uuid.uuid4()}{ext}"
    with dest.open("wb") as buf:
        buf.write(await file.read())
    track = MusicTrack(
        user_id=user.id,
        title=title.strip(),
        artist="User Upload",
        category=category,
        license_type="user_owned",
        storage_path=str(dest),
        is_system=False,
    )
    db.add(track)
    db.commit()
    return {"id": track.id, "title": track.title}


@router.post("/reactions/upload", status_code=status.HTTP_201_CREATED)
async def upload_reaction_recording(
    file: UploadFile = File(...),
    mode: str = Form("voiceover"),
    user: User = Depends(get_current_user),
):
    ext = Path(file.filename or "").suffix.lower() or ".webm"
    dest = settings.storage_path / "reactions" / f"{uuid.uuid4()}{ext}"
    data = await file.read()
    with dest.open("wb") as buf:
        buf.write(data)
    return {"saved": True, "mode": mode, "size_bytes": len(data), "filename": dest.name}


@router.get("/notifications")
def list_notifications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(Notification)
        .filter(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc())
        .limit(20)
        .all()
    )
    return {
        "notifications": [
            {
                "id": n.id,
                "title": n.title,
                "message": n.message,
                "level": n.level,
                "is_read": n.is_read,
                "link": n.link,
                "created_at": n.created_at.isoformat(),
            }
            for n in rows
        ]
    }


@router.post("/notifications/{notif_id}/read")
def mark_notification_read(notif_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    n = db.query(Notification).filter(Notification.id == notif_id, Notification.user_id == user.id).first()
    if n:
        n.is_read = True
        db.commit()
    return {"ok": True}
