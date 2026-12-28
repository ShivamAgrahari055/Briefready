"use client";

import { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  FolderKanban,
  GitBranch,
  Trash2,
} from "lucide-react";

type BriefVersionSummary = {
  id: string;
  versionNumber: number;
  title?: string | null;
  originalRequest: string;
  briefData: Record<string, unknown>;
  isApproved: boolean;
  approvedAt?: Date | null;
  createdAt: Date;
};

type ProjectSummary = {
  id: string;
  name: string;
  clientName?: string | null;
  description?: string | null;
  versions: BriefVersionSummary[];
};

type BaselineSelectorProps = {
  projects: ProjectSummary[];
  onSelectVersion: (project: ProjectSummary, version: BriefVersionSummary) => void;
  onViewVersion: (project: ProjectSummary, version: BriefVersionSummary) => void;
  onViewGraph?: (project: ProjectSummary) => void;
  onDelete: (projectId: string) => Promise<void>;
  onDeleteVersion?: (projectId: string, versionId: string) => Promise<void>;
  loading?: boolean;
};

export function BaselineSelector({
  projects,
  onSelectVersion,
  onViewVersion,
  onViewGraph,
  onDelete,
  onDeleteVersion,
  loading = false,
}: BaselineSelectorProps) {
  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Handle project deletion with native confirm dialog
  const handleDeleteProject = async (projectId: string) => {
    const confirmed = window.confirm("Delete this project?");
    if (!confirmed) return;

    setDeletingId(projectId);

    try {
      if (onDelete) {
        await onDelete(projectId);
      }
    } catch {
      // Error handled by onDelete callback (page.tsx shows notice)
    } finally {
      setDeletingId(null);
    }
  };

  if (projects.length === 0) {
    return (
      <div className="br-panel">
        <div className="br-panel-heading">
          <div className="br-panel-icon">
            <span>📁</span>
          </div>
          <div>
            <h3>No projects found</h3>
            <p>Create a project first, then generate and approve a brief.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="br-panel br-projects-panel">
      <div className="br-panel-heading">
        <div className="br-panel-icon br-projects-panel-icon">
          <FolderKanban size={18} />
        </div>
        <div>
          <h3>Your Available Projects</h3>
          <p>Select a project to inspect baselines, or open its dependency graph.</p>
        </div>
      </div>

      <div className="br-accordion-projects">
        {projects.map((project) => {
          const approvedVersions = project.versions.filter((v) => v.isApproved);
          const isExpanded = expandedProjectId === project.id;

          return (
            <div key={project.id} className="br-accordion-project">
              {/* Project header - always visible, single row */}
              <div
                className="br-accordion-project-header"
                onClick={() =>
                  !loading &&
                  approvedVersions.length > 0 &&
                  setExpandedProjectId(
                    isExpanded ? null : project.id
                  )
                }
                style={{
                  cursor: approvedVersions.length > 0 ? "pointer" : "default",
                }}
              >
                <div className="br-accordion-header-row">
                  <span className="br-accordion-arrow">
                    {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  </span>
                  <div className="br-project-title-group">
                    <h4>{project.name}</h4>
                    {project.clientName && (
                      <span className="br-project-client">{project.clientName}</span>
                    )}
                    <span className="br-project-version-count">
                      {approvedVersions.length > 0
                        ? `${approvedVersions.length} approved`
                        : "No baselines"}
                    </span>
                  </div>
                  {onViewGraph && (
                    <button
                      type="button"
                      className="br-graph-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onViewGraph(project);
                      }}
                      disabled={loading || project.versions.length === 0}
                      title={
                        project.versions.length === 0
                          ? "No versions available yet"
                          : "View Requirement Dependency & Impact Graph"
                      }
                    >
                      <GitBranch size={14} />
                      <span>Graph</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="br-delete-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteProject(project.id);
                    }}
                    disabled={deletingId === project.id || loading}
                    title="Delete project"
                    aria-label={`Delete ${project.name}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>

              {/* Expanded versions - inline accordion body */}
              {isExpanded && approvedVersions.length > 0 && (
                <div className="br-accordion-versions-body">
                  <div className="br-versions-section-label">
                    APPROVED BASELINES
                  </div>
                  <div className="br-version-list">
                    {approvedVersions.map((version) => {
                      return (
                        <div
                          key={version.id}
                          className="br-version-card"
                          onClick={() =>
                            !loading && onSelectVersion(project, version)
                          }
                          style={{ cursor: "pointer" }}
                          title="Select as baseline for scope comparison"
                        >
                          <div className="br-version-card-header">
                            <span className="br-version-card-number">
                              V{version.versionNumber}
                            </span>
                            <span className="br-version-card-title">
                              {stripVersionPrefix(
                                version.title ?? "Untitled",
                                version.versionNumber
                              )}
                            </span>
                            <span className="br-version-card-status" title="Approved">
                              <CheckCircle2 size={14} />
                            </span>
                            <button
                              type="button"
                              className="br-version-eye-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!loading) onViewVersion(project, version);
                              }}
                              disabled={loading}
                              title="View brief details"
                              aria-label={`View V${version.versionNumber} brief`}
                            >
                              <Eye size={14} />
                            </button>
                            {onDeleteVersion && (
                              <button
                                type="button"
                                className="br-delete-btn"
                                style={{ padding: "6px 8px" }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (
                                    !loading &&
                                    window.confirm(`Delete version V${version.versionNumber}?`)
                                  ) {
                                    onDeleteVersion(project.id, version.id);
                                  }
                                }}
                                disabled={loading}
                                title={`Delete V${version.versionNumber}`}
                                aria-label={`Delete V${version.versionNumber}`}
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>

                          <div className="br-version-card-meta">
                            <span className="br-version-card-date">
                              {new Date(version.createdAt).toLocaleDateString()}
                            </span>
                          </div>

                          {/* Brief details - shown for each version */}
                          {/* <div className="br-version-brief-details">
                              <div className="br-brief-section">
                                <span className="br-brief-section-label">
                                  Original Request
                                </span>
                                <p className="br-brief-request-text">
                                  {version.originalRequest}
                                </p>
                              </div>

                              {renderBriefPreview(version.briefData)}

                              <div className="br-version-action">
                                <button
                                  type="button"
                                  className="br-btn-primary br-compare-btn"
                                  onClick={() => !loading && onSelectVersion(project, version)}
                                  disabled={loading}
                                >
                                  {loading ? "Comparing..." : "Compare This Version"}
                                </button>
                              </div>
                            </div> */}
                          
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function stripVersionPrefix(
  title: string,
  versionNumber: number
): string {
  const prefix = `V${versionNumber}`;
  if (title.startsWith(prefix)) {
    return title.slice(prefix.length).replace(/^[-:\s]+/, "").trim() || "Untitled";
  }
  return title;
}

function renderBriefPreview(
  briefData: Record<string, unknown>
): React.ReactElement | null {
  const requirements =
    (briefData.requirements as Array<{
      id?: string;
      title?: string;
      description?: string;
      status?: string;
    }>) || [];
  const deliverables = (briefData.deliverables as string[]) || [];
  const assumptions = (briefData.assumptions as string[]) || [];

  if (requirements.length === 0 && deliverables.length === 0 && assumptions.length === 0) {
    return null;
  }

  return (
    <div className="br-brief-preview-container">
      {requirements.length > 0 && (
        <div className="br-brief-section">
          <span className="br-brief-section-label">Requirements</span>
          <ul className="br-brief-list">
            {requirements.slice(0, 5).map((req, i) => (
              <li key={i} className="br-brief-list-item">
                {req.title || `Requirement ${i + 1}`}
              </li>
            ))}
            {requirements.length > 5 && (
              <li className="br-brief-list-item">
                ... and {requirements.length - 5} more
              </li>
            )}
          </ul>
        </div>
      )}

      {deliverables.length > 0 && (
        <div className="br-brief-section">
          <span className="br-brief-section-label">Deliverables</span>
          <ul className="br-brief-list">
            {deliverables.slice(0, 5).map((d, i) => (
              <li key={i} className="br-brief-list-item">{d}</li>
            ))}
            {deliverables.length > 5 && (
              <li className="br-brief-list-item">
                ... and {deliverables.length - 5} more
              </li>
            )}
          </ul>
        </div>
      )}

      {assumptions.length > 0 && (
        <div className="br-brief-section">
          <span className="br-brief-section-label">Assumptions</span>
          <ul className="br-brief-list">
            {assumptions.slice(0, 3).map((a, i) => (
              <li key={i} className="br-brief-list-item">{a}</li>
            ))}
            {assumptions.length > 3 && (
              <li className="br-brief-list-item">
                ... and {assumptions.length - 3} more
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
    



  );
  
}

<style jsx>{`
      .br-panel-heading{
            background: linear-gradient(100deg, #fc02be 0%, #f22eba 50%, #e0fc3f 100%);

        }






`}</style>