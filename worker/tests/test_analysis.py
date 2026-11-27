# Plain-English description: Unit tests for real video measurement functions, scoring formula, and audience fit heuristics.

import pytest
from worker.analysis import (
    SCORING_WEIGHTS,
    calculate_virality_score,
    classify_score,
    calculate_audience_fit,
    generate_critiques
)

def test_scoring_weights_sum_to_100():
    total_weight = sum(SCORING_WEIGHTS.values())
    assert total_weight == 100

def test_high_potential_video_scoring():
    measurements = {
        "duration_seconds": 15.0,
        "width": 1080,
        "height": 1920,
        "fps": 30.0,
        "is_vertical": True,
        "aspect_ratio_str": "9:16 (vertical)",
        "cut_count": 3,
        "motion_level": 22.0,
        "first_frame_brightness": 120.0,
        "has_audio": True,
        "mean_volume_db": -18.0
    }
    score, breakdown = calculate_virality_score(measurements)
    # Full points for hook cuts (25), vertical (20), sweet spot duration (15), motion (15), audio (15), brightness (10) = 100
    assert score == 100.0
    assert classify_score(score) == "VIRAL"

def test_low_potential_video_scoring():
    measurements = {
        "duration_seconds": 120.0,
        "width": 1920,
        "height": 1080,
        "fps": 24.0,
        "is_vertical": False,
        "aspect_ratio_str": "16:9 (horizontal)",
        "cut_count": 0,
        "motion_level": 1.2,
        "first_frame_brightness": 10.0,
        "has_audio": False,
        "mean_volume_db": None
    }
    score, breakdown = calculate_virality_score(measurements)
    # Cuts: 5, Format: 2, Duration: 4, Motion: 2, Audio: 0, Brightness: 1 = 14
    assert score < 40.0
    assert classify_score(score) == "LOW"

def test_audience_fit_null_persona():
    measurements = {
        "duration_seconds": 15.0,
        "width": 1080,
        "height": 1920,
        "is_vertical": True,
        "cut_count": 3,
        "motion_level": 20.0,
        "has_audio": True,
        "mean_volume_db": -18.0
    }
    # No persona chosen -> must return None
    assert calculate_audience_fit(measurements, None) is None
    assert calculate_audience_fit(measurements, 0) is None

def test_audience_fit_gen_z():
    measurements = {
        "duration_seconds": 12.0,
        "width": 1080,
        "height": 1920,
        "is_vertical": True,
        "cut_count": 3,
        "motion_level": 18.0,
        "has_audio": True,
        "mean_volume_db": -18.0
    }
    # Gen Z: vertical (+0.30) + cuts>=2 (+0.30) + motion>=14 (+0.25) + duration<=30 (+0.15) = 1.00
    fit = calculate_audience_fit(measurements, 1)
    assert fit == 1.0

def test_audience_fit_millennial():
    measurements = {
        "duration_seconds": 45.0,
        "width": 1920,
        "height": 1080,
        "is_vertical": False,
        "cut_count": 1,
        "motion_level": 8.0,
        "has_audio": True,
        "mean_volume_db": -20.0
    }
    fit = calculate_audience_fit(measurements, 2)
    assert fit is not None
    assert fit >= 0.70

def test_data_driven_critique_numbers():
    measurements = {
        "duration_seconds": 8.0,
        "width": 1920,
        "height": 1080,
        "fps": 30.0,
        "is_vertical": False,
        "aspect_ratio_str": "16:9 (horizontal)",
        "cut_count": 0,
        "motion_level": 4.5,
        "first_frame_brightness": 35.0,
        "has_audio": False,
        "mean_volume_db": None
    }
    score, breakdown = calculate_virality_score(measurements)
    critiques = generate_critiques(measurements, breakdown)

    # Every critique quotes measured numbers
    for c in critiques:
        text = c["feedback_text"]
        if c["agent_role"] == "Hook Doctor":
            assert "0 scene cut" in text
            assert c["priority"] == "CRITICAL"
        elif c["agent_role"] == "Format Coach":
            assert "1920x1080" in text
            assert c["priority"] == "CRITICAL"
        elif c["agent_role"] == "Audio Engineer":
            assert "Missing audio track" in text or "no sound" in text
            assert c["priority"] == "CRITICAL"
        elif c["agent_role"] == "Motion Scout":
            assert "4.5" in text
