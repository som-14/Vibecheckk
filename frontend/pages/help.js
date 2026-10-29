// Plain-English description: Help and FAQ page answering common questions about viral potential, supported video formats, processing timing, and simulated AI models.

import { useState } from "react";

export default function HelpPage() {
  const [openIndex, setOpenIndex] = useState(0); // Open first question by default

  const faqs = [
    {
      q: "What is viral potential?",
      a: "Viral potential is an estimated score from 0 to 100 that measures how effectively your video's visual hook, pacing, and emotional tone capture and retain audience attention."
    },
    {
      q: "What file types work?",
      a: "We accept MP4 short-form video files up to 50MB in size, with recommended video lengths between 3 and 180 seconds."
    },
    {
      q: "How long does it take?",
      a: "Analysis takes approximately 2 to 5 seconds to simulate multimodal machine learning evaluation in this student demonstration."
    },
    {
      q: "Is my video stored?",
      a: "In this student demo, video uploads are stored locally in the project workspace storage folder. All machine learning evaluations are simulated with mock models for demonstration purposes."
    }
  ];

  const toggleIndex = (i) => {
    setOpenIndex(openIndex === i ? null : i);
  };

  return (
    <div style={{ maxWidth: "680px", margin: "0 auto" }}>
      <div style={{ marginBottom: "28px" }}>
        <h2 style={{ fontSize: "26px", fontWeight: "600", color: "var(--text-main)", margin: 0 }}>
          Help & Frequently Asked Questions
        </h2>
        <p style={{ color: "var(--text-muted)", fontSize: "15px", marginTop: "6px" }}>
          Learn how VibeCheck analyzes short-form video content
        </p>
      </div>

      <div>
        {faqs.map((faq, idx) => {
          const isOpen = openIndex === idx;
          return (
            <div key={idx} className="faq-card">
              <button
                type="button"
                className="faq-header"
                onClick={() => toggleIndex(idx)}
                aria-expanded={isOpen}
              >
                <span>{faq.q}</span>
                <span style={{ color: "var(--text-muted)", fontSize: "14px" }}>
                  {isOpen ? "▴" : "▾"}
                </span>
              </button>

              {isOpen && (
                <div className="faq-body">
                  <p style={{ margin: 0 }}>{faq.a}</p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
