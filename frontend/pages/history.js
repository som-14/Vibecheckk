// Plain-English description: History page displaying past video virality checks stored in browser local storage, with clear-history capability.

import { useState, useEffect } from "react";
import { useRouter } from "next/router";

export default function HistoryPage() {
  const router = useRouter();
  const [history, setHistory] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    // Check authentication
    const token = typeof window !== "undefined" ? sessionStorage.getItem("vibecheck_token") : null;
    if (!token) {
      router.replace("/login");
      return;
    }

    if (typeof window !== "undefined") {
      try {
        const stored = JSON.parse(localStorage.getItem("vibecheck_history") || "[]");
        setHistory(stored);
      } catch (e) {
        console.error("Failed to read history:", e);
      }
      setIsLoaded(true);
    }
  }, [router]);

  const handleClearHistory = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("vibecheck_history");
      setHistory([]);
    }
  };

  const getVerdictStyle = (score) => {
    if (score >= 70) return { bg: "rgba(34, 197, 94, 0.12)", color: "#15803d" };
    if (score >= 40) return { bg: "rgba(99, 102, 241, 0.12)", color: "#4338ca" };
    return { bg: "rgba(245, 158, 11, 0.12)", color: "#b45309" };
  };

  if (!isLoaded) return null;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px" }}>
        <div>
          <h2 style={{ fontSize: "24px", fontWeight: "600", color: "var(--text-main)", margin: 0 }}>
            My checks
          </h2>
          <p style={{ color: "var(--text-muted)", fontSize: "14px", marginTop: "4px" }}>
            Past video virality scores saved in your browser
          </p>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={handleClearHistory}
            style={{ background: "none", border: "none", color: "#ef4444", fontSize: "14px", cursor: "pointer", textDecoration: "underline" }}
          >
            Clear history
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div style={{ textAlign: "center", padding: "64px 20px", border: "1px dashed var(--border-subtle)", borderRadius: "var(--radius-lg)", background: "var(--bg-surface)" }}>
          <div style={{ fontSize: "36px", marginBottom: "12px" }}>📹</div>
          <h3 style={{ fontSize: "18px", fontWeight: "600", marginBottom: "8px" }}>
            No checks yet. Upload a video to get started.
          </h3>
          <p style={{ color: "var(--text-muted)", fontSize: "15px", marginBottom: "24px" }}>
            Test your video hook and pacing to see your score and actionable feedback.
          </p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => router.push("/")}
          >
            Upload a video
          </button>
        </div>
      ) : (
        <div>
          {history.map((item) => {
            const vStyle = getVerdictStyle(item.score);
            return (
              <div
                key={item.video_id}
                className="history-row"
                onClick={() => router.push(`/result/${item.video_id}`)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    router.push(`/result/${item.video_id}`);
                  }
                }}
              >
                <div>
                  <div style={{ fontWeight: "600", fontSize: "16px", color: "var(--text-main)", marginBottom: "4px" }}>
                    {item.file_name}
                  </div>
                  <div style={{ fontSize: "13px", color: "var(--text-subtle)" }}>
                    Analyzed on {item.date}
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <span
                    style={{
                      padding: "4px 10px",
                      borderRadius: "var(--radius-full)",
                      fontSize: "13px",
                      fontWeight: "600",
                      background: vStyle.bg,
                      color: vStyle.color,
                    }}
                  >
                    {item.verdict}
                  </span>

                  <span
                    style={{
                      width: "40px",
                      height: "40px",
                      borderRadius: "50%",
                      background: "var(--accent-gradient)",
                      color: "#ffffff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: "600",
                      fontSize: "14px",
                    }}
                  >
                    {item.score}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
