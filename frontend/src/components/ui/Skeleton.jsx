import React from "react";

const SKELETON_VARIANTS = [
  { authorWidth: "132px", hasBadge: false, lines: ["82%", "54%"] },
  { authorWidth: "108px", hasBadge: true, lines: ["64%"] },
  { authorWidth: "148px", hasBadge: false, lines: ["90%", "76%", "38%"] },
  { authorWidth: "118px", hasBadge: false, lines: ["72%", "42%"] },
  { authorWidth: "126px", hasBadge: true, lines: ["86%", "61%"] },
];

export function MessageSkeleton({ variant = SKELETON_VARIANTS[0] }) {
  return (
    <div className="skeleton-group" aria-busy="true" aria-label="Loading messages">
      <div className="skeleton skeleton-avatar" />
      <div className="skeleton-lines">
        <div className="skeleton-header">
          <div className="skeleton skeleton-author" style={{ width: variant.authorWidth }} />
          {variant.hasBadge && <div className="skeleton skeleton-badge" />}
          <div className="skeleton skeleton-time" />
        </div>
        {variant.lines.map((width, idx) => (
          <div key={idx} className="skeleton skeleton-line" style={{ width }} />
        ))}
      </div>
    </div>
  );
}

export function MessageStreamSkeleton({ count = 5 }) {
  return (
    <div
      className="messages-scroll-area skeleton-stream"
      style={{ overflow: "hidden" }}
      aria-busy="true"
      aria-label="Loading channel messages"
    >
      <div className="skeleton-intro-card">
        <div className="skeleton skeleton-intro-icon" />
        <div className="skeleton-intro-copy">
          <div className="skeleton skeleton-intro-title" />
          <div className="skeleton skeleton-intro-desc" />
        </div>
      </div>

      <div className="skeleton-date-divider">
        <span className="skeleton skeleton-date-pill" />
      </div>

      {Array.from({ length: count }).map((_, index) => (
        <MessageSkeleton
          key={index}
          variant={SKELETON_VARIANTS[index % SKELETON_VARIANTS.length]}
        />
      ))}
    </div>
  );
}
