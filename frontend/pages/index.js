// Plain-English description: Main Home page featuring an elevated Google-inspired layout with gradient hero branding, glowing 3D pill upload bar, interactive option popovers, and a 3D tilted example preview card.

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/router";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function Home() {
  const router = useRouter();
  const fileInputRef = useRef(null);
  const optionsPanelRef = useRef(null);
  const howItWorksRef = useRef(null);

  const [file, setFile] = useState(null);
  const [personaId, setPersonaId] = useState(""); // Default to no specific audience
  const [caption, setCaption] = useState("");
  const [isDragOver, setIsDragOver] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Popover states
  const [showHowItWorks, setShowHowItWorks] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [activeChip, setActiveChip] = useState(null); // 'hook' | 'pacing' | 'audience'

  useEffect(() => {
    // Check authentication
    const token = typeof window !== "undefined" ? sessionStorage.getItem("vibecheck_token") : null;
    if (!token) {
      router.replace("/login");
    }

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setShowHowItWorks(false);
        setShowOptions(false);
        setActiveChip(null);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [router]);

  // Handle file selection and frontend validation
  const handleFileSelection = (selectedFile) => {
    setError("");

    if (!selectedFile) {
      setFile(null);
      return;
    }

    if (!selectedFile.name.toLowerCase().endsWith(".mp4")) {
      setError("Please choose an MP4 video file.");
      setFile(null);
      return;
    }

    const sizeInMB = selectedFile.size / (1024 * 1024);
    if (sizeInMB > 50) {
      setError(`That file is ${Math.round(sizeInMB)} MB. Please choose a video under 50 MB.`);
      setFile(null);
      return;
    }

    setFile(selectedFile);
  };

  const handleRemoveFile = (e) => {
    e.stopPropagation();
    setFile(null);
    setError("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelection(e.dataTransfer.files[0]);
    }
  };

  const handleUpload = async (e) => {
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
      if (personaId) {
        formData.append("persona_id", personaId);
      }
      formData.append("caption", caption);

      const response = await fetch(`${API_BASE_URL}/api/v1/videos/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "We couldn't upload your video. Please try again.");
      }

      sessionStorage.setItem("last_uploaded_filename", file.name);
      router.push(`/result/${data.video_id}`);
    } catch (err) {
      setError(err.message || "We encountered an issue uploading your video.");
    } finally {
      setLoading(false);
    }
  };

  const formatFileSize = (bytes) => {
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(1)} MB`;
  };

  return (
    <div className="home-center">
      {/* Brand Hero */}
      <h1 className="hero-wordmark">VibeCheck</h1>
      <p className="hero-tagline">See how your video hooks your audience</p>

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        id="home-file-input"
        accept=".mp4,video/mp4"
        style={{ display: "none" }}
        onChange={(e) => handleFileSelection(e.target.files[0])}
      />

      {/* Main Search-Style Drop Zone Pill with 3-Layer Shadow & Glow */}
      <div style={{ width: "100%", display: "flex", justifyContent: "center", position: "relative" }}>
        <div
          role="button"
          tabIndex={0}
          aria-label="Upload video search bar. Click to choose or drop an MP4 video file."
          className={`search-bar-pill ${isDragOver ? "drag-over" : ""}`}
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
        >
          {/* Left Upload Icon Circle */}
          <div className="search-icon-circle" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
          </div>

          {/* Center: File Chip or Placeholder */}
          {file ? (
            <div className="file-chip">
              <span>{file.name}</span>
              <span style={{ color: "var(--text-muted)", fontSize: "12px" }}>({formatFileSize(file.size)})</span>
              <button
                type="button"
                className="remove-file-btn"
                onClick={handleRemoveFile}
                aria-label="Remove chosen file"
              >
                &times;
              </button>
            </div>
          ) : (
            <div className="search-placeholder">
              {isDragOver ? "Drop it here" : "Choose a video or drop it here"}
            </div>
          )}

          {/* Right: Options Gear Button */}
          <button
            type="button"
            className="options-toggle-btn"
            onClick={(e) => {
              e.stopPropagation();
              setShowOptions(!showOptions);
              setShowHowItWorks(false);
              setActiveChip(null);
            }}
            aria-expanded={showOptions}
            aria-label="Video options"
            title="Video options (target audience, caption)"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>
        </div>

        {/* Options Popover Panel */}
        {showOptions && (
          <div
            ref={optionsPanelRef}
            className="popover-panel"
            style={{ top: "68px", width: "100%", maxWidth: "460px" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
              <span style={{ fontWeight: "600", fontSize: "15px" }}>Options (optional)</span>
              <button
                type="button"
                onClick={() => setShowOptions(false)}
                style={{ background: "none", border: "none", cursor: "pointer", fontSize: "18px", color: "var(--text-muted)" }}
                aria-label="Close options"
              >
                &times;
              </button>
            </div>

            <div style={{ marginBottom: "14px" }}>
              <label htmlFor="persona-select" style={{ display: "block", fontSize: "13px", fontWeight: "600", color: "var(--text-muted)", marginBottom: "6px" }}>
                Target audience
              </label>
              <select
                id="persona-select"
                value={personaId}
                onChange={(e) => setPersonaId(e.target.value)}
                style={{ width: "100%", padding: "10px 12px", borderRadius: "var(--radius-sm)", border: "1px solid var(--border-subtle)", background: "var(--bg-canvas)", color: "var(--text-main)", fontSize: "14px" }}
              >
                <option value="">No specific audience</option>
                <option value="1">Gen Z Trendsetters (Ages 14-24)</option>
                <option value="2">Millennial Techies (Ages 25-40)</option>
                <option value="3">General Casual Viewers (Ages 18-65)</option>
              </select>
            </div>

            <div>
              <label htmlFor="caption-input" style={{ display: "block", fontSize: "13px", fontWeight: "600", color: "var(--text-muted)", marginBottom: "6px" }}>
                Caption or hook
              </label>
              <textarea
                id="caption-input"
                rows={2}
                placeholder="What is your video about?"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                style={{ width: "100%", padding: "10px 12px", borderRadius: "var(--radius-sm)", border: "1px solid var(--border-subtle)", background: "var(--bg-canvas)", color: "var(--text-main)", fontSize: "14px", resize: "vertical" }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Polite In-line Error Line */}
      {error && (
        <div className="field-error-line" role="alert" style={{ color: "#ef4444", marginTop: "12px", display: "flex", alignItems: "center", gap: "6px", fontSize: "14px" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <span>{error}</span>
        </div>
      )}

      {/* Buttons Row with Depth & Tooltip */}
      <div className="home-btn-row" style={{ position: "relative" }}>
        <button
          type="button"
          className="btn-primary"
          disabled={!file || loading}
          onClick={handleUpload}
          title={!file ? "Choose a video first" : "Analyze viral potential"}
          aria-label={!file ? "Choose a video first" : "Check my vibe"}
        >
          {loading ? "Checking..." : "Check my vibe"}
        </button>

        <button
          type="button"
          className="btn-secondary-flat"
          onClick={() => {
            setShowHowItWorks(!showHowItWorks);
            setShowOptions(false);
            setActiveChip(null);
          }}
          aria-expanded={showHowItWorks}
        >
          How it works
        </button>

        {/* How It Works Popover */}
        {showHowItWorks && (
          <div
            ref={howItWorksRef}
            className="popover-panel"
            style={{ top: "58px", width: "330px", left: "50%", transform: "translateX(-50%)" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
              <span style={{ fontWeight: "600", fontSize: "15px" }}>How it works</span>
              <button
                type="button"
                onClick={() => setShowHowItWorks(false)}
                style={{ background: "none", border: "none", cursor: "pointer", fontSize: "18px", color: "var(--text-muted)" }}
                aria-label="Close How it works"
              >
                &times;
              </button>
            </div>
            <div className="step-item">
              <span className="step-num">1</span>
              <span>Upload a short MP4 (up to 50MB).</span>
            </div>
            <div className="step-item">
              <span className="step-num">2</span>
              <span>Our engine analyzes hook cuts, pacing, and retention.</span>
            </div>
            <div className="step-item" style={{ marginBottom: 0 }}>
              <span className="step-num">3</span>
              <span>Get your viral potential score and multi-agent critiques.</span>
            </div>
          </div>
        )}
      </div>

      {/* Feature Explanation Chips */}
      <div className="chips-row" style={{ position: "relative" }}>
        <button
          type="button"
          className="info-chip"
          onClick={() => {
            setActiveChip(activeChip === "hook" ? null : "hook");
            setShowHowItWorks(false);
            setShowOptions(false);
          }}
        >
          Hook
        </button>
        <button
          type="button"
          className="info-chip"
          onClick={() => {
            setActiveChip(activeChip === "pacing" ? null : "pacing");
            setShowHowItWorks(false);
            setShowOptions(false);
          }}
        >
          Pacing
        </button>
        <button
          type="button"
          className="info-chip"
          onClick={() => {
            setActiveChip(activeChip === "audience" ? null : "audience");
            setShowHowItWorks(false);
            setShowOptions(false);
          }}
        >
          Audience fit
        </button>

        {/* Chip Explanation Popover */}
        {activeChip && (
          <div
            className="popover-panel"
            style={{ top: "46px", width: "330px", left: "50%", transform: "translateX(-50%)" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
              <span style={{ fontWeight: "600", fontSize: "14px", textTransform: "capitalize" }}>
                {activeChip === "audience" ? "Audience fit" : activeChip}
              </span>
              <button
                type="button"
                onClick={() => setActiveChip(null)}
                style={{ background: "none", border: "none", cursor: "pointer", fontSize: "16px", color: "var(--text-muted)" }}
                aria-label="Close explanation"
              >
                &times;
              </button>
            </div>
            <p style={{ fontSize: "14px", color: "var(--text-muted)", margin: 0, lineHeight: 1.5 }}>
              {activeChip === "hook" && "Measures visual cuts and energy in the first 3 seconds to stop viewers from scrolling."}
              {activeChip === "pacing" && "Evaluates scene transitions and speech tempo throughout the video."}
              {activeChip === "audience" && "Calculates demographic alignment with your target viewer persona."}
            </p>
          </div>
        )}
      </div>

      {/* 3D Tilted Static Example Result Preview Card */}
      <div className="example-preview-card" aria-hidden="true">
        <span className="example-badge">Example</span>

        <div className="example-orb">
          <div className="example-orb-val">85</div>
          <div className="example-orb-lbl">Viral potential</div>
        </div>

        <div className="example-content">
          <div className="example-verdict">High potential</div>
          <div className="example-tip">
            <strong>Hook Doctor:</strong> 3 quick visual cuts in the first 3 seconds stopped viewer scroll-drop-off.
          </div>
        </div>
      </div>
    </div>
  );
}
