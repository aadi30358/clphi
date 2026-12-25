"""Authorized video URL validation, platform detection, and public oEmbed metadata."""
from __future__ import annotations

import re
from typing import Optional
from urllib.parse import urlparse

import httpx

PLATFORM_PATTERNS: list[tuple[str, list[str]]] = [
    ("youtube_live", [r"(youtube\.com/live/)", r"(youtube\.com/watch\?.*v=.*&live=1)"]),
    ("youtube", [r"(youtube\.com/watch)", r"(youtu\.be/)", r"(youtube\.com/shorts/)"]),
    ("twitch", [r"(twitch\.tv/)"]),
    ("kick", [r"(kick\.com/)"]),
    ("instagram", [r"(instagram\.com/(p|reel|tv|reels)/)"]),
    ("tiktok", [r"(tiktok\.com/)"]),
    ("facebook", [r"(facebook\.com/)", r"(fb\.watch/)"]),
    ("x", [r"(x\.com/)", r"(twitter\.com/)"]),
    ("pinterest", [r"(pinterest\.com/pin/)", r"(pin\.it/)"]),
    ("google_drive", [r"(drive\.google\.com/)"]),
]

PLATFORM_LABELS = {
    "youtube": "YouTube",
    "youtube_live": "YouTube Livestream",
    "twitch": "Twitch",
    "kick": "Kick",
    "instagram": "Instagram",
    "tiktok": "TikTok",
    "facebook": "Facebook",
    "x": "X (Twitter)",
    "pinterest": "Pinterest",
    "google_drive": "Google Drive",
}


def detect_platform(url: str) -> Optional[str]:
    lower = url.strip().lower()
    for platform, patterns in PLATFORM_PATTERNS:
        for pat in patterns:
            if re.search(pat, lower):
                return platform
    return None


def extract_youtube_id(url: str) -> Optional[str]:
    m = re.search(r"(?:v=|youtu\.be/|shorts/|live/)([A-Za-z0-9_-]{11})", url)
    return m.group(1) if m else None


def validate_video_url(url: str) -> dict:
    cleaned = url.strip()
    if not cleaned:
        return {"valid": False, "error": "Please enter a video URL."}

    parsed = urlparse(cleaned)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        return {"valid": False, "error": "Enter a valid http:// or https:// URL."}

    platform = detect_platform(cleaned)
    if not platform:
        return {
            "valid": False,
            "error": (
                "Unsupported URL. Supported platforms: YouTube, YouTube Live, Twitch, Kick, "
                "Instagram, TikTok, Facebook, X, Pinterest, and Google Drive."
            ),
        }

    result: dict = {
        "valid": True,
        "url": cleaned,
        "platform": platform,
        "platform_label": PLATFORM_LABELS.get(platform, platform.title()),
        "title": None,
        "author": None,
        "thumbnail_url": None,
        "duration_seconds": None,
        "authorization_note": (
            "External URLs are validated via official public metadata only. "
            "To process restricted or protected videos, upload a video file you own or are authorized to edit."
        ),
    }

    if platform in ("youtube", "youtube_live"):
        vid = extract_youtube_id(cleaned)
        if vid:
            result["thumbnail_url"] = f"https://img.youtube.com/vi/{vid}/hqdefault.jpg"
            result["external_id"] = vid

    return result


async def fetch_oembed_metadata(url: str, platform: str) -> dict:
    """Fetch public oEmbed metadata where officially supported without bypassing any restriction."""
    oembed_endpoints = {
        "youtube": f"https://www.youtube.com/oembed?url={url}&format=json",
        "youtube_live": f"https://www.youtube.com/oembed?url={url}&format=json",
        "tiktok": f"https://www.tiktok.com/oembed?url={url}",
    }
    endpoint = oembed_endpoints.get(platform)
    if not endpoint:
        return {}

    try:
        async with httpx.AsyncClient(timeout=6.0, follow_redirects=True) as client:
            resp = await client.get(endpoint)
            if resp.status_code == 200:
                data = resp.json()
                return {
                    "title": data.get("title"),
                    "author": data.get("author_name"),
                    "thumbnail_url": data.get("thumbnail_url"),
                }
    except Exception:
        pass
    return {}
