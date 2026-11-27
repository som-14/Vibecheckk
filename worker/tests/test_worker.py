# Plain-English description: Unit tests for Celery worker task configuration, score classification, and critique generation.

import pytest
from worker.tasks import classify_virality_score, process_video
from worker.analysis import calculate_virality_score, generate_critiques

# 1. Test virality score classification
def test_score_classification_boundaries():
    # VIRAL: score >= 70
    assert classify_virality_score(100.0) == "VIRAL"
    assert classify_virality_score(70.0) == "VIRAL"
    assert classify_virality_score(70.1) == "VIRAL"

    # AVERAGE: 40 to 69.9
    assert classify_virality_score(69.9) == "AVERAGE"
    assert classify_virality_score(55.0) == "AVERAGE"
    assert classify_virality_score(40.0) == "AVERAGE"

    # LOW: score < 40
    assert classify_virality_score(39.9) == "LOW"
    assert classify_virality_score(15.0) == "LOW"
    assert classify_virality_score(0.0) == "LOW"

# 2. Test critique generation structure and content citing real numbers
def test_critique_generation():
    dummy_measurements = {
        "duration_seconds": 15.0,
        "width": 1080,
        "height": 1920,
        "fps": 30.0,
        "is_vertical": True,
        "aspect_ratio_str": "9:16 (vertical)",
        "cut_count": 3,
        "motion_level": 18.5,
        "first_frame_brightness": 120.0,
        "has_audio": True,
        "mean_volume_db": -18.2
    }
    score, breakdown = calculate_virality_score(dummy_measurements)
    critiques = generate_critiques(dummy_measurements, breakdown)

    # Must generate 2 to 4 critiques
    assert 2 <= len(critiques) <= 4

    roles = [c["agent_role"] for c in critiques]
    assert "Hook Doctor" in roles
    assert "Format Coach" in roles

    valid_priorities = {"CRITICAL", "MEDIUM", "INFO"}
    for critique in critiques:
        assert "agent_role" in critique and len(critique["agent_role"]) > 0
        assert "feedback_text" in critique and len(critique["feedback_text"]) > 0
        assert "priority" in critique and critique["priority"] in valid_priorities
        assert "timestamp_marker" in critique

    # Verify critique text cites real numbers
    hook_critique = next(c for c in critiques if c["agent_role"] == "Hook Doctor")
    assert "3" in hook_critique["feedback_text"]

    format_critique = next(c for c in critiques if c["agent_role"] == "Format Coach")
    assert "1080x1920" in format_critique["feedback_text"]

# 3. Test Celery task configuration (retries and name)
def test_task_configuration():
    assert process_video.name == "process_video"
    assert process_video.max_retries == 3
    assert process_video.default_retry_delay == 5
