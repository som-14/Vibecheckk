# Plain-English description: Defines the Celery background task for real video analysis using OpenCV and FFmpeg measurements, transparent scoring, and critique persistence.

import os
import logging
from pathlib import Path
from sqlalchemy import text
import backend.database as db_mod
from backend.config import STORAGE_DIR
from backend.models import Video, ViralityPrediction, AgentCritique, AuditLog
from worker.celery_app import celery_app
from worker.analysis import (
    analyze_video,
    calculate_virality_score,
    classify_score,
    calculate_audience_fit,
    generate_critiques
)

logger = logging.getLogger(__name__)

# Alias for backward compatibility with existing tests
classify_virality_score = classify_score

def record_analysis_fallback(
    db,
    video_id: str,
    virality_score: float,
    audience_fit: float | None,
    classification: str,
    critique_role: str,
    feedback: str,
    marker_sec: float | None,
    priority: str
):
    # Python implementation matching the exact atomic logic of sp_record_virality_and_critiques
    # Used when running against SQLite in test and local environments
    prediction = db.query(ViralityPrediction).filter(ViralityPrediction.video_id == video_id).first()
    is_new = False

    if not prediction:
        is_new = True
        prediction = ViralityPrediction(
            video_id=video_id,
            virality_score=virality_score,
            audience_fit_score=audience_fit,
            classification=classification
        )
        db.add(prediction)
        db.flush()

    critique = AgentCritique(
        prediction_id=prediction.prediction_id,
        agent_role=critique_role,
        feedback_text=feedback,
        timestamp_marker=marker_sec,
        priority=priority
    )
    db.add(critique)

    if is_new:
        video = db.query(Video).filter(Video.video_id == video_id).first()
        user_id = video.user_id if video else None
        audit = AuditLog(
            user_id=user_id,
            action_type="ANALYSIS_PERSISTED"
        )
        db.add(audit)

    db.commit()

@celery_app.task(
    bind=True,
    name="process_video",
    max_retries=3,
    default_retry_delay=5
)
def process_video(self, video_id: str):
    logger.info(f"Starting analysis for video_id: {video_id}")
    db = db_mod.SessionLocal()
    try:
        video = db.query(Video).filter(Video.video_id == video_id).first()
        if not video:
            logger.error(f"Video {video_id} not found in database.")
            return {"error": "Video not found"}

        # Locate video file on disk
        video_file_path = STORAGE_DIR / f"{video_id}.mp4"
        if not video_file_path.exists():
            # If path in blob_url exists directly
            alt_path = Path(video.blob_url.lstrip("/"))
            if alt_path.exists():
                video_file_path = alt_path

        # Perform real video measurements with OpenCV & FFmpeg
        try:
            measurements = analyze_video(str(video_file_path))
        except ValueError as val_err:
            # Handle out-of-bounds duration (outside 3-180 seconds) or corrupted video gracefully
            err_msg = str(val_err)
            logger.warning(f"Video {video_id} failed measurement validation: {err_msg}")
            video.caption = f"FAILED: {err_msg}"
            db.commit()
            return {
                "video_id": video_id,
                "status": "FAILED",
                "error": err_msg
            }
        except Exception as scan_err:
            err_msg = f"Video analysis failed: {str(scan_err)}"
            logger.error(f"Video {video_id} processing exception: {err_msg}")
            video.caption = f"FAILED: {err_msg}"
            db.commit()
            return {
                "video_id": video_id,
                "status": "FAILED",
                "error": err_msg
            }

        # Update real measured duration in Videos table
        real_duration = int(round(measurements["duration_seconds"]))
        video.duration_seconds = max(3, min(180, real_duration))
        db.commit()

        # Step 2: Compute virality score and classification
        virality_score, breakdown = calculate_virality_score(measurements)
        classification = classify_score(virality_score)

        # Step 3: Compute honest audience fit score (None if no persona chosen)
        audience_fit = calculate_audience_fit(measurements, video.persona_id)

        # Step 4: Generate data-driven critiques citing real numbers
        critiques = generate_critiques(measurements, breakdown)

        # Step 5: Persist results via stored procedure or SQLite fallback
        for critique in critiques:
            if db_mod.engine.dialect.name == "postgresql":
                db.execute(
                    text("""
                        CALL sp_record_virality_and_critiques(
                            :video_id,
                            :virality_score,
                            :audience_fit,
                            :classification,
                            :critique_role,
                            :feedback,
                            :marker_sec,
                            :priority
                        )
                    """),
                    {
                        "video_id": video_id,
                        "virality_score": virality_score,
                        "audience_fit": audience_fit,
                        "classification": classification,
                        "critique_role": critique["agent_role"],
                        "feedback": critique["feedback_text"],
                        "marker_sec": critique.get("timestamp_marker"),
                        "priority": critique["priority"]
                    }
                )
                db.commit()
            else:
                record_analysis_fallback(
                    db,
                    video_id=video_id,
                    virality_score=virality_score,
                    audience_fit=audience_fit,
                    classification=classification,
                    critique_role=critique["agent_role"],
                    feedback=critique["feedback_text"],
                    marker_sec=critique.get("timestamp_marker"),
                    priority=critique["priority"]
                )

        logger.info(f"Analysis completed successfully for video_id: {video_id} (Score: {virality_score}, Class: {classification})")
        return {
            "video_id": video_id,
            "virality_score": virality_score,
            "classification": classification,
            "critique_count": len(critiques)
        }

    except Exception as exc:
        logger.error(f"Task process_video failed for {video_id}: {exc}")
        if self.request.retries < self.max_retries:
            logger.info(f"Retrying task process_video for {video_id} (attempt {self.request.retries + 1} of {self.max_retries})")
            raise self.retry(exc=exc, countdown=5)
        raise exc
    finally:
        db.close()
