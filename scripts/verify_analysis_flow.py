# Plain-English description: Verification script that generates 4 distinct test clips using ffmpeg, tests them through the real analysis and API flow, and outputs the final comparison table.

import os
import sys
import subprocess
from pathlib import Path
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from starlette.testclient import TestClient

# Add project root to path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.main import app
from backend.database import Base, get_db
import backend.database as db_module
from backend.models import User, TargetPersona
from backend.auth import pwd_hasher
from worker.analysis import get_ffmpeg_path, analyze_video, calculate_virality_score, classify_score
import worker.tasks as worker_tasks

def make_test_clips(output_dir: Path):
    output_dir.mkdir(parents=True, exist_ok=True)
    ffmpeg_bin = get_ffmpeg_path()

    clips = {
        "clip_a_fast_vertical.mp4": output_dir / "clip_a_fast_vertical.mp4",
        "clip_b_slow_horizontal.mp4": output_dir / "clip_b_slow_horizontal.mp4",
        "clip_c_balanced_vertical.mp4": output_dir / "clip_c_balanced_vertical.mp4",
        "clip_d_too_short.mp4": output_dir / "clip_d_too_short.mp4",
    }

    # Clip A: 5s fast vertical (1080x1920) with multiple cuts in first 3s and audio
    if not clips["clip_a_fast_vertical.mp4"].exists():
        subprocess.run([
            ffmpeg_bin, "-y",
            "-f", "lavfi", "-i", "testsrc=size=1080x1920:rate=30",
            "-f", "lavfi", "-i", "sine=frequency=440:sample_rate=44100",
            "-vf", "drawbox=x=0:y=0:w=1080:h=1920:color=red@1:t=fill:enable='between(t,0,0.8)',drawbox=x=0:y=0:w=1080:h=1920:color=blue@1:t=fill:enable='between(t,0.8,1.6)',drawbox=x=0:y=0:w=1080:h=1920:color=green@1:t=fill:enable='between(t,1.6,2.4)'",
            "-c:v", "libx264", "-pix_fmt", "yuv420p",
            "-c:a", "aac",
            "-t", "5",
            str(clips["clip_a_fast_vertical.mp4"])
        ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)

    # Clip B: 60s slow horizontal (1920x1080) with 0 cuts, no motion, and no audio
    if not clips["clip_b_slow_horizontal.mp4"].exists():
        subprocess.run([
            ffmpeg_bin, "-y",
            "-f", "lavfi", "-i", "color=c=navy:size=1920x1080:rate=24",
            "-c:v", "libx264", "-pix_fmt", "yuv420p",
            "-t", "60",
            str(clips["clip_b_slow_horizontal.mp4"])
        ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)

    # Clip C: 15s balanced vertical (1080x1920) with 1 cut at 2s and audio
    if not clips["clip_c_balanced_vertical.mp4"].exists():
        subprocess.run([
            ffmpeg_bin, "-y",
            "-f", "lavfi", "-i", "testsrc=size=1080x1920:rate=30",
            "-f", "lavfi", "-i", "sine=frequency=220:sample_rate=44100",
            "-vf", "drawbox=x=0:y=0:w=1080:h=1920:color=yellow@1:t=fill:enable='between(t,0,2.0)'",
            "-c:v", "libx264", "-pix_fmt", "yuv420p",
            "-c:a", "aac",
            "-t", "15",
            str(clips["clip_c_balanced_vertical.mp4"])
        ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)

    # Clip D: 1.5s video (invalid duration: outside 3-180 seconds)
    if not clips["clip_d_too_short.mp4"].exists():
        subprocess.run([
            ffmpeg_bin, "-y",
            "-f", "lavfi", "-i", "color=c=purple:size=1080x1920:rate=30",
            "-c:v", "libx264", "-pix_fmt", "yuv420p",
            "-t", "1.5",
            str(clips["clip_d_too_short.mp4"])
        ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)

    return clips

def run_verification():
    scratch_dir = Path(__file__).resolve().parent.parent / "scratch"
    clips = make_test_clips(scratch_dir)

    # Setup isolated test database session
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_db():
        d = TestingSessionLocal()
        try:
            yield d
        finally:
            d.close()

    app.dependency_overrides[get_db] = override_db
    db_module.SessionLocal = TestingSessionLocal
    db_module.engine = engine
    worker_tasks.db_mod.SessionLocal = TestingSessionLocal
    worker_tasks.db_mod.engine = engine

    # Seed test creator user and personas
    seed_db = TestingSessionLocal()
    creator_pass = "CreatorDevPassword123!"
    creator = User(
        user_id="11111111-1111-1111-1111-111111111111",
        email="creator@vibecheck.test",
        password_hash=pwd_hasher.hash(creator_pass),
        role="CREATOR"
    )
    p1 = TargetPersona(persona_id=1, name="Gen Z Trendsetters", min_age=14, max_age=24)
    p2 = TargetPersona(persona_id=2, name="Millennial Techies", min_age=25, max_age=40)
    p3 = TargetPersona(persona_id=3, name="General Casual Viewers", min_age=18, max_age=65)
    seed_db.add_all([creator, p1, p2, p3])
    seed_db.commit()
    seed_db.close()

    # Prevent blocking on Celery broker
    import backend.main
    backend.main.celery_app.send_task = lambda *args, **kwargs: None

    client = TestClient(app)

    # Login to obtain valid JWT token
    login_res = client.post("/api/v1/auth/login", json={"email": "creator@vibecheck.test", "password": creator_pass})
    assert login_res.status_code == 200, f"Login failed: {login_res.text}"
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    test_matrix = [
        {"name": "clip_a_fast_vertical.mp4", "path": clips["clip_a_fast_vertical.mp4"], "persona_id": "1"},
        {"name": "clip_b_slow_horizontal.mp4", "path": clips["clip_b_slow_horizontal.mp4"], "persona_id": ""},
        {"name": "clip_c_balanced_vertical.mp4", "path": clips["clip_c_balanced_vertical.mp4"], "persona_id": "2"},
        {"name": "clip_d_too_short.mp4", "path": clips["clip_d_too_short.mp4"], "persona_id": "3"},
    ]

    results = []

    print("\n" + "=" * 80)
    print("STARTING TEST CLIP VERIFICATION FLOW")
    print("=" * 80)

    for item in test_matrix:
        file_path = item["path"]
        print(f"Uploading and analyzing {item['name']} (Persona: '{item['persona_id']}') ...")

        # 1. Upload via API
        with open(file_path, "rb") as f:
            files = {"file": (item["name"], f, "video/mp4")}
            data = {}
            if item["persona_id"]:
                data["persona_id"] = item["persona_id"]
            res = client.post("/api/v1/videos/upload", headers=headers, files=files, data=data)
            assert res.status_code == 202, f"Upload failed: {res.text}"
            video_id = res.json()["video_id"]

        # 2. Process via Worker
        worker_res = worker_tasks.process_video(video_id)

        # 3. Fetch Analysis via API
        analysis_res = client.get(f"/api/v1/analysis/{video_id}", headers=headers)
        assert analysis_res.status_code == 200, f"Analysis fetch failed: {analysis_res.text}"
        analysis = analysis_res.json()

        # 4. Measure directly for comparison table logging
        try:
            m = analyze_video(str(file_path))
            dur_str = f"{m['duration_seconds']}s"
            fmt_str = "9:16" if m["is_vertical"] else "16:9"
            cuts_str = str(m["cut_count"])
            motion_str = f"{m['motion_level']:.1f}"
            audio_str = f"{m['mean_volume_db']:.1f} dB" if m["has_audio"] and m["mean_volume_db"] is not None else ("yes" if m["has_audio"] else "none")
            score_str = str(analysis.get("virality_score", "—"))
            class_str = str(analysis.get("classification", "—"))
            aud_fit_str = str(analysis.get("audience_fit_score", "null"))
        except ValueError as err:
            dur_str = "1.5s (rejected)"
            fmt_str = "9:16"
            cuts_str = "—"
            motion_str = "—"
            audio_str = "none"
            score_str = "FAILED"
            class_str = "FAILED"
            aud_fit_str = "null"

        results.append({
            "filename": item["name"],
            "duration": dur_str,
            "format": fmt_str,
            "cuts": cuts_str,
            "motion": motion_str,
            "audio": audio_str,
            "score": score_str,
            "classification": class_str,
            "audience_fit": aud_fit_str,
            "status": analysis.get("status"),
            "error_message": analysis.get("error_message")
        })

    # Print Comparison Table
    print("\n" + "=" * 96)
    print("ANALYSIS RESULTS COMPARISON TABLE")
    print("=" * 96)
    header = f"{'filename':<28} | {'duration':<10} | {'format':<8} | {'hook cuts':<9} | {'motion':<8} | {'audio':<10} | {'virality score':<14} | {'classification'}"
    print(header)
    print("-" * len(header))
    for r in results:
        print(f"{r['filename']:<28} | {r['duration']:<10} | {r['format']:<8} | {r['cuts']:<9} | {r['motion']:<8} | {r['audio']:<10} | {r['score']:<14} | {r['classification']}")
    print("=" * 96)

    # Verification Checks
    print("\nVERIFICATION CHECKS:")

    # 1. Check distinct scores
    score_a = float(results[0]["score"])
    score_b = float(results[1]["score"])
    score_c = float(results[2]["score"])
    print(f"1. Score separation: Clip A ({score_a}) vs Clip C ({score_c}) vs Clip B ({score_b})")
    assert score_a > score_c > score_b, f"Scores are not properly differentiated: {score_a}, {score_c}, {score_b}"
    print("   [PASS] 3 valid scores are visibly distinct and match physical measurements!")

    # 2. Audience fit null check
    print(f"2. Audience fit for unselected persona (Clip B): {results[1]['audience_fit']}")
    assert results[1]["audience_fit"] in ("None", "null"), f"Audience fit should be null, got {results[1]['audience_fit']}"
    print("   [PASS] Audience fit is NULL when no persona is chosen!")

    # 3. Failed duration clip error check
    print(f"3. Failed duration clip (Clip D) status: {results[3]['status']}, message: '{results[3]['error_message']}'")
    assert results[3]["status"] == "FAILED"
    assert "outside the required 3 to 180 seconds limit" in results[3]["error_message"]
    print("   [PASS] Clip D failed duration check and reported friendly error message!")

if __name__ == "__main__":
    run_verification()
