"use client";

type ChangeSummaryProps = {
  summary: {
    total: number;
    added: number;
    removed: number;
    modified: number;
    unchanged: number;
    notMentioned: number;
    unclear: number;
  };
};

const TYPE_COLORS: Record<string, string> = {
  added: "#23945c",
  removed: "#d75b55",
  modified: "#dfa52a",
  unchanged: "#80686a",
  not_mentioned: "#a18e84",
  unclear: "#e05a55",
};

export function ChangeSummary({ summary }: ChangeSummaryProps) {
  const stats = [
    { key: "added", label: "Added", color: TYPE_COLORS.added },
    { key: "removed", label: "Removed", color: TYPE_COLORS.removed },
    { key: "modified", label: "Modified", color: TYPE_COLORS.modified },
    { key: "unchanged", label: "Unchanged", color: TYPE_COLORS.unchanged },
    { key: "notMentioned", label: "Not Mentioned", color: TYPE_COLORS.not_mentioned },
    { key: "unclear", label: "Unclear", color: TYPE_COLORS.unclear },
  ];

  return (
    <div className="br-panel">
      <div className="br-panel-heading">
        <div className="br-panel-icon">
          <span>📊</span>
        </div>
        <div>
          <h3>Change Analysis Summary</h3>
          <p>Scope changes detected between baseline and new request.</p>
        </div>
      </div>

      <div className="br-summary-stats">
        <div className="br-summary-total">
          <strong>{summary.total}</strong>
          <span>Total Changes</span>
        </div>
        {stats.map((stat) => {
          const value = summary[stat.key as keyof typeof summary];
          return (
            <div
              key={stat.key}
              className="br-summary-stat"
              style={{ borderLeft: `4px solid ${stat.color}` }}
            >
              <strong style={{ color: stat.color }}>{value}</strong>
              <span>{stat.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
