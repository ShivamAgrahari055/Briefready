"use client";

import { useState } from "react";

type ChangeCardProps = {
  change: {
    id?: string;
    changeId: string;
    changeType: string;
    baselineRequirementId?: string | null;
    oldWording?: string | null;
    newWording?: string | null;
    supportingEvidence: string;
    explanation: string;
    confidenceScore: number;
    relatedRequirements: string[];
    affectedDeliverables: string[];
    potentialImpacts: string[];
    clarificationQuestion?: string | null;
    reviewStatus: string;
  };
  onReview: (changeId: string, status: string, notes?: string) => Promise<void> | void;
};

const TYPE_LABELS: Record<string, string> = {
  added: "Added",
  removed: "Removed",
  modified: "Modified",
  unchanged: "Unchanged",
  not_mentioned: "Not Mentioned",
  unclear: "Unclear",
};

const TYPE_COLORS: Record<string, string> = {
  added: "#23945c",
  removed: "#d75b55",
  modified: "#dfa52a",
  unchanged: "#80686a",
  not_mentioned: "#a18e84",
  unclear: "#e05a55",
};

const STATUS_COLORS: Record<string, string> = {
  pending: "#dfa52a",
  accepted: "#23945c",
  rejected: "#d75b55",
  needs_clarification: "#e05a55",
};

export function ChangeCard({ change, onReview }: ChangeCardProps) {
  const [reviewing, setReviewing] = useState(false);

  const reviewStatus = change.reviewStatus || "pending";
  const typeColor = TYPE_COLORS[change.changeType] || "#80686a";
  const statusColor = STATUS_COLORS[reviewStatus] || "#dfa52a";

  async function handleReview(status: string) {
    if (reviewing || status === reviewStatus) return;
    setReviewing(true);
    try {
      await onReview(change.id ?? change.changeId, status);
    } finally {
      setReviewing(false);
    }
  }

  return (
    <div className="br-change-card">
      <div className="br-change-header">
        <span className="br-change-type" style={{ color: typeColor }}>
          {TYPE_LABELS[change.changeType] || change.changeType}
        </span>
        <span className="br-change-id">{change.changeId}</span>
        <span
          className="br-change-status"
          style={{ background: `${statusColor}20`, color: statusColor }}
        >
          {reviewStatus.replace("_", " ")}
        </span>
      </div>

      {change.baselineRequirementId && (
        <div className="br-change-meta">
          <span className="br-change-meta-label">Baseline Req ID:</span>
          <span className="br-change-meta-value">{change.baselineRequirementId}</span>
        </div>
      )}

      {change.oldWording && (
        <div className="br-change-wording">
          <div className="br-change-wording-label">Original Wording</div>
          <div className="br-change-wording-text old">{change.oldWording}</div>
        </div>
      )}

      {change.newWording && (
        <div className="br-change-wording">
          <div className="br-change-wording-label">New Wording</div>
          <div className="br-change-wording-text new">{change.newWording}</div>
        </div>
      )}

      <div className="br-change-evidence">
        <div className="br-change-section-label">Supporting Evidence</div>
        <div className="br-change-evidence-text">{change.supportingEvidence}</div>
      </div>

      <div className="br-change-explanation">
        <div className="br-change-section-label">Explanation</div>
        <div className="br-change-explanation-text">{change.explanation}</div>
      </div>

      {change.clarificationQuestion && (
        <div className="br-change-clarification">
          <div className="br-change-section-label">Clarification Question</div>
          <div className="br-change-clarification-text">{change.clarificationQuestion}</div>
        </div>
      )}

      {change.affectedDeliverables.length > 0 && (
        <div className="br-change-deliverables">
          <div className="br-change-section-label">Affected Deliverables</div>
          <div className="br-change-tag-list">
            {change.affectedDeliverables.map((d, i) => (
              <span key={i} className="br-change-tag">{d}</span>
            ))}
          </div>
        </div>
      )}

      {change.potentialImpacts.length > 0 && (
        <div className="br-change-impacts">
          <div className="br-change-section-label">Potential Impacts</div>
          <ul className="br-change-impact-list">
            {change.potentialImpacts.map((impact, i) => (
              <li key={i} className="br-change-impact-item">{impact}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="br-change-confidence">
        <div className="br-change-section-label">Confidence</div>
        <div className="br-confidence-bar">
          <div
            className="br-confidence-fill"
            style={{
              width: `${change.confidenceScore * 100}%`,
              background: typeColor,
            }}
          />
        </div>
        <span className="br-confidence-value">
          {(change.confidenceScore * 100).toFixed(0)}%
        </span>
      </div>

      <div className="br-change-review-controls">
        <button
          type="button"
          className={`br-review-btn br-review-accept ${reviewStatus === "accepted" ? "is-selected" : ""}`}
          onClick={() => handleReview("accepted")}
          disabled={reviewing || reviewStatus === "accepted"}
        >
          {reviewStatus === "accepted" ? "Accepted" : "Accept"}
        </button>
        <button
          type="button"
          className={`br-review-btn br-review-reject ${reviewStatus === "rejected" ? "is-selected" : ""}`}
          onClick={() => handleReview("rejected")}
          disabled={reviewing || reviewStatus === "rejected"}
        >
          {reviewStatus === "rejected" ? "Rejected" : "Reject"}
        </button>
        <button
          type="button"
          className={`br-review-btn br-review-clarify ${reviewStatus === "needs_clarification" ? "is-selected" : ""}`}
          onClick={() => handleReview("needs_clarification")}
          disabled={reviewing || reviewStatus === "needs_clarification"}
        >
          {reviewStatus === "needs_clarification" ? "Clarification Flagged" : "Needs Clarification"}
        </button>
      </div>
    </div>
  );
}
