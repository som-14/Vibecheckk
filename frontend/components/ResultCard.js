// Plain-English description: Search-result-style critique card component displaying agent title, timestamp marker, priority dot, snippet preview, and expandable full feedback.

import { useState } from "react";

export default function ResultCard({ critique }) {
  const [expanded, setExpanded] = useState(false);

  const dotClass =
    critique.priority === "CRITICAL"
      ? "dot dot-critical"
      : critique.priority === "MEDIUM"
      ? "dot dot-medium"
      : "dot dot-info";

  return (
    <div
      className="result-card"
      onClick={() => setExpanded(!expanded)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          setExpanded(!expanded);
        }
      }}
      tabIndex={0}
      role="button"
      aria-expanded={expanded}
      aria-label={`Feedback from ${critique.agent_role}`}
    >
      <div className="result-card-title">
        <span>{critique.agent_role}</span>
        <span style={{ fontSize: "14px", color: "var(--text-muted)" }}>
          {expanded ? "▴" : "▾"}
        </span>
      </div>

      <div className="result-card-meta">
        <span className={dotClass} aria-hidden="true" />
        <span>{critique.priority} priority</span>
        {critique.timestamp_marker !== null && (
          <span>&bull; At second {critique.timestamp_marker}</span>
        )}
      </div>

      <div className="result-card-snippet">
        {expanded ? (
          <p>{critique.feedback_text}</p>
        ) : (
          <p style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
            {critique.feedback_text}
          </p>
        )}
      </div>
    </div>
  );
}
