<!-- Plain-English description: Main project README describing VibeCheck, its multimodal architecture, quickstart instructions, scoring formula, and final project checklist. -->

# VibeCheck: Multimodal Virality Engine

VibeCheck is an end-to-end full-stack web platform designed to evaluate and enhance short-form video content virality (TikTok, Instagram Reels, YouTube Shorts). A creator uploads a video, an asynchronous background worker analyzes the video across multimodal dimensions using OpenCV and FFmpeg (hook pacing, visual motion dynamics, mobile aspect ratio, and audio loudness), and the creator receives an overall 0–100 Virality Potential Score alongside detailed, data-driven critiques citing real measured numbers.

---

## Architecture

The system consists of a Next.js client, a FastAPI REST API backend, a PostgreSQL relational database (with local SQLite dev runner), a Redis task queue, and a Celery background worker.

```mermaid
flowchart LR
    Client[Client / Next.js] -->|Upload Video & View Results| FastAPI[FastAPI Backend]
    FastAPI -->|Store Metadata & State| Postgres[(PostgreSQL 15 / SQLite)]
    FastAPI -->|Enqueue Analysis Job| Redis[(Redis Queue / In-Process Worker)]
    Redis -->|Consume Task| Worker[Celery / Local Analysis Worker]
    Worker -->|Measure OpenCV & FFmpeg Signals| Worker
    Worker -->|Save Virality Score & Critiques| Postgres
```

---

## Video Analysis & Scoring Engine

VibeCheck relies on **honest, measurable video fundamentals**, rather than an opaque black-box model claiming to predict the future.

### The 6-Part Virality Potential Formula (0–100)
Detailed in [docs/scoring.md](file:///c:/Users/somti/Downloads/VibeCheck/docs/scoring.md):

1. **Hook Scene Cuts (25 pts)**: HSV color histogram correlation across frames in the first 3.0 seconds (&ge;2 cuts for high-energy pattern interrupts).
2. **Vertical Format (20 pts)**: Fills 100% of mobile screens with native 9:16 vertical aspect ratio.
3. **Sweet Spot Duration (15 pts)**: Optimal completion window (7s to 45s).
4. **Visual Motion Dynamics (15 pts)**: Mean frame difference sampled at 2 fps across runtime.
5. **Audio Presence & Loudness (15 pts)**: FFmpeg `volumedetect` measuring stream presence and mean volume (-32 dB to -10 dB).
6. **First Frame Brightness (10 pts)**: Well-exposed hook thumbnail (50 to 210 grayscale intensity).

### Data-Driven Multi-Agent Critiques
Every generated critique quotes physical numbers measured directly from that video:
- **Hook Doctor**: Cites the exact cut count detected in the first 3 seconds.
- **Format Coach**: Cites the detected dimensions (e.g. `1080x1920`) and aspect ratio.
- **Audio Engineer**: Cites measured volume in dB or missing audio tracks.
- **Motion Scout**: Cites the visual motion index across the runtime.

---

## How to Run

### Option A: Local Full-Stack Runner (Recommended — Single Command)

To run the entire app (FastAPI backend + Next.js frontend + background analysis worker) without Docker:

```powershell
python scripts/run_local.py
```

This single command:
1. Automatically clears any orphaned processes on development ports 8000 and 3000.
2. Initializes the local database and seeds creator accounts and personas.
3. Starts the in-process background video analysis watcher.
4. Starts the **Next.js Web App** on [http://localhost:3000](http://localhost:3000).
5. Starts the **FastAPI REST API** on [http://localhost:8000](http://localhost:8000) (Swagger docs at [http://localhost:8000/docs](http://localhost:8000/docs)).

---

### Option B: Docker Compose (Full Containerized Stack)

If you have Docker Desktop installed:

1. **Copy Environment Configuration:**
   ```powershell
   Copy-Item .env.example .env
   ```

2. **Generate RSA Keypair for RS256 JWT Signing:**
   ```powershell
   python scripts/generate_keys.py
   ```

3. **Start All Services via Docker Compose:**
   ```powershell
   docker compose up --build
   ```

---

## URLs & Test Credentials

- **Web Application (Frontend):** [http://localhost:3000](http://localhost:3000)
- **API Documentation (Swagger UI):** [http://localhost:8000/docs](http://localhost:8000/docs)

### Test Accounts (DEV ONLY)
- **Creator Account:**
  - Email: `creator@vibecheck.test`
  - Password: `CreatorDevPassword123!`
- **Admin Account:**
  - Email: `admin@vibecheck.test`
  - Password: `AdminDevPassword123!`

---

## Running Automated Tests

Run the complete test suite (API endpoints, worker tasks, OpenCV & FFmpeg analysis):

```powershell
python -m pytest backend/tests worker/tests
```

Run the end-to-end video verification script (generates 4 test clips with FFmpeg, uploads, and verifies scores):

```powershell
python scripts/verify_analysis_flow.py
```

---

## Project Checklist

- [x] **6 database tables:** `Users`, `TargetPersonas`, `Videos`, `ViralityPredictions`, `AgentCritiques`, `AuditLogs` (`db/schema.sql`, `backend/models.py`)
- [x] **3 indexes:** `idx_videos_user_upload`, `idx_pred_class_score`, `idx_users_email` (`db/schema.sql`)
- [x] **1 view:** `v_creator_performance_summary` (`db/views.sql`)
- [x] **1 trigger:** `trg_audit_video_upload` (`db/triggers.sql`)
- [x] **1 stored procedure:** `sp_record_virality_and_critiques` (`db/procedures.sql`)
- [x] **Database migration:** `001_make_audience_fit_nullable.sql` (`db/migrations/`)
- [x] **4 REST endpoints:**
  - `POST /api/v1/auth/login` (Argon2id + RS256 JWT)
  - `POST /api/v1/videos/upload` (MP4 validation, 50MB limit)
  - `GET /api/v1/analysis/{id}` (Owner/Admin access control, real analysis data)
  - `GET /api/v1/metrics/view` (Admin-only creator performance view)
- [x] **Real video analysis:** OpenCV HSV color histogram scene cut detection, frame difference motion dynamics, and FFmpeg audio loudness (`worker/analysis.py`).
- [x] **18 automated tests passing:** 8 API tests in `backend/tests/` + 10 analysis and worker tests in `worker/tests/`.
- [x] **5 documentation files:**
  - `docs/scoring.md` (Virality scoring formula & audience fit rules)
  - `docs/database.md` (Schema design & stored procedures)
  - `docs/system-design.md` (Architecture, async worker queue, scaling)
  - `docs/security-stride.md` (STRIDE threat model & mitigations)
  - `docs/dp900.md` (DP-900 Azure cloud architecture mapping)
- [x] **Zero secrets in repo:** `.env.example` has placeholders only, private keys excluded in `.gitignore`.
- [x] **Every file has a header comment:** All code, SQL, config, and markdown files start with a plain-English explanation.
