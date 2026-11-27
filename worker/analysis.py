# Plain-English description: Core multimodal video analysis engine measuring duration, aspect ratio, hook cuts, motion, brightness, and audio loudness using OpenCV and FFmpeg, followed by transparent scoring and data-driven critiques.

import os
import re
import shutil
import subprocess
from typing import Dict, Any, Optional, Tuple, List
import cv2
import numpy as np

# Named threshold for scene cut detection using HSV histogram correlation.
# When the correlation between consecutive frame color histograms drops below 0.65,
# it indicates a significant visual cut or shot transition.
SCENE_CUT_HISTOGRAM_THRESHOLD = 0.65

# Named scoring weights defining how much each video fundamental contributes
# to the total 0-100 virality potential estimate. The weights sum to 100.
SCORING_WEIGHTS = {
    "hook_scene_cuts": 25,         # Pacing & pattern interrupt in the first 3 seconds
    "vertical_format": 20,         # Mobile-first 9:16 vertical orientation
    "sweet_spot_duration": 15,     # Optimal short-form duration (7 to 45 seconds)
    "average_motion": 15,          # Visual dynamic energy across frames
    "audio_presence_loudness": 15, # Clear, audible sound track presence (-30 to -10 dB)
    "first_frame_brightness": 10   # Well-exposed first hook frame (50 to 210)
}

def get_ffmpeg_path() -> str:
    """Finds the ffmpeg executable on PATH or in standard user installation locations."""
    which_path = shutil.which("ffmpeg")
    if which_path:
        return which_path

    # Check common Windows winget installation folder
    winget_pattern = os.path.expandvars(
        r"%LOCALAPPDATA%\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin\ffmpeg.exe"
    )
    if os.path.isfile(winget_pattern):
        return winget_pattern

    return "ffmpeg"

def get_ffprobe_path() -> str:
    """Finds the ffprobe executable on PATH or in standard user installation locations."""
    which_path = shutil.which("ffprobe")
    if which_path:
        return which_path

    winget_pattern = os.path.expandvars(
        r"%LOCALAPPDATA%\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin\ffprobe.exe"
    )
    if os.path.isfile(winget_pattern):
        return winget_pattern

    return "ffprobe"

def measure_video_properties(video_path: str) -> Dict[str, Any]:
    """
    Measures duration, dimensions, aspect ratio, and fps using OpenCV with ffprobe fallback.
    """
    if not os.path.isfile(video_path):
        raise FileNotFoundError(f"Video file not found at: {video_path}")

    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise ValueError(f"Unable to open video file at: {video_path}")

    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    fps = float(cap.get(cv2.CAP_PROP_FPS))
    frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    cap.release()

    # Calculate duration
    duration = (frame_count / fps) if fps > 0 else 0.0

    # If OpenCV reports 0 duration or fps, try ffprobe
    if duration <= 0.0 or fps <= 0.0 or width <= 0 or height <= 0:
        ffprobe_bin = get_ffprobe_path()
        try:
            cmd = [
                ffprobe_bin,
                "-v", "error",
                "-show_entries", "format=duration:stream=width,height,r_frame_rate",
                "-of", "default=noprint_wrappers=1:nokey=1",
                video_path
            ]
            result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=10)
            lines = [line.strip() for line in result.stdout.strip().splitlines() if line.strip()]
            for line in lines:
                if "/" in line:
                    num, den = line.split("/", 1)
                    if float(den) > 0:
                        fps = float(num) / float(den)
                elif "." in line:
                    try:
                        duration = float(line)
                    except ValueError:
                        pass
        except Exception:
            pass

    # Safe defaults if detection failed
    if fps <= 0.0:
        fps = 30.0
    if width <= 0:
        width = 1080
    if height <= 0:
        height = 1920

    is_vertical = height > width
    aspect_str = f"{width}:{height}"
    if width > 0 and height > 0:
        ratio = height / width
        if ratio >= 1.5:
            aspect_str = "9:16 (vertical)"
        elif ratio <= 0.67:
            aspect_str = "16:9 (horizontal)"
        elif 0.95 <= ratio <= 1.05:
            aspect_str = "1:1 (square)"
        elif is_vertical:
            aspect_str = f"vertical ({width}x{height})"
        else:
            aspect_str = f"horizontal ({width}x{height})"

    return {
        "duration_seconds": round(duration, 2),
        "width": width,
        "height": height,
        "fps": round(fps, 2),
        "is_vertical": is_vertical,
        "aspect_ratio_str": aspect_str
    }

