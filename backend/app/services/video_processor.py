"""Real FFmpeg/FFprobe video processing, faster-whisper transcription, and Gemini highlight analysis.

Honesty guarantee:
- Never generates fake AI scores, fake transcripts, or fake completion states.
- When FFmpeg, faster-whisper, or GEMINI_API_KEY are missing, jobs fail cleanly with a clear,
  actionable error message explaining exactly what dependency/credential is required.
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
from pathlib import Path
from typing import Any, Callable, Optional

from app.config import get_settings

settings = get_settings()


def _resolve_bin(name_or_path: str) -> Optional[str]:
    if os.path.isfile(name_or_path):
        return name_or_path
    return shutil.which(name_or_path)


def probe_video(video_path: str) -> dict[str, Any]:
    """Run ffprobe to extract duration, resolution, fps, and codec metadata."""
    ffprobe = _resolve_bin(settings.FFPROBE_PATH)
    if not ffprobe:
        raise RuntimeError(
            "FFprobe is not installed or not on PATH. Install FFmpeg (which includes ffprobe) "
            "or set FFPROBE_PATH in backend/.env."
        )

    cmd = [
        ffprobe,
        "-v", "error",
        "-print_format", "json",
        "-show_format",
        "-show_streams",
        video_path,
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
    if proc.returncode != 0:
        raise RuntimeError(f"FFprobe failed: {proc.stderr.strip() or 'Unknown error'}")

    data = json.loads(proc.stdout)
    fmt = data.get("format", {})
    streams = data.get("streams", [])
    video_stream = next((s for s in streams if s.get("codec_type") == "video"), {})

    fps = None
    raw_fps = video_stream.get("r_frame_rate") or video_stream.get("avg_frame_rate")
    if raw_fps and "/" in raw_fps:
        num, den = raw_fps.split("/", 1)
        try:
            fps = round(float(num) / float(den), 2) if float(den) else None
        except ValueError:
            fps = None

    return {
        "duration_seconds": float(fmt.get("duration") or 0.0),
        "file_size_bytes": int(fmt.get("size") or 0),
        "width": int(video_stream["width"]) if video_stream.get("width") else None,
        "height": int(video_stream["height"]) if video_stream.get("height") else None,
        "fps": fps,
        "codec": video_stream.get("codec_name"),
    }


def extract_audio(video_path: str, output_wav_path: str) -> str:
    """Extract 16kHz mono WAV audio using FFmpeg for speech recognition."""
    ffmpeg = _resolve_bin(settings.FFMPEG_PATH)
    if not ffmpeg:
        raise RuntimeError(
            "FFmpeg is not installed or not on PATH. Install FFmpeg or set FFMPEG_PATH in backend/.env."
        )

    Path(output_wav_path).parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        ffmpeg, "-y",
        "-i", video_path,
        "-vn",
        "-acodec", "pcm_s16le",
        "-ar", "16000",
        "-ac", "1",
        output_wav_path,
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=600)
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg audio extraction failed: {proc.stderr.strip()[:500]}")
    return output_wav_path


def detect_scenes(video_path: str) -> list[dict[str, float]]:
    """Detect scene boundaries using PySceneDetect when installed."""
    try:
        from scenedetect import open_video, SceneManager
        from scenedetect.detectors import ContentDetector
    except ImportError:
        return []

    video = open_video(video_path)
    scene_manager = SceneManager()
    scene_manager.add_detector(ContentDetector(threshold=27.0))
    scene_manager.detect_scenes(video)
    scenes = scene_manager.get_scene_list()
    return [
        {"start": round(s[0].get_seconds(), 2), "end": round(s[1].get_seconds(), 2)}
        for s in scenes
    ]


def transcribe_audio(audio_path: str, language: Optional[str] = None) -> dict[str, Any]:
    """Transcribe audio with faster-whisper and return timestamped segments with word timings."""
    try:
        from faster_whisper import WhisperModel
    except ImportError as exc:
        raise RuntimeError(
            "faster-whisper is not installed. Run `pip install faster-whisper` in the backend "
            "environment to enable real local speech-to-text transcription."
        ) from exc

    model = WhisperModel(settings.WHISPER_MODEL, device="auto", compute_type="int8")
    segments_iter, info = model.transcribe(
        audio_path,
        language=language if language and language != "auto" else None,
        word_timestamps=True,
        vad_filter=True,
    )

    segments: list[dict[str, Any]] = []
    full_parts: list[str] = []
    for idx, seg in enumerate(segments_iter):
        words = [
            {"word": w.word.strip(), "start": round(w.start, 2), "end": round(w.end, 2), "probability": round(w.probability, 3)}
            for w in (seg.words or [])
        ]
        text = seg.text.strip()
        full_parts.append(text)
        segments.append({
            "segment_index": idx,
            "speaker": "Speaker 1",
            "start_time": round(seg.start, 2),
            "end_time": round(seg.end, 2),
            "text": text,
            "words_json": words,
            "confidence": round(float(getattr(seg, "avg_logprob", 0.0)), 3),
        })

    return {
        "language": info.language or language or "en",
        "duration_seconds": round(float(info.duration or 0.0), 2),
        "full_text": " ".join(full_parts),
        "segments": segments,
    }


def analyze_highlights_with_gemini(
    transcript_segments: list[dict[str, Any]],
    scenes: list[dict[str, float]],
    max_clips: int = 8,
) -> list[dict[str, Any]]:
    """Use Gemini API to detect engaging highlights, hooks, titles, and real scores."""
    if not settings.GEMINI_API_KEY:
        raise RuntimeError(
            "GEMINI_API_KEY is not configured in backend/.env. Add a Gemini API key to enable "
            "real AI highlight detection and title generation."
        )

    try:
        import httpx
    except ImportError as exc:
        raise RuntimeError("httpx is required for Gemini API calls.") from exc

    compact_transcript = "\n".join(
        f"[{s['start_time']:.1f}s - {s['end_time']:.1f}s] {s['text']}"
        for s in transcript_segments[:300]
    )
    prompt = f"""You are a viral short-form video editor. Analyze this timestamped transcript and identify up to {max_clips} engaging short clips (15 to 75 seconds each).

