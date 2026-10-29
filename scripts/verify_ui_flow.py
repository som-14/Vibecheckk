# Plain-English description: Verifies the complete end-to-end user flow with the redesigned frontend and running backend/worker services.

import os
import sys
import time
import httpx

def run_verification():
    print("=" * 65)
    print("UI REDESIGN: FULL-FLOW END-TO-END VERIFICATION")
    print("=" * 65)

    client = httpx.Client(timeout=10.0)

    # 1. Verify Frontend Pages Render Properly
    print("\n[Step 1] Verifying Frontend Pages Render (HTTP 200):")
    login_page = client.get("http://localhost:3000/login")
    print(f"  - GET /login: Status {login_page.status_code} ({len(login_page.text)} bytes)")
    assert login_page.status_code == 200
    assert "VibeCheck" in login_page.text
    assert "Check your video" in login_page.text
    assert "login-email" in login_page.text
    assert "Check in" in login_page.text

    upload_page = client.get("http://localhost:3000/upload")
    print(f"  - GET /upload: Status {upload_page.status_code} ({len(upload_page.text)} bytes)")
    assert upload_page.status_code == 200
    assert "Drop your video here or click to choose" in upload_page.text
    assert "Check my vibe" in upload_page.text
    assert "Add more options" in upload_page.text

    # 2. Login via API
    print("\n[Step 2] Authenticating Creator:")
    login_resp = client.post("http://localhost:8000/api/v1/auth/login", json={
        "email": "creator@vibecheck.test",
        "password": "CreatorDevPassword123!"
    })
    print(f"  - POST /api/v1/auth/login: Status {login_resp.status_code}")
    assert login_resp.status_code == 200
    token = login_resp.json()["access_token"]
    print(f"  - Received JWT (RS256): {token[:30]}...")

    # 3. Upload Video
    print("\n[Step 3] Uploading MP4 Video:")
    headers = {"Authorization": f"Bearer {token}"}
    test_file_path = "test_clip.mp4"
    if not os.path.exists(test_file_path):
        with open(test_file_path, "wb") as f:
            f.write(b"\x00\x00\x00 ftypmp42\x00\x00\x00\x00mp42isom")

    with open(test_file_path, "rb") as f:
        upload_resp = client.post(
            "http://localhost:8000/api/v1/videos/upload",
            headers=headers,
            data={"persona_id": 1, "caption": "Testing redesigned UI"},
            files={"file": ("test_clip.mp4", f, "video/mp4")}
        )
    print(f"  - POST /api/v1/videos/upload: Status {upload_resp.status_code}")
    assert upload_resp.status_code == 202
    video_id = upload_resp.json()["video_id"]
    print(f"  - Video ID Enqueued: {video_id}")

    # 4. Immediate Polling Check (Expect PROCESSING)
    print("\n[Step 4] Checking Status Immediately (Expect PROCESSING):")
    poll_1 = client.get(f"http://localhost:8000/api/v1/analysis/{video_id}", headers=headers)
    print(f"  - GET /api/v1/analysis/{video_id}: Status {poll_1.status_code}")
    print(f"  - Analysis State: {poll_1.json().get('status')}")
    assert poll_1.json().get("status") == "PROCESSING"

    # 5. Wait for Background Worker Processor
    print("\n[Step 5] Waiting 3 seconds for background worker analysis...")
    time.sleep(3.5)

    # 6. Completed Polling Check (Expect COMPLETED with score and critiques)
    print("\n[Step 6] Checking Status After Processing:")
    poll_2 = client.get(f"http://localhost:8000/api/v1/analysis/{video_id}", headers=headers)
    print(f"  - GET /api/v1/analysis/{video_id}: Status {poll_2.status_code}")
    res = poll_2.json()
    print(f"  - Status: {res.get('status')}")
    print(f"  - Viral Potential Score: {res.get('virality_score')} / 100")
    print(f"  - Verdict: {res.get('classification')}")
    print(f"  - Audience Fit: {res.get('audience_fit_score')}")
    print(f"  - Total Critiques: {len(res.get('critiques', []))}")
    for c in res.get("critiques", []):
        print(f"    * [{c['agent_role']} | {c['priority']}]: {c['feedback_text']}")
    assert res.get("status") == "COMPLETED"

    # 7. Verify Result Page HTML Renders
    print("\n[Step 7] Verifying Result Page Renders for Completed Analysis:")
    result_page = client.get(f"http://localhost:3000/result/{video_id}")
    print(f"  - GET /result/{video_id}: Status {result_page.status_code} ({len(result_page.text)} bytes)")
    assert result_page.status_code == 200

    print("\n" + "=" * 65)
    print("ALL STEPS IN THE USER FLOW COMPLETED SUCCESSFULLY!")
    print("=" * 65)

if __name__ == "__main__":
    run_verification()