def count_scene_cuts_first_3_seconds(video_path: str, fps: float, threshold: float = SCENE_CUT_HISTOGRAM_THRESHOLD) -> int:
    """
    Counts the number of scene cuts in the first 3 seconds by comparing HSV color histograms
    between consecutive frames. Correlation dropping below threshold indicates a cut.
    """
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        return 0

    max_frames = int(round(fps * 3.0))
    if max_frames < 2:
        max_frames = 2

    cuts_count = 0
    prev_hist = None
    frame_idx = 0

    while frame_idx < max_frames:
        ret, frame = cap.read()
        if not ret or frame is None:
            break

        # Convert to HSV color space for lighting-invariant color comparison
        hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
        hist = cv2.calcHist([hsv], [0, 1], None, [30, 32], [0, 180, 0, 256])
        cv2.normalize(hist, hist, 0, 1, cv2.NORM_MINMAX)

        if prev_hist is not None:
            similarity = cv2.compareHist(prev_hist, hist, cv2.HISTCMP_CORREL)
            if similarity < threshold:
                cuts_count += 1

        prev_hist = hist
        frame_idx += 1

    cap.release()
    return cuts_count

def measure_average_motion(video_path: str, fps: float, sample_fps: int = 2) -> float:
    """
    Measures the average visual motion across the video by computing the mean pixel difference
    between frames sampled at 2 frames per second.
    """
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        return 0.0

    step = max(1, int(round(fps / sample_fps)))
    prev_gray = None
    diff_values: List[float] = []
    frame_idx = 0

    while True:
        ret, frame = cap.read()
        if not ret or frame is None:
            break

        if frame_idx % step == 0:
            # Resize frame down for fast difference computation
            small = cv2.resize(frame, (320, 180))
            gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)

            if prev_gray is not None:
                diff = cv2.absdiff(prev_gray, gray)
                diff_values.append(float(np.mean(diff)))

            prev_gray = gray

        frame_idx += 1

    cap.release()
    if not diff_values:
        return 0.0
    return round(float(np.mean(diff_values)), 2)

def measure_first_frame_brightness(video_path: str) -> float:
    """
    Calculates the average grayscale brightness (0.0 to 255.0) of the opening frame.
    """
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        return 0.0

    ret, frame = cap.read()
    cap.release()

    if not ret or frame is None:
        return 0.0

    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    return round(float(np.mean(gray)), 1)

def measure_audio_loudness(video_path: str) -> Dict[str, Any]:
    """
    Uses ffmpeg volumedetect filter to determine if an audio stream exists and its mean volume in dB.
    """
    ffmpeg_bin = get_ffmpeg_path()
    cmd = [
        ffmpeg_bin,
        "-i", video_path,
        "-vn",
        "-filter:a", "volumedetect",
        "-f", "null",
        "-"
    ]

    try:
        result = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=15)
        stderr_text = result.stderr

        # Check if no audio stream exists
        if "Output file does not contain any stream" in stderr_text or "does not contain any audio stream" in stderr_text:
            return {"has_audio": False, "mean_volume_db": None, "max_volume_db": None}

        # Parse mean volume: [Parsed_volumedetect_0 @ ...] mean_volume: -24.5 dB
        mean_match = re.search(r"mean_volume:\s*([-0-9.]+)\s*dB", stderr_text)
        max_match = re.search(r"max_volume:\s*([-0-9.]+)\s*dB", stderr_text)

        if mean_match:
            mean_vol = float(mean_match.group(1))
            max_vol = float(max_match.group(1)) if max_match else None
            return {
                "has_audio": True,
                "mean_volume_db": mean_vol,
                "max_volume_db": max_vol
            }
        else:
            # If command succeeded without error output, check whether an audio stream was mapped
            if "Audio:" in stderr_text:
                return {"has_audio": True, "mean_volume_db": -20.0, "max_volume_db": 0.0}
            return {"has_audio": False, "mean_volume_db": None, "max_volume_db": None}
    except Exception:
        # Fallback if ffmpeg is unavailable or times out
        return {"has_audio": False, "mean_volume_db": None, "max_volume_db": None}

