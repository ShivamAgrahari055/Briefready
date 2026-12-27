"use client";

import { ChangeCard } from "@/app/scopeguard/components/ChangeCard";

type ChangeReviewPanelProps = {
  changes: Array<{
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
  }>;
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

export function ChangeReviewPanel({ changes, onReview }: ChangeReviewPanelProps) {
  const grouped = changes.reduce(
    (acc, change) => {
      const type = change.changeType;
      if (!acc[type]) acc[type] = [];
      acc[type].push(change);
      return acc;
    },
    {} as Record<string, typeof changes>
  );

  const typeOrder = [
    "added",
    "removed",
    "modified",
    "unchanged",
    "not_mentioned",
    "unclear",
  ];

  return (
    <div className="br-change-review-panel">
      {typeOrder.map((type) => {
        const typeChanges = grouped[type] ?? [];
        if (typeChanges.length === 0) return null;

        return (
          <section key={type} className="br-change-type-section">
            <div className="br-change-type-header">
              <h3>{TYPE_LABELS[type]} ({typeChanges.length})</h3>
              <span className="br-change-type-count">{typeChanges.length}</span>
            </div>

            <div className="br-change-cards-grid">
              {typeChanges.map((change) => (
                <ChangeCard
                  key={change.changeId}
                  change={change}
                  onReview={onReview}
                />
              ))}
            </div>
          </section>
        );
      })}

      {changes.length === 0 && (
        <div className="br-empty-state">
          <span>📋</span>
          <p>No changes detected. The new request matches the baseline.</p>
        </div>
      )}
    </div>
  );
}
