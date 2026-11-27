// Plain-English description: Video analysis results page styled like a search results interface with search feedback filtering, Overview/Feedback/Audience tabs, sticky knowledge panel, and browser history saving.

import { useState, useEffect } from "react";
import { useRouter } from "next/router";
import ScoreOrb from "../../components/ScoreOrb";
import ResultCard from "../../components/ResultCard";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function ResultPage() {
  const router = useRouter();
  const { id } = router.query;

  const [analysis, setAnalysis] = useState(null);
  const [status, setStatus] = useState("PROCESSING");
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("overview"); // 'overview' | 'feedback' | 'audience'
  const [searchQuery, setSearchQuery] = useState("");
  const [showBreakdown, setShowBreakdown] = useState(false);

  useEffect(() => {
    if (!id) return;

    const token = typeof window !== "undefined" ? sessionStorage.getItem("vibecheck_token") : null;
    if (!token) {
      router.replace("/login");
      return;
    }

    let isSubscribed = true;
    let failureCount = 0;

    const fetchAnalysis = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/v1/analysis/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (response.status === 403) {
          setError("We couldn't open this video analysis because it belongs to another account.");
          return;
        }

        if (response.status === 404) {
          setError("We couldn't find this video analysis.");
          return;
        }

        if (response.status === 429) {
          // Temporarily rate-limited; wait for next poll interval without interrupting user
          return;
        }

        const data = await response.json();
        failureCount = 0; // Reset consecutive failures on successful response

        if (isSubscribed) {
          if (data.status === "COMPLETED") {
            setAnalysis(data);
            setStatus("COMPLETED");

            // Save completed check to localStorage history
            if (typeof window !== "undefined") {
              try {
                const history = JSON.parse(localStorage.getItem("vibecheck_history") || "[]");
                if (!history.some((item) => item.video_id === id)) {
                  const fileName = sessionStorage.getItem("last_uploaded_filename") || "Short video.mp4";
                  const score = data.virality_score;
                  const verdict = score >= 70 ? "High potential" : score >= 40 ? "Solid start" : "Needs work";
                  const date = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
                  const newEntry = { video_id: id, file_name: fileName, score, verdict, date };
                  localStorage.setItem("vibecheck_history", JSON.stringify([newEntry, ...history]));
                }
              } catch (e) {
                console.error("Could not write history:", e);
              }
            }
          } else if (data.status === "FAILED") {
            setError(data.error_message || "Video analysis failed. Duration must be between 3 and 180 seconds.");
            setStatus("FAILED");
          } else {
            setStatus("PROCESSING");
          }
        }
      } catch (err) {
        failureCount++;
        // Only surface network error if multiple consecutive attempts fail
        if (isSubscribed && failureCount >= 5) {
          setError(err.message || "We encountered an issue checking the analysis.");
        }
      }
    };

    fetchAnalysis();

    // Poll every 3 seconds until completed or failed
    const intervalId = setInterval(() => {
      if (status !== "COMPLETED" && status !== "FAILED") {
        fetchAnalysis();
      }
    }, 3000);

    return () => {
      isSubscribed = false;
      clearInterval(intervalId);
    };
  }, [id, status, router]);

  const getVerdictInfo = (score) => {
    if (score >= 70) return { label: "High potential", className: "verdict-high" };
    if (score >= 40) return { label: "Solid start", className: "verdict-solid" };
    return { label: "Needs work", className: "verdict-work" };
  };

  const getTopTip = (critiques) => {
    if (!critiques || critiques.length === 0) return null;
    const critical = critiques.find((c) => c.priority === "CRITICAL");
    return critical || critiques[0];
  };

  const verdict = analysis ? getVerdictInfo(analysis.virality_score) : null;
  const topTip = analysis ? getTopTip(analysis.critiques) : null;
  const hasAudienceScore = analysis && analysis.audience_fit_score !== null && analysis.audience_fit_score !== undefined;
  const fitPercentage = hasAudienceScore ? Math.round(Number(analysis.audience_fit_score) * 100) : 0;

  const extractMetric = (critiques, role, fallback) => {
    if (!critiques) return fallback;
    const critique = critiques.find((c) => c.agent_role === role);
    if (!critique) return fallback;
    const text = critique.feedback_text;
    if (role === "Hook Doctor") {
      const m = text.match(/(\d+\s*scene cut[s]?)/i);
      return m ? m[1] : fallback;
    }
    if (role === "Format Coach") {
      const m = text.match(/(\d+x\d+[^\.]*)/i);
      return m ? m[1].replace(/Format (issue|optimal):?\s*/i, "").trim() : fallback;
    }
    if (role === "Motion Scout") {
      const m = text.match(/(measured\s*[\d.]+|level is\s*[\d.]+)/i);
      return m ? m[1] : fallback;
    }
    if (role === "Audio Engineer") {
      if (text.toLowerCase().includes("missing") || text.toLowerCase().includes("no sound")) return "No audio detected";
      const m = text.match(/([-]?[\d.]+\s*dB)/i);
      return m ? m[1] : "Active audio";
    }
    return fallback;
  };

  // Filter critiques by user search query in Feedback tab
  const filteredCritiques = (analysis && analysis.critiques)
    ? analysis.critiques.filter((c) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        c.agent_role.toLowerCase().includes(q) ||
        c.feedback_text.toLowerCase().includes(q) ||
        c.priority.toLowerCase().includes(q)
      );
    })
    : [];

  return (
    <div>
      {/* Top Search Area & Tabs */}
      <div className="results-header">
        <div className="results-search-row">
          <span className="brand-wordmark" style={{ fontSize: "20px" }}>
            VibeCheck Results
          </span>

          <input
            type="search"
            className="results-search-input"
            placeholder="Search your feedback"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (activeTab === "overview" && e.target.value.trim()) {
                setActiveTab("feedback");
              }
            }}
            aria-label="Search feedback"
          />
        </div>

        {/* Search Engine Tabs */}
        <div className="results-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "overview"}
            className={`tab-btn ${activeTab === "overview" ? "active" : ""}`}
            onClick={() => setActiveTab("overview")}
          >
            Overview
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "feedback"}
            className={`tab-btn ${activeTab === "feedback" ? "active" : ""}`}
            onClick={() => setActiveTab("feedback")}
          >
            Feedback {analysis ? `(${analysis.critiques?.length || 0})` : ""}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "audience"}
            className={`tab-btn ${activeTab === "audience" ? "active" : ""}`}
            onClick={() => setActiveTab("audience")}
          >
            Audience
          </button>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div style={{ background: "#fef2f2", border: "1px solid #fecaca", color: "#991b1b", padding: "14px 18px", borderRadius: "var(--radius-sm)", marginBottom: "20px" }} role="alert">
          {error}
        </div>
      )}

      {/* State 1: Processing */}
      {status === "PROCESSING" && !error && (
        <div style={{ textAlign: "center", padding: "60px 20px" }}>
          <ScoreOrb isProcessing={true} />
          <h2 style={{ fontSize: "22px", fontWeight: "600", marginTop: "24px", color: "var(--text-main)" }}>
            Reading your video...
          </h2>
          <p style={{ color: "var(--text-muted)", fontSize: "15px", marginTop: "8px" }}>
            Evaluating hook pacing, visual transitions, and audience retention
          </p>
        </div>
      )}

      {/* State 2: Completed Result */}
      {status === "COMPLETED" && analysis && (
        <div>
          {/* TAB A: Overview */}
          {activeTab === "overview" && (
            <div className="results-grid">
              {/* Left Column: Top Tip & Quick Action */}
              <div>
                <h3 style={{ fontSize: "20px", fontWeight: "600", marginBottom: "16px" }}>
                  Key Findings
                </h3>

                {topTip && (
                  <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-card)", borderLeft: "4px solid var(--accent)", borderRadius: "var(--radius-md)", padding: "20px", marginBottom: "20px", boxShadow: "var(--shadow-sm)" }}>
                    <div style={{ fontSize: "13px", fontWeight: "600", textTransform: "uppercase", color: "var(--accent)", letterSpacing: "0.04em", marginBottom: "6px" }}>
                      Top tip &bull; {topTip.agent_role}
                    </div>
                    <p style={{ fontSize: "16px", color: "var(--text-main)", lineHeight: 1.5, margin: 0 }}>
                      {topTip.feedback_text}
                    </p>
                  </div>
                )}

                {/* Expandable "How your video measured up" Section */}
                <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-card)", borderRadius: "var(--radius-md)", marginBottom: "20px", overflow: "hidden", boxShadow: "var(--shadow-sm)" }}>
                  <button
                    type="button"
                    onClick={() => setShowBreakdown(!showBreakdown)}
                    style={{
                      width: "100%",
                      padding: "16px 20px",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      textAlign: "left"
                    }}
                    aria-expanded={showBreakdown}
                  >
                    <div>
                      <div style={{ fontWeight: "600", fontSize: "15px", color: "var(--text-main)" }}>
                        How your video measured up
                      </div>
                      <div style={{ fontSize: "13px", color: "var(--text-muted)", marginTop: "2px" }}>
                        Real physical measurements vs. platform targets
                      </div>
                    </div>
                    <span style={{ fontSize: "13px", fontWeight: "600", color: "var(--accent)" }}>
                      {showBreakdown ? "Hide ▲" : "Show details ▼"}
                    </span>
                  </button>

                  {showBreakdown && (
                    <div style={{ padding: "0 20px 20px", borderTop: "1px solid var(--border-card)" }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "14px", fontSize: "14px" }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", background: "var(--bg-subtle)", borderRadius: "var(--radius-sm)" }}>
                          <span><strong>Duration:</strong> {analysis.duration_seconds ? `${analysis.duration_seconds}s` : "Measured"}</span>
                          <span style={{ color: "var(--text-muted)", fontSize: "13px" }}>Target: 7s – 45s</span>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", background: "var(--bg-subtle)", borderRadius: "var(--radius-sm)" }}>
                          <span><strong>Format:</strong> {extractMetric(analysis.critiques, "Format Coach", "9:16 vertical")}</span>
                          <span style={{ color: "var(--text-muted)", fontSize: "13px" }}>Target: 9:16 vertical</span>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", background: "var(--bg-subtle)", borderRadius: "var(--radius-sm)" }}>
                          <span><strong>Hook Cuts (first 3s):</strong> {extractMetric(analysis.critiques, "Hook Doctor", "Measured cuts")}</span>
                          <span style={{ color: "var(--text-muted)", fontSize: "13px" }}>Target: &ge; 2 cuts</span>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", background: "var(--bg-subtle)", borderRadius: "var(--radius-sm)" }}>
                          <span><strong>Visual Motion:</strong> {extractMetric(analysis.critiques, "Motion Scout", "Visual dynamics")}</span>
                          <span style={{ color: "var(--text-muted)", fontSize: "13px" }}>Target: Energetic (&ge; 8.0)</span>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", background: "var(--bg-subtle)", borderRadius: "var(--radius-sm)" }}>
                          <span><strong>Audio Track:</strong> {extractMetric(analysis.critiques, "Audio Engineer", "Sound track")}</span>
                          <span style={{ color: "var(--text-muted)", fontSize: "13px" }}>Target: Clear (-14 to -24 dB)</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div style={{ background: "var(--bg-subtle)", border: "1px solid var(--border-card)", borderRadius: "var(--radius-md)", padding: "18px", marginBottom: "20px" }}>
                  <div style={{ fontWeight: "600", fontSize: "15px", marginBottom: "6px" }}>
                    Multi-Agent Critique Summary
                  </div>
                  <p style={{ fontSize: "14px", color: "var(--text-muted)", margin: 0, lineHeight: 1.5 }}>
                    {analysis.critiques?.length || 0} agents evaluated your video hook, persona alignment, and audio balance. Click the <strong>Feedback</strong> tab above to view full details.
                  </p>
                </div>

                <button
                  type="button"
                  className="btn-secondary-flat"
                  onClick={() => setActiveTab("feedback")}
                  style={{ width: "100%", justifyContent: "center" }}
                >
                  View all {analysis.critiques?.length || 0} critiques &rarr;
                </button>
              </div>

              {/* Right Column: Google-style Knowledge Panel with Score Orb */}
              <div className="knowledge-panel">
                <div style={{ fontSize: "13px", fontWeight: "600", textTransform: "uppercase", color: "var(--text-muted)", letterSpacing: "0.05em", marginBottom: "8px" }}>
                  Analysis Summary
                </div>

                <ScoreOrb score={analysis.virality_score} />

                <p style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "10px", marginBottom: "8px", textAlign: "center", lineHeight: 1.4 }}>
                  Estimated from your video&apos;s basics (hook, pace, format, audio). Not a prediction.
                </p>

                {verdict && (
                  <div className={`verdict-chip ${verdict.className}`}>
                    {verdict.label}
                  </div>
                )}

                <div style={{ borderTop: "1px solid var(--border-card)", marginTop: "20px", paddingTop: "16px", textAlign: "left" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px", marginBottom: "8px" }}>
                    <span style={{ color: "var(--text-muted)" }}>Audience fit</span>
                    {hasAudienceScore ? (
                      <span style={{ fontWeight: "600" }}>{fitPercentage}%</span>
                    ) : (
                      <span style={{ color: "var(--text-muted)", fontStyle: "italic", fontSize: "13px" }}>None chosen</span>
                    )}
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "14px" }}>
                    <span style={{ color: "var(--text-muted)" }}>Critiques</span>
                    <span style={{ fontWeight: "600" }}>{analysis.critiques?.length || 0} items</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB B: Feedback */}
          {activeTab === "feedback" && (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                <span style={{ color: "var(--text-muted)", fontSize: "14px" }}>
                  Showing {filteredCritiques.length} of {analysis.critiques?.length || 0} critiques
                </span>
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    style={{ background: "none", border: "none", color: "var(--accent)", fontSize: "13px", cursor: "pointer" }}
                  >
                    Clear filter
                  </button>
                )}
              </div>

              {filteredCritiques.length > 0 ? (
                filteredCritiques.map((critique) => (
                  <ResultCard key={critique.critique_id} critique={critique} />
                ))
              ) : (
                <div style={{ textAlign: "center", padding: "40px", border: "1px dashed var(--border-subtle)", borderRadius: "var(--radius-md)" }}>
                  <p style={{ color: "var(--text-muted)", fontSize: "15px", margin: 0 }}>
                    No feedback matches your search.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB C: Audience */}
          {activeTab === "audience" && (
            <div style={{ maxWidth: "600px" }}>
              <div style={{ background: "var(--bg-surface)", border: "1px solid var(--border-card)", borderRadius: "var(--radius-md)", padding: "24px", boxShadow: "var(--shadow-sm)" }}>
                <h3 style={{ fontSize: "18px", fontWeight: "600", marginBottom: "16px" }}>
                  Audience Alignment Fit
                </h3>

                {!hasAudienceScore ? (
                  <div style={{ padding: "16px 18px", background: "var(--bg-subtle)", borderRadius: "var(--radius-sm)", border: "1px dashed var(--border-subtle)" }}>
                    <p style={{ fontSize: "15px", color: "var(--text-muted)", lineHeight: 1.5, margin: 0 }}>
                      No target audience chosen. Pick one before upload to see audience fit.
                    </p>
                  </div>
                ) : (
                  <>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                      <span style={{ fontSize: "15px", color: "var(--text-main)" }}>Estimated Fit Score</span>
                      <span style={{ fontSize: "18px", fontWeight: "600", color: "var(--accent)" }}>{fitPercentage}%</span>
                    </div>

                    <div style={{ width: "100%", height: "12px", background: "var(--bg-input)", borderRadius: "var(--radius-full)", overflow: "hidden", marginBottom: "16px" }} role="progressbar" aria-valuenow={fitPercentage} aria-valuemin={0} aria-valuemax={100}>
                      <div style={{ width: `${fitPercentage}%`, height: "100%", background: "var(--accent-gradient)", borderRadius: "var(--radius-full)", transition: "width 0.4s ease" }} />
                    </div>

                    <p style={{ fontSize: "15px", color: "var(--text-muted)", lineHeight: 1.5, margin: 0 }}>
                      Your video demonstrates an estimated {fitPercentage}% demographic and tone alignment with your selected target audience persona.
                    </p>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
