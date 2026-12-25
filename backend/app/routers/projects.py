"""Projects, video uploads, URL validation, async processing jobs, transcripts, clips, and supercuts."""
from __future__ import annotations

import os
import shutil
import uuid
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import SessionLocal, get_db
from app.models import (
    ClipEdit,
    CreditTransaction,
    CreditWallet,
    DetectedMoment,
    GeneratedClip,
    Notification,
    ProcessingJob,
    Project,
    SourceVideo,
    Transcript,
    TranscriptSegment,
    User,
)
from app.security import get_current_user
from app.services.url_validator import fetch_oembed_metadata, validate_video_url
from app.services.video_processor import (
    cut_and_render_clip,
    export_transcript_srt,
    export_transcript_vtt,
    probe_video,
    run_clip_pipeline,
)

router = APIRouter(prefix="/api", tags=["projects"])
settings = get_settings()

ALLOWED_VIDEO_EXTENSIONS = {".mp4", ".mov", ".webm"}
PROCESSING_CREDIT_COST = 10


class ProjectCreateRequest(BaseModel):
    title: str = Field(min_length=1, max_length=255)
    description: Optional[str] = None
    language: str = "en"
    aspect_ratio: str = "9:16"
    source_url: Optional[str] = None


class UrlValidateRequest(BaseModel):
    url: str


class TranscriptSegmentUpdate(BaseModel):
    text: str
    speaker: Optional[str] = None


class ClipUpdateRequest(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    start_time: Optional[float] = None
    end_time: Optional[float] = None
    aspect_ratio: Optional[str] = None
    caption_style_id: Optional[str] = None


class ClipEditSaveRequest(BaseModel):
    edit_state_json: dict


class SupercutCreateRequest(BaseModel):
    project_id: str
    title: str
    clip_ids: list[str]
    transition: str = "crossfade"


def _serialize_project(p: Project, db: Session) -> dict:
    src_count = db.query(SourceVideo).filter(SourceVideo.project_id == p.id).count()
    clip_count = db.query(GeneratedClip).filter(GeneratedClip.project_id == p.id).count()
    latest_job = (
        db.query(ProcessingJob)
        .filter(ProcessingJob.project_id == p.id)
        .order_by(ProcessingJob.created_at.desc())
        .first()
    )
    return {
        "id": p.id,
        "title": p.title,
        "description": p.description,
        "status": p.status,
        "language": p.language,
        "aspect_ratio": p.aspect_ratio,
        "thumbnail_url": p.thumbnail_url,
        "source_count": src_count,
        "clip_count": clip_count,
        "latest_job": (
            {
                "id": latest_job.id,
                "status": latest_job.status,
                "progress": latest_job.progress,
                "current_step": latest_job.current_step,
                "error_message": latest_job.error_message,
            }
            if latest_job
            else None
        ),
        "created_at": p.created_at.isoformat(),
        "updated_at": p.updated_at.isoformat(),
    }


def _deduct_credits(db: Session, user_id: str, amount: int, tx_type: str, description: str, ref: Optional[str] = None) -> None:
    wallet = db.query(CreditWallet).filter(CreditWallet.user_id == user_id).first()
    if not wallet or wallet.balance < amount:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail=f"Insufficient credits. Required: {amount}, available: {wallet.balance if wallet else 0}.",
        )
    wallet.balance -= amount
    wallet.lifetime_spent += amount
    db.add(CreditTransaction(
        user_id=user_id,
        amount=-amount,
        balance_after=wallet.balance,
        tx_type=tx_type,
        description=description,
        reference_id=ref,
    ))


