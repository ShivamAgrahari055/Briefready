"use client";

import { useState } from "react";
import { Check, Share2, Trash2 } from "lucide-react";

type VersionHistoryProps = {
  versions: Array<{
    id: string;
    versionNumber: number;
    title?: string | null;
    originalRequest: string;
    briefData: Record<string, unknown>;
    isApproved: boolean;
    approvedAt?: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }>;
  onSelect: (version: {
    id: string;
    versionNumber: number;
    title?: string | null;
    originalRequest: string;
    briefData: Record<string, unknown>;
    isApproved: boolean;
    approvedAt?: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }) => void;
  compareMode?: boolean;
  onCompare?: (versionId: string) => void;
  onApprove?: (versionId: string) => void;
  onDelete?: (versionId: string) => void;
  onShare?: (versionId: string, versionNumber: number, url: string) => void;
  selectedCompareIds?: string[];
};

export function VersionHistory({
  versions,
  onSelect,
  onApprove,
  onDelete,
  onShare,
  compareMode = false,
  onCompare,
  selectedCompareIds = [],
}: VersionHistoryProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyShareLink = async (versionId: string, versionNumber: number) => {
    const url = `${window.location.origin}/brief/${versionId}`;
    let copied = false;

    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = url;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        copied = document.execCommand("copy");
        document.body.removeChild(textarea);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      setCopiedId(versionId);
      setTimeout(() => {
        setCopiedId((prev) => (prev === versionId ? null : prev));
      }, 2000);
    }

    if (onShare) {
      onShare(versionId, versionNumber, url);
    }
  };
  return (
    <div className="br-panel">
      <div className="br-panel-heading">
        <div className="br-panel-icon">
          <span>📚</span>
        </div>
        <div>
          <h3>Version History</h3>
          <p>
            {compareMode
              ? "Select two versions to compare."
              : "All brief versions for this project."}
          </p>
        </div>
      </div>

      <div className="br-version-list">
        {versions.length === 0 ? (
          <div className="br-empty-state">
            <span>📚</span>
            <p>No versions yet.</p>
          </div>
        ) : (
          versions.map((version) => {
            const isSelected = selectedCompareIds.includes(version.id);
            const isCompareSelected = compareMode && isSelected;
            return (
              <div
                key={version.id}
                className={`br-version-item ${version.isApproved ? "br-version-approved" : ""} ${isCompareSelected ? "br-version-compare-selected" : ""}`}
                onClick={() => {
                  if (compareMode) {
                    if (onCompare) {
                      onCompare(version.id);
                    }
                  } else {
                    onSelect(version);
                  }
                }}
              >
                <div className="br-version-header">
                  <span className="br-version-number">V{version.versionNumber}</span>
                  <span className="br-version-title">
                    {version.title ?? "Untitled"}
                  </span>
                  {version.isApproved ? (
                    <span className="br-version-approved-badge">APPROVED</span>
                  ) : (
                    onApprove &&
                    !compareMode && (
                      <button
                        type="button"
                        className="br-version-compare-btn"
                        style={{ marginLeft: "auto", color: "#23945c", borderColor: "#23945c", fontWeight: 800 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          onApprove(version.id);
                        }}
                      >
                        Approve Baseline
                      </button>
                    )
                  )}
                  {!compareMode && (
                    <button
                      type="button"
                      className="br-version-eye-btn"
                      style={{
                        marginLeft: version.isApproved ? "auto" : "6px",
                        width: "auto",
                        padding: "5px 10px",
                        gap: "5px",
                        fontSize: "11px",
                        fontWeight: 700,
                        borderColor: copiedId === version.id ? "#23945c" : undefined,
                        background: copiedId === version.id ? "#e6f7ea" : undefined,
                        color: copiedId === version.id ? "#166534" : undefined,
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopyShareLink(version.id, version.versionNumber);
                      }}
                      title={`Copy shareable brief link for V${version.versionNumber}`}
                      aria-label={`Copy share link for V${version.versionNumber}`}
                    >
                      {copiedId === version.id ? (
                        <>
                          <Check size={13} /> Copied!
                        </>
                      ) : (
                        <>
                          <Share2 size={13} /> Share
                        </>
                      )}
                    </button>
                  )}
                  {onDelete && !compareMode && (
                    <button
                      type="button"
                      className="br-delete-btn"
                      style={{
                        marginLeft: "6px",
                        padding: "5px 8px",
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (window.confirm(`Delete version V${version.versionNumber}?`)) {
                          onDelete(version.id);
                        }
                      }}
                      title={`Delete V${version.versionNumber}`}
                      aria-label={`Delete V${version.versionNumber}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                  {compareMode && isSelected && (
                    <span
                      className="br-version-compared-badge"
                      aria-label="Selected"
                      title="Selected"
                    >
                      <Check size={13} strokeWidth={3} aria-hidden="true" />
                    </span>
                  )}
                </div>
                <div className="br-version-meta">
                  <span className="br-version-date">
                    {new Date(version.createdAt).toLocaleDateString()}
                  </span>
                  {version.approvedAt && (
                    <span className="br-version-approved-date">
                      Approved: {new Date(version.approvedAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
                <div className="br-version-request-preview">
                  {version.originalRequest.slice(0, 120)}...
                </div>
                {compareMode && (
                  <button
                  type="button"
                  className="br-version-compare-btn"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "10px",
                    border: 0,
                    borderRadius: "99px",
                    padding: "10px 13px 10px 17px",
                    margin: 0,
                    background: "var(--cream)",
                    color: "var(--ink)",
                    fontSize: "13px",
                    fontWeight: 800,
                    textDecoration: "none",
                    boxShadow: "0 7px 18px #2b10141c",
                    whiteSpace: "nowrap",
                    cursor: "pointer",
                    transition: "transform 0.25s cubic-bezier(0.2, 0.7, 0.1, 1), box-shadow 0.25s",
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onCompare) {
                      onCompare(version.id);
                    }
                  }}
                >
                  {isSelected ? "Deselect" : "Compare"}
                </button>
                  // <button
                  //   type="button"
                  //   className="br-version-compare-btn"
                  //   onClick={(e) => {
                  //     e.stopPropagation();
                  //     if (onCompare) {
                  //       onCompare(version.id);
                  //     }
                  //   }}
                  // >
                  //   {isSelected ? "Deselect" : "Compare"}
                  // </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
