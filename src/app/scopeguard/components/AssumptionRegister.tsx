"use client";

import { useState } from "react";

type AssumptionRegisterProps = {
  assumptions: Array<{
    id: string;
    assumptionText: string;
    supportingEvidence?: string | null;
    reasonForClassification?: string | null;
    relatedRequirementId?: string | null;
    status: string;
    resolutionNotes?: string | null;
    createdAt: Date;
    updatedAt: Date;
  }>;
  onAdd?: (data: {
    assumptionText: string;
    supportingEvidence?: string;
    reasonForClassification?: string;
  }) => Promise<void>;
  onUpdate: (id: string, data: Partial<{
    assumptionText: string;
    supportingEvidence?: string;
    reasonForClassification?: string;
    relatedRequirementId?: string;
    status: string;
    resolutionNotes?: string;
  }>) => void;
  loading?: boolean;
};

type HistoryRecord = {
  id: string;
  previousStatus?: string | null;
  newStatus?: string | null;
  previousAssumptionText?: string | null;
  newAssumptionText?: string | null;
  previousResolutionNotes?: string | null;
  newResolutionNotes?: string | null;
  changeReason?: string | null;
  changedBy?: string | null;
  createdAt: Date;
};

const STATUS_COLORS: Record<string, string> = {
  open: "#dfa52a",
  confirmed: "#23945c",
  rejected: "#d75b55",
  superseded: "#80686a",
};

