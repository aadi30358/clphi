# CutPulse — AI Video Clipping & Repurposing SaaS Platform

An original, full-stack AI video clipping, captioning, editing, and social publishing platform built with **React + Vite + TypeScript + Tailwind CSS** on the frontend and **Python FastAPI + SQLAlchemy + FFmpeg + Whisper + Gemini** on the backend.

## Architecture

```
├── frontend/               # React 18, Vite, TypeScript, Tailwind CSS, Framer Motion
│   ├── src/pages/          # Landing page, Auth pages, Admin Panel
│   ├── src/pages/dashboard/# Overview, Create Clips, Projects, Editor, Captions, etc.
│   └── src/lib/            # API client, Auth context, Theme context, Toast provider
├── backend/                # FastAPI REST API + background processing workers
│   ├── app/models.py       # 21+ ORM models matching Supabase PostgreSQL schema
│   ├── app/routers/        # auth, projects, studio, integrations, admin
│   └── app/services/       # URL validator, FFmpeg/Whisper/Gemini pipeline, seeding
└── supabase/schema.sql     # Production PostgreSQL DDL with Row Level Security (RLS)
```

## Quick Start (Local Development)

### 1. Backend
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate      # Windows
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --port 8000
```

> **Optional AI & Video Processing Tools** (required for real rendering & AI highlights):
> - Install **FFmpeg / FFprobe** and ensure both are on `PATH` (or set `FFMPEG_PATH` / `FFPROBE_PATH` in `backend/.env`).
> - Uncomment and install `faster-whisper`, `scenedetect`, and `opencv-python-headless` in `backend/requirements.txt`.
> - Add `GEMINI_API_KEY` to `backend/.env` for Gemini highlight detection and title generation.
>
> CutPulse never fakes AI scores, transcripts, or completion states. If a tool or credential is missing, jobs fail cleanly with an actionable message and the Dashboard Overview displays exact capability status.

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```

Visit `http://localhost:5173`. API docs are available at `http://localhost:8000/docs`.

## Environment Variables & Credentials

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | SQLite locally; PostgreSQL/Supabase connection string in production |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_JWT_SECRET` | Supabase Auth & Storage |
| `GEMINI_API_KEY` | Real AI highlight detection, titles & hooks |
| `FFMPEG_PATH`, `FFPROBE_PATH` | Real video probing, audio extraction, clipping & caption burn-in |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Indian INR payments & webhook verification |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | International USD payments & webhook verification |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, etc. | Official social OAuth publishing |
| `ADMIN_EMAIL` | First user registering with this email gets `super_admin` access |

## Deployment
- **Frontend**: Deploy `frontend/` to Vercel with `VITE_API_URL` pointing to your backend.
- **Backend**: Deploy `backend/` to Render/Fly/Railway with a Docker image containing FFmpeg.
- **Database**: Apply `supabase/schema.sql` in your Supabase SQL Editor for PostgreSQL + RLS.
