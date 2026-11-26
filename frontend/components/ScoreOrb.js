// Plain-English description: Hero 3D gradient score orb component featuring radial lighting depth, glossy highlights, glowing ambient shadow ring, and gentle entrance animation.

export default function ScoreOrb({ score, isProcessing = false }) {
  if (isProcessing) {
    return (
      <div className="score-orb-container">
        <div className="processing-orb-hero" aria-label="Reading your video">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
          </svg>
        </div>
      </div>
    );
  }

  return (
    <div className="score-orb-container">
      <div
        className="score-orb-hero"
        aria-label={`Viral potential score: ${score} out of 100`}
      >
        <div className="score-val">{score}</div>
        <div className="score-lbl">Viral potential</div>
      </div>
    </div>
  );
}
