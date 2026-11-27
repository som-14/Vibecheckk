# Plain-English description: Development runner that launches both the FastAPI REST backend and Next.js frontend, and runs an in-process analysis processor so the entire system works live in the browser without Docker.

import os
import sys
import time
import threading
import subprocess

# Configure local development environment
os.environ["DATABASE_URL"] = "sqlite:///./vibecheck_dev.db"
os.environ["REDIS_URL"] = "memory://"
os.environ["PYTHONPATH"] = "."
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from scripts.init_local_db import init_db
from backend.database import SessionLocal
from backend.models import Video, ViralityPrediction
from worker.tasks import process_video

def background_video_processor():
    """Monitors the local database for newly uploaded videos and processes them."""
    print("[Worker] Local background worker started, monitoring for new uploads...")
    while True:
        try:
            db = SessionLocal()
            try:
                # Find videos that have no prediction yet
                videos = db.query(Video).all()
                for v in videos:
                    pred = db.query(ViralityPrediction).filter_by(video_id=v.video_id).first()
                    if not pred and not (v.caption and v.caption.startswith("FAILED:")):
                        print(f"[Worker] Detected pending video {v.video_id}, analyzing...")
                        time.sleep(2)  # Simulate 2-second processing delay
                        res = process_video(str(v.video_id))
                        if res and res.get("status") == "FAILED":
                            print(f"[Worker] Video {v.video_id} failed: {res.get('error')}")
                        else:
                            print(f"[Worker] Completed analysis for {v.video_id}: Score = {res.get('virality_score')}")
            finally:
                db.close()
        except Exception as e:
            print(f"[Worker] Error in processor loop: {e}")
        time.sleep(1)

def free_ports(ports=(8000, 3000)):
    """Kills any orphaned processes holding development ports on Windows so startup never fails."""
    if sys.platform == "win32":
        for port in ports:
            try:
                out = subprocess.check_output(f"netstat -ano | findstr :{port}", shell=True, stderr=subprocess.DEVNULL).decode()
                for line in out.splitlines():
                    if "LISTENING" in line:
                        parts = line.strip().split()
                        pid = parts[-1]
                        if pid.isdigit() and int(pid) != os.getpid():
                            subprocess.run(f"taskkill /F /PID {pid}", shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            except Exception:
                pass

def main():
    print("=" * 65)
    print("VIBECHECK: STARTING LOCAL FULL-STACK ENVIRONMENT")
    print("=" * 65)

    # Free ports 8000 and 3000 if previously occupied
    free_ports([8000, 3000])
    time.sleep(1)

    # 1. Initialize local SQLite database
    init_db("sqlite:///./vibecheck_dev.db")

    # 2. Start background worker watcher thread
    worker_thread = threading.Thread(target=background_video_processor, daemon=True)
    worker_thread.start()

    # 3. Start Next.js frontend server on port 3000
    print("[Frontend] Starting Next.js on http://localhost:3000 ...")
    npm_cmd = "npm.cmd" if sys.platform == "win32" else "npm"
    frontend_proc = subprocess.Popen(
        [npm_cmd, "start"],
        cwd="frontend",
        env=os.environ.copy()
    )

    # 4. Start FastAPI backend on port 8000
    print("[Backend] Starting FastAPI on http://localhost:8000 ...")
    import uvicorn
    from backend.main import app
    try:
        uvicorn.run(app, host="0.0.0.0", port=8000, log_level="info")
    finally:
        print("Shutting down frontend server...")
        frontend_proc.terminate()

if __name__ == "__main__":
    main()
