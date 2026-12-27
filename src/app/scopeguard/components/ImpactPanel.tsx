"use client";

type ImpactPanelProps = {
  changes: Array<{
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
};

export function ImpactPanel({ changes }: ImpactPanelProps) {
  const acceptedOrPending = changes.filter(
    (c) => c.reviewStatus === "accepted" || c.reviewStatus === "pending"
  );

  const allDeliverables = Array.from(
    new Set(acceptedOrPending.flatMap((c) => c.affectedDeliverables))
  );

  const allImpacts = Array.from(
    new Set(acceptedOrPending.flatMap((c) => c.potentialImpacts))
  );

  const allRelatedReqs = Array.from(
    new Set(acceptedOrPending.flatMap((c) => c.relatedRequirements))
  );

  const clarificationNeeded = changes.filter(
    (c) => c.reviewStatus === "needs_clarification" || c.changeType === "unclear"
  );

  return (
    <div className="br-panel">
      <div className="br-panel-heading">
        <div className="br-panel-icon">
          <span>⚠️</span>
        </div>
        <div>
          <h3>Impact Assessment</h3>
          <p>Potential project impacts from accepted and pending changes.</p>
        </div>
      </div>

      <div className="br-impact-grid">
        <div className="br-impact-card">
          <h4>Affected Deliverables</h4>
          <p className="br-impact-count">{allDeliverables.length}</p>
          <ul className="br-impact-list">
            {allDeliverables.map((d) => (
              <li key={d}>{d}</li>
            ))}
            {allDeliverables.length === 0 && (
              <li className="br-impact-empty">None identified</li>
            )}
          </ul>
        </div>

        <div className="br-impact-card">
          <h4>Related Requirements</h4>
          <p className="br-impact-count">{allRelatedReqs.length}</p>
          <ul className="br-impact-list">
            {allRelatedReqs.map((r) => (
              <li key={r}>{r}</li>
            ))}
            {allRelatedReqs.length === 0 && (
              <li className="br-impact-empty">None identified</li>
            )}
          </ul>
        </div>

        <div className="br-impact-card">
          <h4>Potential Impacts</h4>
          <p className="br-impact-count">{allImpacts.length}</p>
          <ul className="br-impact-list">
            {allImpacts.map((impact) => (
              <li key={impact}>{impact}</li>
            ))}
            {allImpacts.length === 0 && (
              <li className="br-impact-empty">None identified</li>
            )}
          </ul>
        </div>

        <div className="br-impact-card">
          <h4>Clarification Needed</h4>
          <p className="br-impact-count">{clarificationNeeded.length}</p>
          <ul className="br-impact-list">
            {clarificationNeeded.map((c) => (
              <li key={c.changeId}>
                {c.changeId}: {c.clarificationQuestion || "Needs client clarification"}
              </li>
            ))}
            {clarificationNeeded.length === 0 && (
              <li className="br-impact-empty">All clear</li>
            )}
          </ul>
        </div>
      </div>

      <div className="br-impact-note">
        <p>
          Impacts are AI-suggested and based on requirement relationships.
          Verify with project data before making cost or timeline decisions.
        </p>
      </div>
    </div>
  );
}