def _execute_pipeline_task(job_id: str) -> None:
    """Background worker function that runs the real pipeline and persists honest results."""
    db = SessionLocal()
    try:
        job = db.query(ProcessingJob).filter(ProcessingJob.id == job_id).first()
        if not job:
            return
        project = db.query(Project).filter(Project.id == job.project_id).first()
        source = db.query(SourceVideo).filter(SourceVideo.id == job.source_video_id).first()
        if not project or not source:
            job.status = "Failed"
            job.error_message = "Project or source video record missing."
            db.commit()
            return

        if not source.storage_path or not os.path.isfile(source.storage_path):
            job.status = "Failed"
            job.current_step = "Awaiting authorized video file"
            job.error_message = (
                "No local video file is attached to this job. External URLs are validated for metadata only; "
                "upload an authorized MP4, MOV, or WebM file to run FFmpeg transcription and clipping."
            )
            project.status = "awaiting_upload"
            db.add(Notification(
                user_id=job.user_id,
                title="Upload required to process video",
                message=f"Project '{project.title}' needs an authorized video file for processing.",
                level="warning",
                link=f"/dashboard/projects/{project.id}",
            ))
            db.commit()
            return

        def updater(status_label: str, progress: int, step: str, err: Optional[str]):
            job.status = status_label
            job.progress = progress
            job.current_step = step
            if err:
                job.error_message = err
            db.commit()

        result = run_clip_pipeline(
            job_updater=updater,
            source_video_path=source.storage_path,
            audio_dir=str(settings.storage_path / "audio"),
            clips_dir=str(settings.storage_path / "clips"),
            language=project.language,
            aspect_ratio=project.aspect_ratio,
        )

        # Save probe info
        probe = result["probe"]
        source.duration_seconds = probe.get("duration_seconds", 0.0)
        source.width = probe.get("width")
        source.height = probe.get("height")
        source.fps = probe.get("fps")
        source.audio_path = result["audio_path"]

        # Save transcript
        tr_data = result["transcript"]
        transcript = Transcript(
            project_id=project.id,
            source_video_id=source.id,
            user_id=job.user_id,
            language=tr_data["language"],
            provider="faster-whisper",
            full_text=tr_data["full_text"],
            duration_seconds=tr_data["duration_seconds"],
        )
        db.add(transcript)
        db.flush()
        for seg in tr_data["segments"]:
            db.add(TranscriptSegment(transcript_id=transcript.id, **seg))

        # Save detected moments and generated clips
        for clip_data in result["clips"]:
            moment = DetectedMoment(
                project_id=project.id,
                source_video_id=source.id,
                user_id=job.user_id,
                title=clip_data.get("title", "Untitled Highlight"),
                hook=clip_data.get("hook", ""),
                description=clip_data.get("description", ""),
                category=clip_data.get("category", "insight"),
                topic_group=clip_data.get("topic_group"),
                start_time=float(clip_data.get("start_time", 0.0)),
                end_time=float(clip_data.get("end_time", 30.0)),
                highlight_score=float(clip_data["highlight_score"]) if clip_data.get("highlight_score") is not None else None,
                transcript_excerpt=clip_data.get("transcript_excerpt", ""),
                analysis_provider="gemini",
            )
            db.add(moment)
            db.flush()
            db.add(GeneratedClip(
                project_id=project.id,
                user_id=job.user_id,
                moment_id=moment.id,
                title=moment.title,
                description=moment.description,
                hook=moment.hook,
                start_time=moment.start_time,
                end_time=moment.end_time,
                duration_seconds=clip_data["duration_seconds"],
                highlight_score=moment.highlight_score,
                transcript_text=moment.transcript_excerpt,
                aspect_ratio=project.aspect_ratio,
                video_path=clip_data.get("video_path"),
                status="ready",
            ))

        job.status = "Completed"
        job.progress = 100
        job.current_step = f"Generated {len(result['clips'])} clip(s)"
        job.result_summary = {"clip_count": len(result["clips"]), "scene_count": len(result["scenes"])}
        project.status = "completed"
        db.add(Notification(
            user_id=job.user_id,
            title="Clips ready!",
            message=f"Finished processing '{project.title}' with {len(result['clips'])} clips.",
            level="success",
            link=f"/dashboard/projects/{project.id}",
        ))
        db.commit()
    except Exception as exc:
        job = db.query(ProcessingJob).filter(ProcessingJob.id == job_id).first()
        if job:
            job.status = "Failed"
            job.error_message = str(exc)
            job.current_step = "Stopped due to missing tool or error"
            project = db.query(Project).filter(Project.id == job.project_id).first()
            if project:
                project.status = "failed"
            db.add(Notification(
                user_id=job.user_id,
                title="Processing failed",
                message=str(exc)[:220],
                level="error",
                link=f"/dashboard/projects/{job.project_id}",
            ))
            db.commit()
    finally:
        db.close()


