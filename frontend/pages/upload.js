// Plain-English description: Upload page featuring an inviting 3D drop zone, single-click video submission, and collapsible options for persona and caption.

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/router";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function UploadPage() {
  const router = useRouter();
  const fileInputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [personaId, setPersonaId] = useState("1"); // Default persona preselected
  const [caption, setCaption] = useState("");
  const [showOptions, setShowOptions] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Check if user is authenticated
    const token = typeof window !== "undefined" ? sessionStorage.getItem("vibecheck_token") : null;
    if (!token) {
      router.replace("/login");
    }
  }, [router]);

  const handleSelectedFile = (selectedFile) => {
    if (!selectedFile) return;

    if (!selectedFile.name.toLowerCase().endsWith(".mp4")) {
      setError("Please choose an MP4 video file.");
      setFile(null);
      return;
    }

    if (selectedFile.size > 50 * 1024 * 1024) {
      setError("Video must be 50MB or smaller.");
      setFile(null);
      return;
    }

    setError("");
    setFile(selectedFile);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleSelectedFile(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      setError("Please choose an MP4 video file first.");
      return;
    }

    const token = sessionStorage.getItem("vibecheck_token");
    if (!token) {
      router.replace("/login");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("persona_id", personaId);
      formData.append("caption", caption);

      const response = await fetch(`${API_BASE_URL}/api/v1/videos/upload`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "We couldn't upload your video. Please try again.");
      }

      router.push(`/result/${data.video_id}`);
    } catch (err) {
      setError(err.message || "Something went wrong during upload. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card-3d" style={{ textAlign: "center" }}>
      <span className="brand-mark">VibeCheck</span>
      <p className="brand-subtitle">Let's see how your video hooks your audience</p>

      {error && (
        <div className="alert-polite" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        {/* Hidden File Input */}
        <input
          ref={fileInputRef}
          type="file"
          id="video-file-input"
          accept=".mp4,video/mp4"
          style={{ display: "none" }}
          onChange={(e) => handleSelectedFile(e.target.files[0])}
        />

        {/* Large Inviting Drop Zone Card */}
        <div
          role="button"
          tabIndex={0}
          aria-label="Upload video drop zone. Click to choose or drop an MP4 video."
          className={`dropzone-3d ${isDragging ? "dropzone-active" : ""}`}
          onClick={() => fileInputRef.current && fileInputRef.current.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              fileInputRef.current && fileInputRef.current.click();
            }
          }}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          style={{ marginBottom: file ? "20px" : "28px" }}
        >
          <div className="dropzone-icon" aria-hidden="true">
            🎬
          </div>
          <div className="dropzone-title">
            {file ? "Change selected video" : "Drop your video here or click to choose"}
          </div>
          <div className="dropzone-hint">MP4 videos up to 50MB</div>
        </div>

        {/* Show chosen file name pill if selected */}
        {file && (
          <div className="file-badge">
            <span aria-hidden="true">📹</span>
            <span>{file.name}</span>
          </div>
        )}

        {/* Collapsed 'Add more options (optional)' section */}
        <div>
          <button
            type="button"
            className="accordion-toggle"
            onClick={() => setShowOptions(!showOptions)}
            aria-expanded={showOptions}
            aria-controls="optional-options"
          >
            <span>{showOptions ? "▾" : "▸"}</span>
            <span>Add more options (optional)</span>
          </button>

          {showOptions && (
            <div id="optional-options" style={{ textAlign: "left", marginBottom: "20px" }}>
              <div className="input-group">
                <label htmlFor="target-persona-select" className="input-label">
                  Target audience
                </label>
                <select
                  id="target-persona-select"
                  className="input-field"
                  value={personaId}
                  onChange={(e) => setPersonaId(e.target.value)}
                >
                  <option value="1">Gen Z Trendsetters (Ages 14-24)</option>
                  <option value="2">Millennial Techies (Ages 25-40)</option>
                  <option value="3">General Casual Viewers (Ages 18-65)</option>
                </select>
              </div>

              <div className="input-group">
                <label htmlFor="video-caption-input" className="input-label">
                  Caption or hook
                </label>
                <textarea
                  id="video-caption-input"
                  className="input-field"
                  rows={2}
                  placeholder="What is your video about?"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                />
              </div>
            </div>
          )}
        </div>

        {/* Action Button: Visible once file is chosen (or ready) */}
        <button
          type="submit"
          className="btn-primary-3d"
          disabled={!file || loading}
          style={{ marginTop: "8px" }}
        >
          {loading ? "Checking your vibe..." : "Check my vibe"}
        </button>
      </form>
    </div>
  );
}