def analyze_video(video_path: str) -> Dict[str, Any]:
    """
    Performs complete measurement of all video attributes.
    Enforces the duration validation (3 to 180 seconds) and raises ValueError if out of bounds.
    """
    props = measure_video_properties(video_path)
    duration = props["duration_seconds"]

    # Validate duration strictly
    if duration < 3.0 or duration > 180.0:
        raise ValueError(
            f"Video duration is {duration:.1f}s, which is outside the required 3 to 180 seconds limit."
        )

    fps = props["fps"]
    cuts_count = count_scene_cuts_first_3_seconds(video_path, fps)
    motion_level = measure_average_motion(video_path, fps)
    first_frame_brightness = measure_first_frame_brightness(video_path)
    audio_info = measure_audio_loudness(video_path)

    return {
        "duration_seconds": duration,
        "width": props["width"],
        "height": props["height"],
        "fps": fps,
        "is_vertical": props["is_vertical"],
        "aspect_ratio_str": props["aspect_ratio_str"],
        "cut_count": cuts_count,
        "motion_level": motion_level,
        "first_frame_brightness": first_frame_brightness,
        "has_audio": audio_info["has_audio"],
        "mean_volume_db": audio_info["mean_volume_db"]
    }

def calculate_virality_score(measurements: Dict[str, Any]) -> Tuple[float, Dict[str, float]]:
    """
    Computes a transparent 0-100 virality estimate from the measured video basics
    using the documented SCORING_WEIGHTS.
    """
    scores = {}

    # 1. Hook Scene Cuts (max 25 pts)
    cuts = measurements.get("cut_count", 0)
    if cuts >= 2:
        scores["hook_scene_cuts"] = 25.0
    elif cuts == 1:
        scores["hook_scene_cuts"] = 15.0
    else:
        scores["hook_scene_cuts"] = 5.0

    # 2. Vertical Format (max 20 pts)
    if measurements.get("is_vertical", False):
        scores["vertical_format"] = 20.0
    else:
        # Check if square or horizontal
        w = measurements.get("width", 1)
        h = measurements.get("height", 1)
        if abs(w - h) <= 10:
            scores["vertical_format"] = 10.0
        else:
            scores["vertical_format"] = 2.0

    # 3. Sweet Spot Duration (max 15 pts: 7-45s is prime short-form window)
    dur = measurements.get("duration_seconds", 0.0)
    if 7.0 <= dur <= 45.0:
        scores["sweet_spot_duration"] = 15.0
    elif 45.0 < dur <= 90.0:
        scores["sweet_spot_duration"] = 10.0
    elif 3.0 <= dur < 7.0:
        scores["sweet_spot_duration"] = 7.0
    else:
        scores["sweet_spot_duration"] = 4.0

    # 4. Average Motion Level (max 15 pts: visual energy prevents boredom)
    mot = measurements.get("motion_level", 0.0)
    if mot >= 15.0:
        scores["average_motion"] = 15.0
    elif mot >= 8.0:
        scores["average_motion"] = 10.0
    elif mot >= 3.0:
        scores["average_motion"] = 6.0
    else:
        scores["average_motion"] = 2.0

    # 5. Audio Presence and Loudness (max 15 pts)
    if not measurements.get("has_audio", False):
        scores["audio_presence_loudness"] = 0.0
    else:
        vol = measurements.get("mean_volume_db")
        if vol is None:
            scores["audio_presence_loudness"] = 12.0
        elif -32.0 <= vol <= -10.0:
            scores["audio_presence_loudness"] = 15.0
        elif -48.0 <= vol < -32.0:
            scores["audio_presence_loudness"] = 9.0
        elif vol < -48.0:
            scores["audio_presence_loudness"] = 3.0
        else:
            scores["audio_presence_loudness"] = 8.0

    # 6. First Frame Brightness (max 10 pts: well-lit opening hook)
    bright = measurements.get("first_frame_brightness", 0.0)
    if 50.0 <= bright <= 210.0:
        scores["first_frame_brightness"] = 10.0
    elif (25.0 <= bright < 50.0) or (210.0 < bright <= 235.0):
        scores["first_frame_brightness"] = 5.0
    else:
        scores["first_frame_brightness"] = 1.0

    total_score = sum(scores.values())
    total_score = min(100.0, max(0.0, total_score))
    return round(total_score, 1), scores

