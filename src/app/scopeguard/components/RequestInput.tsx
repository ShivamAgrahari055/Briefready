"use client";

import { useState } from "react";

type RequestInputProps = {
  onStart: (request: string, description?: string) => void;
  loading?: boolean;
  disabled?: boolean;
};

export function RequestInput({
  onStart,
  loading = false,
  disabled = false,
}: RequestInputProps) {
  const [request, setRequest] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");

  function handleStart() {
    setError("");

    if (!request || request.trim().length === 0) {
      setError("New client request cannot be empty.");
      return;
    }

    if (request.trim().length > 12000) {
      setError("Request exceeds 12,000 character limit.");
      return;
    }

    if (disabled || loading) return;

    onStart(request.trim(), description.trim() || undefined);
  }

  return (
    <div className="br-panel br-request-input-panel">
      <div className="br-panel-heading">
        <div className="br-panel-icon">
          <span>📝</span>
        </div>
        <div>
          <h3>New Client Request</h3>
          <p>Paste the revised client request for scope comparison.</p>
        </div>
      </div>

      <label htmlFor="scopeguard-request" className="br-label">
        CLIENT REQUEST
      </label>
      <textarea
        id="scopeguard-request"
        className="br-textarea"
        value={request}
        onChange={(e) => setRequest(e.target.value)}
        placeholder="Paste the new or revised client request here..."
        rows={8}
        disabled={disabled || loading}
      />
      <div className="br-char-count">
        {request.length} / 12000 characters
      </div>

      <label htmlFor="scopeguard-description" className="br-label">
        CHANGE DESCRIPTION (OPTIONAL)
      </label>
      <textarea
        id="scopeguard-description"
        className="br-textarea"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Briefly describe what changed (e.g., client removed payment feature)..."
        rows={3}
        disabled={disabled || loading}
      />

      {error && (
        <div className="br-error-message">{error}</div>
      )}

      <div className="br-request-actions">
        <button
          type="button"
          className="br-btn-primary"
          onClick={handleStart}
          disabled={disabled || loading || !request.trim()}
        >
          {loading ? "Comparing..." : "Start Scope Comparison"}
        </button>
      </div>
    </div>
  );
}
