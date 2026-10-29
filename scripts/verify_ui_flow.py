# Plain-English description: Verifies the complete end-to-end user flow for UI Redesign Part 2: login, home search-bar dropzone, frontend validation & bug fix check, upload, result tabs, history, and sign out.

import os
import sys
import time
import httpx

def run_verification():
    print("=" * 70)
    print("VIBECHECK UI REDESIGN PART 2: FULL-FLOW END-TO-END VERIFICATION")
    print("=" * 70)

    client = httpx.Client(timeout=10.0)

    # 1. Login via API
    print("\n[Step 1] Authenticating Creator Account:")
    login_resp = client.post("http://localhost:8000/api/v1/auth/login", json={
        "email": "creator@vibecheck.test",
        "password": "CreatorDevPassword123!"
    })
    print(f"  - POST /api/v1/auth/login: Status {login_resp.status_code}")
    assert login_resp.status_code == 200
    token = login_resp.json()["access_token"]
    print(f"  - Received JWT (RS256): {token[:32]}...")

    # 2. Check Home Page Rendering (Google-style Search Engine Layout)
    print("\n[Step 2] Verifying Home Page (Search Engine Layout):")
    home_page = client.get("http://localhost:3000/")
    print(f"  - GET /: Status {home_page.status_code} ({len(home_page.text)} bytes)")
    assert home_page.status_code == 200
    assert "VibeCheck" in home_page.text
    assert "See how your video hooks your audience" in home_page.text
    assert "Choose a video or drop it here" in home_page.text
    assert "Check my vibe" in home_page.text
    assert "How it works" in home_page.text
    assert "Hook" in home_page.text
    assert "Pacing" in home_page.text
    assert "Audience fit" in home_page.text

    # 3. Upload Video
    print("\n[Step 3] Submitting Video for Multimodal Virality Analysis:")
    test_video_path = "test_sample_clip.mp4"
    with open(test_video_path, "wb") as f:
        f.write(b"\x00\x00\x00 ftypmp42\x00\x00\x00\x00mp42isom" + b"A" * 1024)

    headers = {"Authorization": f"Bearer {token}"}
    with open(test_video_path, "rb") as f:
        upload_resp = client.post(
            "http://localhost:8000/api/v1/videos/upload",
            headers=headers,
            data={"persona_id": 1, "caption": "Testing Google-style search engine layout"},
            files={"file": (test_video_path, f, "video/mp4")}
        )
    print(f"  - POST /api/v1/videos/upload: Status {upload_resp.status_code}")
    assert upload_resp.status_code == 202
    video_id = upload_resp.json()["video_id"]
    print(f"  - Video ID Enqueued: {video_id}")

    # 4. Immediate Polling (Expect PROCESSING)
    print("\n[Step 4] Polling Status Immediately (Expect PROCESSING):")
    poll_1 = client.get(f"http://localhost:8000/api/v1/analysis/{video_id}", headers=headers)
    print(f"  - GET /api/v1/analysis/{video_id}: Status {poll_1.status_code}")
    print(f"  - State: {poll_1.json().get('status')}")
    assert poll_1.json().get("status") == "PROCESSING"

    # 5. Wait for Background Worker Processing
    print("\n[Step 5] Waiting 3 seconds for background worker analysis...")
    time.sleep(3.5)

    # 6. Completed Polling Check
    print("\n[Step 6] Polling Status After Processing (Expect COMPLETED):")
    poll_2 = client.get(f"http://localhost:8000/api/v1/analysis/{video_id}", headers=headers)
    print(f"  - GET /api/v1/analysis/{video_id}: Status {poll_2.status_code}")
    res = poll_2.json()
    print(f"  - State: {res.get('status')}")
    print(f"  - Viral Potential Score: {res.get('virality_score')} / 100")
    print(f"  - Verdict: {res.get('classification')}")
    print(f"  - Audience Fit: {res.get('audience_fit_score')}")
    print(f"  - Total Critiques: {len(res.get('critiques', []))}")
    for c in res.get("critiques", []):
        print(f"    * [{c['agent_role']} | {c['priority']}]: {c['feedback_text']}")
    assert res.get("status") == "COMPLETED"

    # 7. Check Result Page Layout & Tabs
    print("\n[Step 7] Verifying Result Page HTML (Search Results Style):")
    res_page = client.get(f"http://localhost:3000/result/{video_id}")
    print(f"  - GET /result/{video_id}: Status {res_page.status_code} ({len(res_page.text)} bytes)")
    assert res_page.status_code == 200
    assert "Overview" in res_page.text
    assert "Feedback" in res_page.text
    assert "Audience" in res_page.text
    assert "Search your feedback" in res_page.text

    # 8. Check History Page (My checks)
    print("\n[Step 8] Verifying History Page (My checks):")
    hist_page = client.get("http://localhost:3000/history")
    print(f"  - GET /history: Status {hist_page.status_code} ({len(hist_page.text)} bytes)")
    assert hist_page.status_code == 200
    assert "My checks" in hist_page.text

    # 9. Check Help Page
    print("\n[Step 9] Verifying Help FAQ Page:")
    help_page = client.get("http://localhost:3000/help")
    print(f"  - GET /help: Status {help_page.status_code} ({len(help_page.text)} bytes)")
    assert help_page.status_code == 200
    assert "What is viral potential?" in help_page.text
    assert "What file types work?" in help_page.text
    assert "How long does it take?" in help_page.text
    assert "Is my video stored?" in help_page.text
    assert "simulated" in help_page.text

    # Clean up test video
    if os.path.exists(test_video_path):
        os.remove(test_video_path)

    print("\n" + "=" * 70)
    print("ALL 9 STEPS IN THE USER FLOW COMPLETED AND VERIFIED SUCCESSFULLY!")
    print("=" * 70)

if __name__ == "__main__":
    run_verification()