export function AssumptionRegister({
  assumptions,
  onAdd,
  onUpdate,
  loading = false,
}: AssumptionRegisterProps) {
  const [adding, setAdding] = useState(false);
  const [newAssumption, setNewAssumption] = useState("");
  const [newEvidence, setNewEvidence] = useState("");
  const [newReason, setNewReason] = useState("");
  const [addError, setAddError] = useState("");
  const [addSubmitting, setAddSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [editStatus, setEditStatus] = useState("");
  const [editEvidence, setEditEvidence] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [viewingHistoryId, setViewingHistoryId] = useState<string | null>(null);
  const [historyRecords, setHistoryRecords] = useState<HistoryRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");

  const STATUS_OPTIONS = [
    { value: "open", label: "Open" },
    { value: "confirmed", label: "Confirmed" },
    { value: "rejected", label: "Rejected" },
    { value: "superseded", label: "Superseded" },
  ];

  async function fetchAssumptionHistory(assumptionId: string) {
    setHistoryLoading(true);
    setHistoryError("");
    try {
      const response = await fetch(`/api/assumptions/${assumptionId}/history`);
      if (!response.ok) {
        throw new Error("Failed to load history.");
      }
      const data = await response.json();
      if (data.success) {
        setHistoryRecords(data.data);
      }
    } catch (error) {
      setHistoryError(error instanceof Error ? error.message : "Failed to load history.");
    } finally {
      setHistoryLoading(false);
    }
  }

  async function handleAdd() {
    setAddError("");
    if (!newAssumption.trim()) {
      setAddError("Please enter an assumption.");
      return;
    }

    if (!onAdd) {
      setAddError("Unable to save assumption right now.");
      return;
    }

    setAddSubmitting(true);
    try {
      await onAdd({
        assumptionText: newAssumption.trim(),
        supportingEvidence: newEvidence.trim() || undefined,
        reasonForClassification: newReason.trim() || undefined,
      });
      setAdding(false);
      setNewAssumption("");
      setNewEvidence("");
      setNewReason("");
    } catch (error) {
      setAddError(
        error instanceof Error ? error.message : "Failed to add assumption."
      );
    } finally {
      setAddSubmitting(false);
    }
  }

  function handleConfirm(id: string) {
    onUpdate(id, { status: "confirmed", resolutionNotes: "Confirmed by user." });
  }

  function handleReject(id: string) {
    onUpdate(id, { status: "rejected", resolutionNotes: "Rejected by user." });
  }

  function handleSupersede(id: string) {
    onUpdate(id, { status: "superseded", resolutionNotes: "Superseded by newer assumption." });
  }

  function closeHistory() {
    setViewingHistoryId(null);
    setHistoryRecords([]);
    setHistoryError("");
  }

  if (viewingHistoryId) {
    return (
      <div className="br-panel br-history-panel">
        <div className="br-panel-heading">
          <div className="br-panel-icon">
            <span>📜</span>
          </div>
          <div>
            <h3>Assumption History</h3>
            <p>Change history for this assumption.</p>
          </div>
        </div>

        <button
          type="button"
          className="br-back-btn"
          onClick={closeHistory}
        >
          ← Back to Register
        </button>

        {historyLoading && (
          <div className="br-loading-state">
            <span>Loading history...</span>
          </div>
        )}

        {historyError && (
          <div className="br-error-message">{historyError}</div>
        )}

        {!historyLoading && !historyError && historyRecords.length === 0 && (
          <div className="br-empty-state">
            <span>📜</span>
            <p>No history recorded for this assumption yet.</p>
          </div>
        )}

        {!historyLoading && !historyError && historyRecords.length > 0 && (
          <div className="br-history-timeline">
            {historyRecords.map((record) => (
              <div
                key={record.id}
                className="br-history-timeline-item"
              >
                <div className="br-history-event">
                  <div className="br-history-event-meta">
                    <span className="br-history-event-date">
                      {new Date(record.createdAt).toLocaleString()}
                    </span>
                    {record.changedBy && (
                      <span className="br-history-event-by">
                        by {record.changedBy}
                      </span>
                    )}
                  </div>
                  <div className="br-history-event-reason">
                    {record.changeReason}
                  </div>
                  <div className="br-history-field-changes">
                    {(record.previousStatus !== undefined || record.newStatus !== undefined) && (
                      <div className="br-history-field-change">
                        <span className="br-history-field-label">Status</span>
                        <span className="br-history-field-arrow">→</span>
                        <span className="br-history-field-prev">
                          {record.previousStatus ?? "—"}
                        </span>
                        <span className="br-history-field-new">
                          {record.newStatus ?? "—"}
                        </span>
                      </div>
                    )}
                    {(record.previousAssumptionText !== undefined || record.newAssumptionText !== undefined) && (
                      <div className="br-history-field-change">
                        <span className="br-history-field-label">Text</span>
                        <span className="br-history-field-arrow">→</span>
                        <span className="br-history-field-prev">
                          {record.previousAssumptionText ?? "—"}
                        </span>
                        <span className="br-history-field-new">
                          {record.newAssumptionText ?? "—"}
                        </span>
                      </div>
                    )}
                    {(record.previousResolutionNotes !== undefined || record.newResolutionNotes !== undefined) && (
                      <div className="br-history-field-change">
                        <span className="br-history-field-label">Resolution Notes</span>
                        <span className="br-history-field-arrow">→</span>
                        <span className="br-history-field-prev">
                          {record.previousResolutionNotes ?? "—"}
                        </span>
                        <span className="br-history-field-new">
                          {record.newResolutionNotes ?? "—"}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const counts = {
    all: assumptions.length,
    open: assumptions.filter((a) => a.status === "open").length,
    confirmed: assumptions.filter((a) => a.status === "confirmed").length,
    rejected: assumptions.filter((a) => a.status === "rejected").length,
    superseded: assumptions.filter((a) => a.status === "superseded").length,
  };

  const filteredAssumptions =
    statusFilter === "all"
      ? assumptions
      : assumptions.filter((a) => a.status === statusFilter);

  return (
    <div className="br-panel br-assumption-panel">
      <div className="br-assumption-topbar">
        <div className="br-panel-heading" style={{ marginBottom: 0 }}>
          <div className="br-panel-icon">
            <span>📌</span>
          </div>
          <div>
            <h3>Assumption Register</h3>
            <p>Track, verify, and resolve project assumptions with full audit history.</p>
          </div>
        </div>

        {!adding && (
          <button
            type="button"
            className="br-btn-primary"
            onClick={() => setAdding(true)}
            disabled={loading}
          >
            + Add Assumption
          </button>
        )}
      </div>

      <div className="br-assumption-filter-bar" role="tablist" aria-label="Filter assumptions by status">
        {(
          [
            { key: "all", label: "All" },
            { key: "open", label: "Open" },
            { key: "confirmed", label: "Confirmed" },
            { key: "rejected", label: "Rejected" },
            { key: "superseded", label: "Superseded" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={statusFilter === tab.key}
            className={`br-assumption-filter-pill ${statusFilter === tab.key ? "active" : ""}`}
            onClick={() => setStatusFilter(tab.key)}
          >
            <span>{tab.label}</span>
            <span className="br-assumption-filter-count">{counts[tab.key]}</span>
          </button>
        ))}
      </div>

      {adding && (
        <div className="br-assumption-add">
          <div className="br-assumption-form-field">
            <label className="br-label">ASSUMPTION STATEMENT *</label>
            <textarea
              className="br-modal-input br-modal-textarea"
              value={newAssumption}
              onChange={(e) => setNewAssumption(e.target.value)}
              placeholder="e.g., Client will provide product catalog CSV before Sprint 2..."
              rows={3}
              disabled={addSubmitting || loading}
            />
          </div>
          <div className="br-assumption-form-grid">
            <div className="br-assumption-form-field">
              <label className="br-label">SUPPORTING EVIDENCE (OPTIONAL)</label>
              <input
                className="br-modal-input"
                value={newEvidence}
                onChange={(e) => setNewEvidence(e.target.value)}
                placeholder="Quote or reference from client message"
                disabled={addSubmitting || loading}
              />
            </div>
            <div className="br-assumption-form-field">
              <label className="br-label">CLASSIFICATION REASON (OPTIONAL)</label>
              <input
                className="br-modal-input"
                value={newReason}
                onChange={(e) => setNewReason(e.target.value)}
                placeholder="Why this is an unconfirmed assumption"
                disabled={addSubmitting || loading}
              />
            </div>
          </div>
          {addError && <div className="br-error-message">{addError}</div>}
          <div className="br-assumption-form-actions">
            <button
              type="button"
              className="br-outline-btn"
              onClick={() => {
                setAdding(false);
                setAddError("");
              }}
              disabled={addSubmitting}
            >
              Cancel
            </button>
            <button
              type="button"
              className="br-btn-primary"
              onClick={handleAdd}
              disabled={loading || addSubmitting || !newAssumption.trim()}
            >
              {addSubmitting ? "Saving..." : "Save Assumption"}
            </button>
          </div>
        </div>
      )}

      <div className="br-assumption-list">
        {filteredAssumptions.length === 0 ? (
          <div className="br-empty-state">
            <span>📌</span>
            <p>
              {assumptions.length === 0
                ? "No assumptions tracked yet. Add one above or run a scope comparison."
                : `No ${statusFilter} assumptions found.`}
            </p>
          </div>
        ) : (
          filteredAssumptions.map((assumption) => {
            const isEditing = editingId === assumption.id;
            const statusColor = STATUS_COLORS[assumption.status] || "#80686a";

            return (
              <div
                key={assumption.id}
                className="br-assumption-item"
              >
                {isEditing ? (
                  <div className="br-assumption-edit">
                    <div className="br-assumption-form-field">
                      <label className="br-label">ASSUMPTION TEXT</label>
                      <textarea
                        className="br-modal-input br-modal-textarea"
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        rows={2}
                      />
                    </div>
                    <div className="br-assumption-form-grid">
                      <div className="br-assumption-form-field">
                        <label className="br-label">STATUS</label>
                        <select
                          className="br-modal-input"
                          value={editStatus}
                          onChange={(e) => setEditStatus(e.target.value)}
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="br-assumption-form-field">
                        <label className="br-label">SUPPORTING EVIDENCE</label>
                        <input
                          className="br-modal-input"
                          value={editEvidence}
                          onChange={(e) => setEditEvidence(e.target.value)}
                          placeholder="Optional supporting evidence"
                        />
                      </div>
                    </div>
                    <div className="br-assumption-form-field">
                      <label className="br-label">RESOLUTION NOTES</label>
                      <input
                        className="br-modal-input"
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        placeholder="Decision context or client confirmation notes"
                      />
                    </div>
                    <div className="br-assumption-form-actions">
                      <button
                        type="button"
                        className="br-outline-btn"
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="br-btn-primary"
                        disabled={!editText.trim()}
                        onClick={() => {
                          onUpdate(assumption.id, {
                            assumptionText: editText.trim(),
                            status: editStatus,
                            supportingEvidence: editEvidence.trim() || undefined,
                            resolutionNotes: editNotes.trim() || undefined,
                          });
                          setEditingId(null);
                        }}
                      >
                        Save Changes
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="br-assumption-view">
                    <div className="br-assumption-header-row">
                      <span
                        className="br-assumption-status"
                        style={{ background: `${statusColor}1f`, color: statusColor }}
                      >
                        {assumption.status}
                      </span>
                      {assumption.relatedRequirementId && (
                        <span className="br-change-id">
                          {assumption.relatedRequirementId}
                        </span>
                      )}
                      <span className="br-assumption-date">
                        {new Date(assumption.createdAt).toLocaleDateString()}
                      </span>
                    </div>

                    <div className="br-assumption-text">
                      {assumption.assumptionText}
                    </div>

                    {assumption.supportingEvidence && (
                      <div className="br-assumption-evidence">
                        <span className="br-assumption-label">Evidence:</span>{" "}
                        {assumption.supportingEvidence}
                      </div>
                    )}

                    {assumption.reasonForClassification && (
                      <div className="br-assumption-evidence">
                        <span className="br-assumption-label">Reason:</span>{" "}
                        {assumption.reasonForClassification}
                      </div>
                    )}

                    {assumption.resolutionNotes && (
                      <div className="br-assumption-resolution">
                        <span className="br-assumption-label">Resolution:</span>{" "}
                        {assumption.resolutionNotes}
                      </div>
                    )}

                    <div className="br-assumption-actions">
                      <button
                        type="button"
                        className="br-assumption-btn br-assumption-btn-confirm"
                        onClick={() => handleConfirm(assumption.id)}
                        disabled={loading || assumption.status === "confirmed"}
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        className="br-assumption-btn br-assumption-btn-reject"
                        onClick={() => handleReject(assumption.id)}
                        disabled={loading || assumption.status === "rejected"}
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        className="br-assumption-btn"
                        onClick={() => handleSupersede(assumption.id)}
                        disabled={loading || assumption.status === "superseded"}
                      >
                        Supersede
                      </button>
                      <button
                        type="button"
                        className="br-assumption-btn br-assumption-btn-edit"
                        onClick={() => {
                          setEditText(assumption.assumptionText);
                          setEditStatus(assumption.status);
                          setEditEvidence(assumption.supportingEvidence ?? "");
                          setEditNotes(assumption.resolutionNotes ?? "");
                          setEditingId(assumption.id);
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="br-assumption-btn br-assumption-btn-history"
                        onClick={() => {
                          setViewingHistoryId(assumption.id);
                          fetchAssumptionHistory(assumption.id);
                        }}
                      >
                        History
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