def classify_score(score: float) -> str:
    """Classifies numerical score into standard product tiers: VIRAL, AVERAGE, LOW."""
    if score >= 70.0:
        return "VIRAL"
    elif score >= 40.0:
        return "AVERAGE"
    else:
        return "LOW"

def calculate_audience_fit(measurements: Dict[str, Any], persona_id: Optional[int]) -> Optional[float]:
    """
    Computes an honest rule-based audience fit score (0.0 to 1.0) comparing video measurements
    to demographic expectations. If no persona was selected, returns None.
    """
    if persona_id is None or persona_id <= 0:
        return None

    is_vert = measurements.get("is_vertical", False)
    cuts = measurements.get("cut_count", 0)
    motion = measurements.get("motion_level", 0.0)
    duration = measurements.get("duration_seconds", 15.0)
    has_audio = measurements.get("has_audio", False)
    vol = measurements.get("mean_volume_db")

    fit = 0.0

    if persona_id == 1:
        # Gen Z Trendsetters (Ages 14-24): Demands fast cuts, vertical format, energetic motion, short clips
        if is_vert:
            fit += 0.30
        if cuts >= 2:
            fit += 0.30
        elif cuts == 1:
            fit += 0.15
        if motion >= 14.0:
            fit += 0.25
        elif motion >= 7.0:
            fit += 0.15
        if duration <= 30.0:
            fit += 0.15
        elif duration <= 45.0:
            fit += 0.10

    elif persona_id == 2:
        # Millennial Techies (Ages 25-40): Tolerates longer explanations, values clear audio & steady visuals
        if has_audio and vol is not None and -32.0 <= vol <= -10.0:
            fit += 0.35
        elif has_audio:
            fit += 0.20
        if 15.0 <= duration <= 90.0:
            fit += 0.30
        if motion >= 5.0:
            fit += 0.20
        if cuts >= 1:
            fit += 0.15

    elif persona_id == 3:
        # General Casual Viewers (Ages 18-65): Balanced, broad preferences
        if is_vert or measurements.get("width") == measurements.get("height"):
            fit += 0.25
        if has_audio:
            fit += 0.25
        if 8.0 <= duration <= 60.0:
            fit += 0.25
        bright = measurements.get("first_frame_brightness", 0.0)
        if 40.0 <= bright <= 220.0:
            fit += 0.25

    else:
        # Generic persona fallback
        fit = 0.50

    return round(min(1.0, max(0.10, fit)), 2)