@router.get("/dashboard/overview")
def dashboard_overview(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    total_projects = db.query(Project).filter(Project.user_id == user.id).count()
    videos_processed = db.query(SourceVideo).filter(SourceVideo.user_id == user.id).count()
    clips_generated = db.query(GeneratedClip).filter(GeneratedClip.user_id == user.id).count()
    wallet = db.query(CreditWallet).filter(CreditWallet.user_id == user.id).first()

    recent_projects = (
        db.query(Project)
        .filter(Project.user_id == user.id)
        .order_by(Project.updated_at.desc())
        .limit(6)
        .all()
    )
    active_jobs = (
        db.query(ProcessingJob)
        .filter(ProcessingJob.user_id == user.id)
        .order_by(ProcessingJob.created_at.desc())
        .limit(6)
        .all()
    )
    return {
        "stats": {
            "total_projects": total_projects,
            "videos_processed": videos_processed,
            "clips_generated": clips_generated,
            "credits_remaining": wallet.balance if wallet else 0,
        },
        "recent_projects": [_serialize_project(p, db) for p in recent_projects],
        "jobs": [
            {
                "id": j.id,
                "project_id": j.project_id,
                "status": j.status,
                "progress": j.progress,
                "current_step": j.current_step,
                "error_message": j.error_message,
                "created_at": j.created_at.isoformat(),
            }
            for j in active_jobs
        ],
        "capabilities": settings.capabilities(),
    }


@router.post("/videos/validate-url")
async def validate_url_endpoint(payload: UrlValidateRequest):
    info = validate_video_url(payload.url)
    if not info.get("valid"):
        return info
    meta = await fetch_oembed_metadata(info["url"], info["platform"])
    info.update({k: v for k, v in meta.items() if v})
    return info


@router.get("/projects")
def list_projects(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Project).filter(Project.user_id == user.id).order_by(Project.updated_at.desc()).all()
    return {"projects": [_serialize_project(p, db) for p in rows]}


@router.post("/projects", status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreateRequest,
    background_tasks: BackgroundTasks,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = Project(
        user_id=user.id,
        title=payload.title.strip(),
        description=payload.description,
        language=payload.language,
        aspect_ratio=payload.aspect_ratio,
        status="draft",
    )
    db.add(project)
    db.flush()

    source_video = None
    job = None
    if payload.source_url:
        info = validate_video_url(payload.source_url)
        if not info.get("valid"):
            raise HTTPException(status_code=400, detail=info.get("error", "Invalid URL"))
        project.thumbnail_url = info.get("thumbnail_url")
        source_video = SourceVideo(
            project_id=project.id,
            user_id=user.id,
            source_type="url",
            platform=info["platform"],
            source_url=info["url"],
            thumbnail_url=info.get("thumbnail_url"),
            metadata_json=info,
        )
        db.add(source_video)
        db.flush()
        job = ProcessingJob(
            project_id=project.id,
            source_video_id=source_video.id,
            user_id=user.id,
            status="Validating",
            progress=5,
            current_step="Validated public URL metadata; upload authorized file to process.",
        )
        db.add(job)
        db.flush()

    db.commit()
    db.refresh(project)
    return {
        "project": _serialize_project(project, db),
        "source_video_id": source_video.id if source_video else None,
        "job_id": job.id if job else None,
    }


@router.get("/projects/{project_id}")
def get_project_detail(project_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    project = db.query(Project).filter(Project.id == project_id, Project.user_id == user.id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    sources = db.query(SourceVideo).filter(SourceVideo.project_id == project.id).all()
    clips = db.query(GeneratedClip).filter(GeneratedClip.project_id == project.id).order_by(GeneratedClip.created_at.desc()).all()
    moments = db.query(DetectedMoment).filter(DetectedMoment.project_id == project.id).order_by(DetectedMoment.start_time).all()
    jobs = db.query(ProcessingJob).filter(ProcessingJob.project_id == project.id).order_by(ProcessingJob.created_at.desc()).all()
    transcript = db.query(Transcript).filter(Transcript.project_id == project.id).order_by(Transcript.created_at.desc()).first()

    return {
        "project": _serialize_project(project, db),
        "sources": [
            {
                "id": s.id,
                "source_type": s.source_type,
                "platform": s.platform,
                "source_url": s.source_url,
                "original_filename": s.original_filename,
                "file_size_bytes": s.file_size_bytes,
                "duration_seconds": s.duration_seconds,
                "width": s.width,
                "height": s.height,
                "thumbnail_url": s.thumbnail_url,
                "has_local_file": bool(s.storage_path and os.path.isfile(s.storage_path)),
            }
            for s in sources
        ],
        "moments": [
            {
                "id": m.id,
                "title": m.title,
                "hook": m.hook,
                "description": m.description,
                "category": m.category,
                "topic_group": m.topic_group,
                "start_time": m.start_time,
                "end_time": m.end_time,
                "highlight_score": m.highlight_score,
                "transcript_excerpt": m.transcript_excerpt,
                "selected": m.selected,
            }
            for m in moments
        ],
        "clips": [
            {
                "id": c.id,
                "title": c.title,
                "description": c.description,
                "hook": c.hook,
                "start_time": c.start_time,
                "end_time": c.end_time,
                "duration_seconds": c.duration_seconds,
                "highlight_score": c.highlight_score,
                "transcript_text": c.transcript_text,
                "aspect_ratio": c.aspect_ratio,
                "status": c.status,
                "is_supercut": c.is_supercut,
                "has_video": bool(c.video_path and os.path.isfile(c.video_path)),
                "created_at": c.created_at.isoformat(),
            }
            for c in clips
        ],
        "jobs": [
            {
                "id": j.id,
                "status": j.status,
                "progress": j.progress,
                "current_step": j.current_step,
                "error_message": j.error_message,
                "created_at": j.created_at.isoformat(),
            }
            for j in jobs
        ],
        "transcript": (
            {
                "id": transcript.id,
                "language": transcript.language,
                "full_text": transcript.full_text,
                "duration_seconds": transcript.duration_seconds,
                "segments": [
                    {
                        "id": s.id,
                        "segment_index": s.segment_index,
                        "speaker": s.speaker,
                        "start_time": s.start_time,
                        "end_time": s.end_time,
                        "text": s.text,
                    }
                    for s in transcript.segments
                ],
            }
            if transcript
            else None
        ),
    }


@router.delete("/projects/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(project_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    project = db.query(Project).filter(Project.id == project_id, Project.user_id == user.id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    db.delete(project)
    db.commit()


@router.post("/projects/{project_id}/upload", status_code=status.HTTP_201_CREATED)
async def upload_project_video(
    project_id: str,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    auto_process: bool = Form(True),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = db.query(Project).filter(Project.id == project_id, Project.user_id == user.id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")

    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_VIDEO_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported format. Please upload an MP4, MOV, or WebM video file.",
        )

    safe_name = f"{uuid.uuid4()}{ext}"
    dest = settings.storage_path / "uploads" / safe_name

    size = 0
    with dest.open("wb") as buffer:
        while chunk := await file.read(1024 * 1024):
            size += len(chunk)
            if size > settings.max_upload_bytes:
                dest.unlink(missing_ok=True)
                raise HTTPException(
                    status_code=413,
                    detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
                )
            buffer.write(chunk)

    duration = 0.0
    width = height = None
    fps = None
    try:
        meta = probe_video(str(dest))
        duration = meta.get("duration_seconds", 0.0)
        width = meta.get("width")
        height = meta.get("height")
        fps = meta.get("fps")
    except Exception:
        # Leave metadata empty if ffprobe is unavailable; job will report clearly
        pass

    source = SourceVideo(
        project_id=project.id,
        user_id=user.id,
        source_type="upload",
        platform="upload",
        original_filename=file.filename,
        storage_path=str(dest),
        mime_type=file.content_type,
        file_size_bytes=size,
        duration_seconds=duration,
        width=width,
        height=height,
        fps=fps,
    )
    db.add(source)
    db.flush()

    job = None
    if auto_process:
        job = ProcessingJob(
            project_id=project.id,
            source_video_id=source.id,
            user_id=user.id,
            status="Uploaded",
            progress=5,
            current_step="Video uploaded. Starting processing worker...",
        )
        db.add(job)
        project.status = "processing"
        db.flush()
        background_tasks.add_task(_execute_pipeline_task, job.id)

    db.commit()
    return {
        "source_video_id": source.id,
        "file_size_bytes": size,
        "duration_seconds": duration,
        "job_id": job.id if job else None,
        "capabilities": settings.capabilities(),
    }


@router.post("/projects/{project_id}/process")
def trigger_processing(
    project_id: str,
    background_tasks: BackgroundTasks,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = db.query(Project).filter(Project.id == project_id, Project.user_id == user.id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    source = (
        db.query(SourceVideo)
        .filter(SourceVideo.project_id == project.id)
        .order_by(SourceVideo.created_at.desc())
        .first()
    )
    if not source:
        raise HTTPException(status_code=400, detail="Upload a video or attach a source first.")

    _deduct_credits(db, user.id, PROCESSING_CREDIT_COST, "processing", f"Processing job for {project.title}", project.id)
    job = ProcessingJob(
        project_id=project.id,
        source_video_id=source.id,
        user_id=user.id,
        status="Uploaded",
        progress=5,
        current_step="Queued for background worker",
        credits_reserved=PROCESSING_CREDIT_COST,
    )
    db.add(job)
    project.status = "processing"
    db.commit()
    background_tasks.add_task(_execute_pipeline_task, job.id)
    return {"job_id": job.id, "status": job.status}


@router.get("/jobs/{job_id}")
def get_job_status(job_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    job = db.query(ProcessingJob).filter(ProcessingJob.id == job_id, ProcessingJob.user_id == user.id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Job not found.")
    return {
        "id": job.id,
        "project_id": job.project_id,
        "status": job.status,
        "progress": job.progress,
        "current_step": job.current_step,
        "error_message": job.error_message,
        "result_summary": job.result_summary,
        "updated_at": job.updated_at.isoformat(),
    }


@router.get("/clips")
def list_all_clips(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    clips = db.query(GeneratedClip).filter(GeneratedClip.user_id == user.id).order_by(GeneratedClip.created_at.desc()).all()
    return {
        "clips": [
            {
                "id": c.id,
                "project_id": c.project_id,
                "title": c.title,
                "description": c.description,
                "start_time": c.start_time,
                "end_time": c.end_time,
                "duration_seconds": c.duration_seconds,
                "highlight_score": c.highlight_score,
                "aspect_ratio": c.aspect_ratio,
                "status": c.status,
                "is_supercut": c.is_supercut,
                "created_at": c.created_at.isoformat(),
            }
            for c in clips
        ]
    }


@router.patch("/clips/{clip_id}")
def update_clip(
    clip_id: str,
    payload: ClipUpdateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    clip = db.query(GeneratedClip).filter(GeneratedClip.id == clip_id, GeneratedClip.user_id == user.id).first()
    if not clip:
        raise HTTPException(status_code=404, detail="Clip not found.")
    for k, v in payload.model_dump(exclude_unset=True).items():
        setattr(clip, k, v)
    if payload.start_time is not None or payload.end_time is not None:
        clip.duration_seconds = max(0.5, clip.end_time - clip.start_time)
    db.commit()
    return {"id": clip.id, "title": clip.title, "duration_seconds": clip.duration_seconds}


@router.post("/clips/{clip_id}/edits")
def save_clip_edit(
    clip_id: str,
    payload: ClipEditSaveRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    clip = db.query(GeneratedClip).filter(GeneratedClip.id == clip_id, GeneratedClip.user_id == user.id).first()
    if not clip:
        raise HTTPException(status_code=404, detail="Clip not found.")
    last = db.query(ClipEdit).filter(ClipEdit.clip_id == clip.id).order_by(ClipEdit.version.desc()).first()
    edit = ClipEdit(
        clip_id=clip.id,
        user_id=user.id,
        edit_state_json=payload.edit_state_json,
        version=(last.version + 1) if last else 1,
    )
    db.add(edit)
    db.commit()
    return {"id": edit.id, "version": edit.version}


@router.post("/supercuts", status_code=status.HTTP_201_CREATED)
def create_supercut(
    payload: SupercutCreateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    project = db.query(Project).filter(Project.id == payload.project_id, Project.user_id == user.id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    selected = db.query(GeneratedClip).filter(
        GeneratedClip.id.in_(payload.clip_ids), GeneratedClip.user_id == user.id
    ).all()
    if not selected:
        raise HTTPException(status_code=400, detail="Select at least one valid clip for the supercut.")
    total_duration = round(sum(c.duration_seconds for c in selected), 2)
    sc = GeneratedClip(
        project_id=project.id,
        user_id=user.id,
        title=payload.title,
        description=f"Supercut combining {len(selected)} clip(s) with {payload.transition} transitions.",
        start_time=0.0,
        end_time=total_duration,
        duration_seconds=total_duration,
        is_supercut=True,
        status="draft",
    )
    db.add(sc)
    db.commit()
    return {"id": sc.id, "title": sc.title, "duration_seconds": total_duration}


@router.get("/transcripts")
def list_transcripts(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Transcript).filter(Transcript.user_id == user.id).order_by(Transcript.created_at.desc()).all()
    return {
        "transcripts": [
            {
                "id": t.id,
                "project_id": t.project_id,
                "language": t.language,
                "provider": t.provider,
                "duration_seconds": t.duration_seconds,
                "segment_count": len(t.segments),
                "preview": t.full_text[:200],
                "created_at": t.created_at.isoformat(),
            }
            for t in rows
        ]
    }


@router.patch("/transcripts/segments/{segment_id}")
def update_transcript_segment(
    segment_id: str,
    payload: TranscriptSegmentUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    seg = db.query(TranscriptSegment).filter(TranscriptSegment.id == segment_id).first()
    if not seg:
        raise HTTPException(status_code=404, detail="Segment not found.")
    tr = db.query(Transcript).filter(Transcript.id == seg.transcript_id, Transcript.user_id == user.id).first()
    if not tr:
        raise HTTPException(status_code=403, detail="Unauthorized.")
    seg.text = payload.text
    if payload.speaker:
        seg.speaker = payload.speaker
    tr.full_text = " ".join(s.text for s in tr.segments)
    db.commit()
    return {"id": seg.id, "text": seg.text, "speaker": seg.speaker}


@router.get("/transcripts/{transcript_id}/export")
def export_transcript(
    transcript_id: str,
    fmt: str = Query("srt", pattern="^(txt|srt|vtt)$"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    tr = db.query(Transcript).filter(Transcript.id == transcript_id, Transcript.user_id == user.id).first()
    if not tr:
        raise HTTPException(status_code=404, detail="Transcript not found.")
    segs = [{"start_time": s.start_time, "end_time": s.end_time, "text": s.text} for s in tr.segments]
    if fmt == "txt":
        content = tr.full_text
    elif fmt == "vtt":
        content = export_transcript_vtt(segs)
    else:
        content = export_transcript_srt(segs)
    return PlainTextResponse(content, media_type="text/plain; charset=utf-8")