Look for:
- Strong hooks and insights
- Funny or surprising moments
- Emotional or high-energy moments
- Self-contained stories or debates

Transcript:
{compact_transcript}

Scene count detected: {len(scenes)}

Return ONLY a valid JSON array of objects with exact keys:
title (string, catchy <= 70 chars),
hook (string, opening hook line),
description (string, 1-2 sentences),
category (one of: "insight", "humor", "emotion", "excitement"),
topic_group (string, short topic label),
start_time (number in seconds),
end_time (number in seconds),
highlight_score (number 0-100 representing engagement potential),
transcript_excerpt (string, concise excerpt).
"""

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.GEMINI_MODEL}:generateContent"
    resp = httpx.post(
        url,
        params={"key": settings.GEMINI_API_KEY},
        json={
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0.4, "responseMimeType": "application/json"},
        },
        timeout=90.0,
    )
    if resp.status_code != 200:
        raise RuntimeError(f"Gemini API error ({resp.status_code}): {resp.text[:400]}")

    payload = resp.json()
    text = (
        payload.get("candidates", [{}])[0]
        .get("content", {})
        .get("parts", [{}])[0]
        .get("text", "[]")
    )
    parsed = json.loads(text)
    if not isinstance(parsed, list):
        raise RuntimeError("Gemini API returned unexpected JSON structure.")
    return parsed


def cut_and_render_clip(
    source_video: str,
    output_path: str,
    start_time: float,
    end_time: float,
    aspect_ratio: str = "9:16",
    background_mode: str = "blur",
    srt_path: Optional[str] = None,
    playback_speed: float = 1.0,
    volume: float = 1.0,
    rotation: int = 0,
) -> str:
    """Cut, reframe, optionally burn captions, and render a clip with FFmpeg."""
    ffmpeg = _resolve_bin(settings.FFMPEG_PATH)
    if not ffmpeg:
        raise RuntimeError(
            "FFmpeg is not installed or not on PATH. Install FFmpeg or set FFMPEG_PATH in backend/.env."
        )

    duration = max(0.5, end_time - start_time)
    Path(output_path).parent.mkdir(parents=True, exist_ok=True)

    ratio_dims = {
        "9:16": (1080, 1920),
        "1:1": (1080, 1080),
        "16:9": (1920, 1080),
    }
    w, h = ratio_dims.get(aspect_ratio, (1080, 1920))

    vf_parts: list[str] = []
    if rotation in (90, 180, 270):
        if rotation == 90:
            vf_parts.append("transpose=1")
        elif rotation == 180:
            vf_parts.append("transpose=2,transpose=2")
        elif rotation == 270:
            vf_parts.append("transpose=2")

    if background_mode == "blur":
        filter_complex = (
            f"[0:v]scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},boxblur=20:5[bg];"
            f"[0:v]scale={w}:{h}:force_original_aspect_ratio=decrease[fg];"
            f"[bg][fg]overlay=(W-w)/2:(H-h)/2[vout]"
        )
        cmd = [
            ffmpeg, "-y",
            "-ss", f"{start_time:.2f}",
            "-t", f"{duration:.2f}",
            "-i", source_video,
            "-filter_complex", filter_complex,
            "-map", "[vout]",
            "-map", "0:a?",
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "23",
            "-c:a", "aac", "-b:a", "128k",
            "-movflags", "+faststart",
            output_path,
        ]
    else:
        vf_parts.append(f"scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h}")
        if srt_path and os.path.isfile(srt_path):
            escaped = srt_path.replace("\\", "/").replace(":", "\\:")
            vf_parts.append(f"subtitles='{escaped}'")
        if playback_speed != 1.0 and 0.5 <= playback_speed <= 2.0:
            vf_parts.append(f"setpts={1.0/playback_speed:.3f}*PTS")

        af_parts: list[str] = []
        if playback_speed != 1.0 and 0.5 <= playback_speed <= 2.0:
            af_parts.append(f"atempo={playback_speed:.2f}")
        if volume != 1.0 and 0.0 <= volume <= 3.0:
            af_parts.append(f"volume={volume:.2f}")

        cmd = [
            ffmpeg, "-y",
            "-ss", f"{start_time:.2f}",
            "-t", f"{duration:.2f}",
            "-i", source_video,
            "-vf", ",".join(vf_parts),
        ]
        if af_parts:
            cmd += ["-af", ",".join(af_parts)]
        cmd += [
            "-c:v", "libx264", "-preset", "veryfast", "-crf", "23",
            "-c:a", "aac", "-b:a", "128k",
            "-movflags", "+faststart",
            output_path,
        ]

    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=600)
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg render failed: {proc.stderr.strip()[:500]}")
    return output_path


def run_clip_pipeline(
    job_updater: Callable[[str, int, str, Optional[str]], None],
    source_video_path: str,
    audio_dir: str,
    clips_dir: str,
    language: str = "en",
    aspect_ratio: str = "9:16",
) -> dict[str, Any]:
    """Execute the real asynchronous pipeline with honest status updates."""
    job_updater("Validating", 10, "Inspecting video stream with FFprobe", None)
    probe = probe_video(source_video_path)

    job_updater("Extracting Audio", 25, "Extracting 16kHz mono audio via FFmpeg", None)
    audio_path = os.path.join(audio_dir, f"{Path(source_video_path).stem}.wav")
    extract_audio(source_video_path, audio_path)

    job_updater("Transcribing", 45, "Transcribing speech with faster-whisper", None)
    transcript = transcribe_audio(audio_path, language=language)

    job_updater("Analyzing", 62, "Detecting visual scene boundaries", None)
    scenes = detect_scenes(source_video_path)

    job_updater("Detecting Highlights", 75, "Running Gemini AI highlight detection", None)
    moments = analyze_highlights_with_gemini(transcript["segments"], scenes)

    job_updater("Generating Clips", 88, f"Rendering {len(moments)} clip(s) via FFmpeg", None)
    rendered_clips: list[dict[str, Any]] = []
    for idx, m in enumerate(moments):
        out_file = os.path.join(clips_dir, f"{Path(source_video_path).stem}_clip_{idx + 1}.mp4")
        start_t = float(m.get("start_time", 0.0))
        end_t = float(m.get("end_time", start_t + 30.0))
        cut_and_render_clip(source_video_path, out_file, start_t, end_t, aspect_ratio=aspect_ratio)
        rendered_clips.append({**m, "video_path": out_file, "duration_seconds": round(end_t - start_t, 2)})

    return {
        "probe": probe,
        "audio_path": audio_path,
        "transcript": transcript,
        "scenes": scenes,
        "clips": rendered_clips,
    }


def format_timestamp_srt(seconds: float) -> str:
    ms = int(round((seconds - int(seconds)) * 1000))
    total = int(seconds)
    hrs, rem = divmod(total, 3600)
    mins, secs = divmod(rem, 60)
    return f"{hrs:02d}:{mins:02d}:{secs:02d},{ms:03d}"


def format_timestamp_vtt(seconds: float) -> str:
    return format_timestamp_srt(seconds).replace(",", ".")


def export_transcript_srt(segments: list[dict[str, Any]]) -> str:
    lines: list[str] = []
    for i, s in enumerate(segments, 1):
        lines.append(str(i))
        lines.append(f"{format_timestamp_srt(s['start_time'])} --> {format_timestamp_srt(s['end_time'])}")
        lines.append(s["text"])
        lines.append("")
    return "\n".join(lines)


def export_transcript_vtt(segments: list[dict[str, Any]]) -> str:
    lines = ["WEBVTT", ""]
    for s in segments:
        lines.append(f"{format_timestamp_vtt(s['start_time'])} --> {format_timestamp_vtt(s['end_time'])}")
        lines.append(s["text"])
        lines.append("")
    return "\n".join(lines)
