// Plain-English description: Video analysis result page with a hero 3D score orb, progressive disclosure breakdown, and accessible collapsible critique cards.

import { useState, useEffect } from "react";
import { useRouter } from "next/router";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export default function ResultPage() {
  const router = useRouter();
  const { id } = router.query;

  const [analysis, setAnalysis] = useState(null);
  const [status, setStatus] = useState("PROCESSING");
  const [error, setError] = useState("");
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [expandedCritiques, setExpandedCritiques] = useState({});

  useEffect(() => {
    if (!id) return;

    const token = typeof window !== "undefined" ? sessionStorage.getItem("vibecheck_token") : null;
    if (!token) {
      router.replace("/login");
      return;
    }

    let isSubscribed = true;

    const fetchAnalysis = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/v1/analysis/${id}`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (response.status === 403) {
          setError("We couldn't open this video analysis because it belongs to another account.");
          return;
        }

        if (response.status === 404) {
          setError("We couldn't find this video analysis.");
          return;
        }

        const data = await response.json();

        if (isSubscribed) {
          if (data.status === "COMPLETED") {
            setAnalysis(data);
            setStatus("COMPLETED");
          } else {
            setStatus("PROCESSING");
          }
        }
      } catch (err) {
        if (isSubscribed) {
          setError(err.message || "We encountered an issue checking the analysis.");
        }
      }
    };

    fetchAnalysis();

    // Poll every 3 seconds until completed
    const intervalId = setInterval(() => {
      if (status !== "COMPLETED") {
        fetchAnalysis();
      }
    }, 3000);

    return () => {
      isSubscribed = false;
      clearInterval(intervalId);
    };
  }, [id, status, router]);

  // Map classification to friendly wording
  const getFriendlyVerdict = (classification, score) => {
    if (classification === "VIRAL" || score >= 70) {
      return { label: "High potential", className: "verdict-viral" };
    }
    if (classification === "AVERAGE" || (score >= 40 && score < 70)) {
      return { label: "Solid start", className: "verdict-average" };
    }
    return { label: "Needs work", className: "verdict-low" };
  };

  // Find the top tip (first CRITICAL critique, or first critique)
  const getTopTip = (critiques) => {
    if (!critiques || critiques.length === 0) return null;
    const criticalCritique = critiques.find((c) => c.priority === "CRITICAL");
    return criticalCritique || critiques[0];
  };

  const toggleCritique = (critiqueId) => {
    setExpandedCritiques((prev) => ({
      ...prev,
      [critiqueId]: !prev[critiqueId],
    }));
  };

  const verdict = analysis ? getFriendlyVerdict(analysis.classification, analysis.virality_score) : null;
  const topTip = analysis ? getTopTip(analysis.critiques) : null;
  const fitPercentage = analysis ? Math.round(Number(analysis.audience_fit_score || 0) * 100) : 0;

  return (
    <div className="card-3d" style={{ textAlign: "center" }}>
      <span className="brand-mark">VibeCheck</span>

      {error && (
        <div className="alert-polite" role="alert">
          {error}
        </div>
      )}

      {/* STATE A: Processing / Loading */}
      {status === "PROCESSING" && !error && (
        <div className="orb-container" style={{ padding: "20px 0" }}>
          <div className="processing-orb" aria-hidden="true">
            ✨
          </div>
          <h2 style={{ fontSize: "20px", fontWeight: "600", marginTop: "24px", color: "var(--text-main)" }}>
            Reading your video...
          </h2>
          <p style={{ fontSize: "14px", color: "var(--text-muted)", marginTop: "6px" }}>
            Analyzing hook, pacing, and audience engagement
          </p>
        </div>
      )}

      {/* STATE B: Completed Result */}
      {status === "COMPLETED" && analysis && (
        <div>
          {/* Single Hero Element: Score Orb */}
          <div className="orb-container">
            <div className="score-orb" aria-label={`Viral potential score: ${analysis.virality_score} out of 100`}>
              <div className="score-number">{analysis.virality_score}</div>
              <div className="score-label">Viral potential</div>
            </div>

            {/* Friendly verdict pill */}
            {verdict && (
              <div className={`verdict-badge ${verdict.className}`}>
                {verdict.label}
              </div>
            )}
          </div>

          {/* Top Tip Card */}
          {topTip && (
            <div className="top-tip-card">
              <div className="top-tip-header">
                <span aria-hidden="true">💡</span>
                <span>Top tip &bull; {topTip.agent_role}</span>
              </div>
              <p className="top-tip-text">{topTip.feedback_text}</p>
            </div>
          )}

          {/* Single primary action to expand details */}
          <div style={{ marginBottom: "20px" }}>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setShowBreakdown(!showBreakdown)}
              aria-expanded={showBreakdown}
              aria-controls="breakdown-details"
              style={{ width: "100%", padding: "14px" }}
            >
              <span>{showBreakdown ? "▾ Hide breakdown" : "▸ See the full breakdown"}</span>
            </button>
          </div>

          {/* Collapsible Breakdown Details */}
          {showBreakdown && (
            <div id="breakdown-details" style={{ textAlign: "left", marginBottom: "24px" }}>
              {/* Section 1: Audience Fit */}
              <div className="fit-container">
                <div className="fit-label-row">
                  <span style={{ color: "var(--text-main)" }}>Audience fit</span>
                  <span style={{ color: "var(--accent-start)" }}>{fitPercentage}%</span>
                </div>
                <div className="fit-bar-bg" role="progressbar" aria-valuenow={fitPercentage} aria-valuemin={0} aria-valuemax={100}>
                  <div className="fit-bar-fill" style={{ width: `${fitPercentage}%` }} />
                </div>
              </div>

              {/* Section 2: Feedback Critiques */}
              <div style={{ marginTop: "16px" }}>
                <div style={{ fontSize: "14px", fontWeight: "600", color: "var(--text-muted)", marginBottom: "10px" }}>
                  Feedback
                </div>

                {analysis.critiques && analysis.critiques.map((critique) => {
                  const isExpanded = !!expandedCritiques[critique.critique_id];
                  const dotClass =
                    critique.priority === "CRITICAL"
                      ? "priority-critical"
                      : critique.priority === "MEDIUM"
                      ? "priority-medium"
                      : "priority-info";

                  return (
                    <div key={critique.critique_id} className="critique-item">
                      <button
                        type="button"
                        className="critique-row-header"
                        onClick={() => toggleCritique(critique.critique_id)}
                        aria-expanded={isExpanded}
                      >
                        <div className="critique-row-left">
                          <span className={`priority-dot ${dotClass}`} aria-hidden="true" />
                          <span>{critique.agent_role}</span>
                        </div>
                        <span style={{ color: "var(--text-light)", fontSize: "12px" }}>
                          {isExpanded ? "▾" : "▸"}
                        </span>
                      </button>

                      {isExpanded && (
                        <div className="critique-row-body">
                          {critique.timestamp_marker !== null && (
                            <div className="critique-marker">
                              At second {critique.timestamp_marker}
                            </div>
                          )}
                          <p>{critique.feedback_text}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Friendly Back Navigation */}
          <div style={{ marginTop: "16px" }}>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => router.push("/upload")}
              style={{ width: "100%" }}
            >
              Check another video
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