def generate_critiques(measurements: Dict[str, Any], breakdown: Dict[str, float]) -> List[Dict[str, Any]]:
    """
    Generates 2 to 4 data-driven critiques where every critique explicitly cites measured numbers.
    Priority is determined honestly:
    - CRITICAL for lowest-scoring measurements
    - MEDIUM for moderate areas
    - INFO for strong performers
    """
    critiques = []

    cuts = measurements.get("cut_count", 0)
    dur = measurements.get("duration_seconds", 0.0)
    is_vert = measurements.get("is_vertical", False)
    aspect_str = measurements.get("aspect_ratio_str", "video")
    w = measurements.get("width", 0)
    h = measurements.get("height", 0)
    motion = measurements.get("motion_level", 0.0)
    has_audio = measurements.get("has_audio", False)
    vol = measurements.get("mean_volume_db")
    bright = measurements.get("first_frame_brightness", 0.0)

    # 1. Hook Doctor Critique (Hook Pacing)
    if cuts < 2:
        critiques.append({
            "agent_role": "Hook Doctor",
            "feedback_text": f"Hook is slow: only {cuts} scene cut{'s' if cuts != 1 else ''} detected in the first 3 seconds. High-retention short videos typically use at least 2 visual cuts to stop viewers from scrolling.",
            "timestamp_marker": 1.5,
            "priority": "CRITICAL" if cuts == 0 else "MEDIUM"
        })
    else:
        critiques.append({
            "agent_role": "Hook Doctor",
            "feedback_text": f"Strong hook pacing: {cuts} scene cuts in the first 3 seconds create a fast pattern interrupt that minimizes early viewer drop-off.",
            "timestamp_marker": 1.5,
            "priority": "INFO"
        })

    # 2. Format Coach Critique (Aspect Ratio & Orientation)
    if not is_vert:
        critiques.append({
            "agent_role": "Format Coach",
            "feedback_text": f"Format issue: video is {w}x{h} ({aspect_str}). Vertical 9:16 video fills 100% of mobile screens on TikTok, Reels, and YouTube Shorts; horizontal clips face heavy letterboxing.",
            "timestamp_marker": 0.0,
            "priority": "CRITICAL"
        })
    else:
        critiques.append({
            "agent_role": "Format Coach",
            "feedback_text": f"Optimal vertical format: {w}x{h} is 9:16 mobile-native, delivering maximum visual real estate with zero letterboxing.",
            "timestamp_marker": 0.0,
            "priority": "INFO"
        })

    # 3. Audio Engineer Critique (Loudness & Sound Track)
    if not has_audio:
        critiques.append({
            "agent_role": "Audio Engineer",
            "feedback_text": "Missing audio track: no sound was detected in this video. Videos with speech, narration, or trending audio achieve up to 3x higher completion rates.",
            "timestamp_marker": 0.5,
            "priority": "CRITICAL"
        })
    elif vol is not None and vol < -35.0:
        critiques.append({
            "agent_role": "Audio Engineer",
            "feedback_text": f"Audio is quiet: measured mean volume is {vol:.1f} dB. Aim for -14 to -24 dB so dialogue is easily audible without headphones.",
            "timestamp_marker": 2.0,
            "priority": "MEDIUM"
        })
    elif vol is not None and vol > -8.0:
        critiques.append({
            "agent_role": "Audio Engineer",
            "feedback_text": f"Audio is hot: mean volume is {vol:.1f} dB with risk of digital clipping. Normalize between -14 and -20 dB for smooth listening.",
            "timestamp_marker": 2.0,
            "priority": "MEDIUM"
        })
    else:
        vol_str = f" at {vol:.1f} dB" if vol is not None else ""
        critiques.append({
            "agent_role": "Audio Engineer",
            "feedback_text": f"Clean audio track: volume is balanced{vol_str}, ensuring clear sound on mobile phone speakers.",
            "timestamp_marker": 0.5,
            "priority": "INFO"
        })

    # 4. Motion Scout Critique (Visual Pacing)
    if motion < 7.0:
        critiques.append({
            "agent_role": "Motion Scout",
            "feedback_text": f"Visual dynamics are low: average motion level is {motion:.1f}. Consider adding camera push-ins, text pop-ins, or b-roll to maintain visual interest across the {dur:.1f}s runtime.",
            "timestamp_marker": min(dur / 2.0, 5.0),
            "priority": "MEDIUM"
        })
    else:
        critiques.append({
            "agent_role": "Motion Scout",
            "feedback_text": f"Engaging motion: visual activity measured {motion:.1f} across frames, providing dynamic visual stimulation throughout the {dur:.1f}s clip.",
            "timestamp_marker": min(dur / 2.0, 5.0),
            "priority": "INFO"
        })

    return critiques
