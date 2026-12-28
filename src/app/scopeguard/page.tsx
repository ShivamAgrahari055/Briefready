"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, FolderPlus, X } from "lucide-react";
import {
  BaselineSelector,
} from "@/app/scopeguard/components/BaselineSelector";
import { RequestInput } from "@/app/scopeguard/components/RequestInput";
import { ChangeSummary } from "@/app/scopeguard/components/ChangeSummary";
import { ChangeReviewPanel } from "@/app/scopeguard/components/ChangeReviewPanel";
import { AssumptionRegister } from "@/app/scopeguard/components/AssumptionRegister";
import { ImpactPanel } from "@/app/scopeguard/components/ImpactPanel";
import { DependencyGraph } from "@/app/scopeguard/components/DependencyGraph";
import { VersionHistory } from "@/app/scopeguard/components/VersionHistory";

type BriefRequirement = {
  id: string;
  title?: string | null;
  description?: string | null;
  status?: string | null;
  evidence?: string | null;
  reason?: string | null;
  priority?: string | null;
};

type ChangeItem = {
  id: string;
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
  decisions: Array<{
    id: string;
    decision: string;
    decidedAt: Date;
    decidedBy?: string | null;
    notes?: string | null;
  }>;
};

type AnalysisItem = {
  id: string;
  changes: ChangeItem[];
};

type VersionItem = {
  id: string;
  versionNumber: number;
  title?: string | null;
  originalRequest: string;
  briefData: Record<string, unknown>;
  isApproved: boolean;
  approvedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  analyses: AnalysisItem[];
  versionChanges: Array<{
    id: string;
    changeId: string;
    action: string;
    change: ChangeItem | null;
  }>;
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
};

type Project = {
  id: string;
  name: string;
  clientName?: string | null;
  description?: string | null;
  versions: VersionItem[];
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
  _count: {
    versions: number;
    assumptions: number;
  };
};

type AnalysisData = {
  summary: {
    total: number;
    added: number;
    removed: number;
    modified: number;
    unchanged: number;
    notMentioned: number;
    unclear: number;
  };
  changes: ChangeItem[];
  assumptions: Array<{
    assumptionText: string;
    supportingEvidence?: string | null;
    reasonForClassification?: string | null;
    relatedRequirementId?: string | null;
    status: string;
  }>;
};

type View =
  | "intake"
  | "comparison"
  | "review"
  | "version"
  | "compareVersions"
  | "graph";

// Types matching BaselineSelector's expected props
type BriefVersionSummary = {
  id: string;
  versionNumber: number;
  title?: string | null;
  originalRequest: string;
  isApproved: boolean;
  createdAt: Date;
};

type ProjectSummary = {
  id: string;
  name: string;
  clientName?: string | null;
  description?: string | null;
  versions: BriefVersionSummary[];
};

export default function ScopeGuardPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(false);
  const [view, setView] = useState<View>("intake");
  const [viewHistory, setViewHistory] = useState<View[]>(["intake"]);
  const [historyIndex, setHistoryIndex] = useState(0);

  const navigateTo = useCallback((nextView: View) => {
    setView(nextView);
    setViewHistory((prev) => {
      const sliced = prev.slice(0, historyIndex + 1);
      if (sliced[sliced.length - 1] === nextView) return sliced;
      const updated = [...sliced, nextView];
      setHistoryIndex(updated.length - 1);
      return updated;
    });
  }, [historyIndex]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [selectedVersion, setSelectedVersion] = useState<VersionItem | null>(null);
  const [analysis, setAnalysis] = useState<{
    id: string;
    projectId: string;
    baselineVersionId: string;
    newRequest: string;
    analysisData: {
      summary: AnalysisData["summary"];
      changes: ChangeItem[];
      assumptions: AnalysisData["assumptions"];
    };
    status: string;
    changes: ChangeItem[];
  } | null>(null);
  const [comparing, setComparing] = useState(false);
  const [notice, setNotice] = useState("");
  const [versionLoading, setVersionLoading] = useState(false);
  const [newVersionTitle, setNewVersionTitle] = useState("");
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [newClientName, setNewClientName] = useState("");
  const [newProjectDescription, setNewProjectDescription] = useState("");
  const [projectCreating, setProjectCreating] = useState(false);
  const [compareVersionIds, setCompareVersionIds] = useState<[string, string] | null>(null);
  const [versionCompareMode, setVersionCompareMode] = useState(false);
  const [selectedCompareVersionIds, setSelectedCompareVersionIds] = useState<string[]>([]);
  const [viewVersionId, setViewVersionId] = useState<string | null>(null);
  const [activeSgStep, setActiveSgStep] = useState(0);

  const canRenderView = useCallback(
    (targetView: View): boolean => {
      switch (targetView) {
        case "intake":
          return true;
        case "comparison":
        case "graph":
          return Boolean(selectedProject && selectedVersion);
        case "review":
          return Boolean(selectedProject && selectedVersion && analysis);
        case "version":
          return Boolean(selectedProject);
        case "compareVersions":
          return Boolean(selectedProject && compareVersionIds);
        default:
          return false;
      }
    },
    [selectedProject, selectedVersion, analysis, compareVersionIds]
  );

  const canGoBack = historyIndex > 0 && canRenderView(viewHistory[historyIndex - 1]);
  const canGoForward =
    historyIndex < viewHistory.length - 1 &&
    canRenderView(viewHistory[historyIndex + 1]);

  const handleGoBack = useCallback(() => {
    if (!canGoBack) return;
    const nextIdx = historyIndex - 1;
    setHistoryIndex(nextIdx);
    setView(viewHistory[nextIdx]);
  }, [canGoBack, historyIndex, viewHistory]);

  const handleGoForward = useCallback(() => {
    if (!canGoForward) return;
    const nextIdx = historyIndex + 1;
    setHistoryIndex(nextIdx);
    setView(viewHistory[nextIdx]);
  }, [canGoForward, historyIndex, viewHistory]);

  const resetToHome = useCallback(() => {
    setView("intake");
    setViewHistory(["intake"]);
    setHistoryIndex(0);
    setSelectedProject(null);
    setSelectedVersion(null);
    setAnalysis(null);
  }, []);

  // Handle project creation
  const handleCreateProject = async () => {
    if (!newProjectName.trim()) {
      setNotice("Project name is required.");
      return;
    }

    setProjectCreating(true);
    setNotice("");

    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newProjectName.trim(),
          clientName: newClientName.trim() || undefined,
          description: newProjectDescription.trim() || undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to create project.");
      }

      setProjectCreating(false);
      setShowCreateProject(false);
      setNewProjectName("");
      setNewClientName("");
      setNewProjectDescription("");
      setNotice("Project created successfully. Now generate and approve a brief in BriefReady, then return here to compare scope.");

      // Refresh projects
      const projectsResponse = await fetch("/api/projects");
      const projectsData = await projectsResponse.json();
      if (projectsData.success) {
        setProjects(projectsData.data);
      }
    } catch (error) {
      setProjectCreating(false);
      setNotice(
        error instanceof Error ? error.message : "Failed to create project."
      );
    }
  };

  // Fetch projects
  useEffect(() => {
    let cancelled = false;
    fetch("/api/projects")
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && data.success) {
          setProjects(data.data as Project[]);
        }
      })
      .catch((err) => {
        console.error("Failed to load projects:", err);
        setNotice("Failed to load projects.");
      });
    return () => { cancelled = true; };
  }, []);

  // Handle baseline selection
  const handleBaselineSelect = useCallback(
    async (project: ProjectSummary, version: BriefVersionSummary) => {
      setLoading(true);
      setNotice("");

      try {
        // Fetch full project data including assumptions
        const response = await fetch(`/api/projects/${project.id}`);

        if (!response.ok) {
          throw new Error("Failed to load project details.");
        }

        const data = await response.json();

        if (!data.success) {
          throw new Error(data.error || "Failed to load project details.");
        }

        setSelectedProject(data.data as Project);
        setSelectedVersion(version as VersionItem);
        setAnalysis(null);
        navigateTo("comparison");
        setNotice("");
      } catch (error) {
        setNotice(
          error instanceof Error ? error.message : "Failed to load project."
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Open Dependency & Impact Graph directly for a project
  const handleOpenProjectGraph = useCallback(
    async (project: ProjectSummary) => {
      setLoading(true);
      setNotice("");

      try {
        const response = await fetch(`/api/projects/${project.id}`);
        if (!response.ok) {
          throw new Error("Failed to load project details.");
        }

        const data = await response.json();
        if (!data.success) {
          throw new Error(data.error || "Failed to load project details.");
        }

        const fullProject = data.data as Project;
        const versions = fullProject.versions || [];
        const targetVersion =
          versions.find((v) => v.isApproved) ?? versions[0] ?? null;

        if (!targetVersion) {
          setNotice("This project has no brief versions yet.");
          return;
        }

        setSelectedProject(fullProject);
        setSelectedVersion(targetVersion);

        const latestAnalysis = targetVersion.analyses?.[0];
        if (latestAnalysis) {
          setAnalysis({
            id: latestAnalysis.id,
            projectId: fullProject.id,
            baselineVersionId: targetVersion.id,
            newRequest: "",
            analysisData: {
              summary: {
                total: latestAnalysis.changes.length,
                added: latestAnalysis.changes.filter((c) => c.changeType === "added").length,
                removed: latestAnalysis.changes.filter((c) => c.changeType === "removed").length,
                modified: latestAnalysis.changes.filter((c) => c.changeType === "modified").length,
                unchanged: latestAnalysis.changes.filter((c) => c.changeType === "unchanged").length,
                notMentioned: latestAnalysis.changes.filter((c) => c.changeType === "not_mentioned").length,
                unclear: latestAnalysis.changes.filter((c) => c.changeType === "unclear").length,
              },
              changes: latestAnalysis.changes,
              assumptions: [],
            },
            status: "completed",
            changes: latestAnalysis.changes,
          });
        } else {
          setAnalysis(null);
        }

        navigateTo("graph");
      } catch (error) {
        setNotice(
          error instanceof Error ? error.message : "Failed to open project graph."
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Handle project deletion
  const handleDeleteProject = useCallback(
    async (projectId: string) => {
      setLoading(true);
      setNotice("");

      try {
        const response = await fetch(`/api/projects/${projectId}`, {
          method: "DELETE",
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Failed to delete project.");
        }

        // Remove from local state
        setProjects((prev) => prev.filter((p) => p.id !== projectId));
        setNotice("Project deleted successfully.");
      } catch (error) {
        setNotice(
          error instanceof Error
            ? error.message
            : "Failed to delete project. Please try again."
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  // Start comparison
  const handleStartComparison = useCallback(
    async (newRequest: string, changeDescription?: string) => {
      if (!selectedVersion) return;

      setLoading(true);
      setComparing(true);
      setNotice("");

      try {
        const response = await fetch(
          `/api/projects/${selectedProject!.id}/scope/compare`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              baselineVersionId: selectedVersion.id,
              newRequest,
              changeDescription,
            }),
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Comparison failed.");
        }

        setAnalysis(data.data);

        // Refresh selectedProject so newly detected assumptions appear immediately
        const projResp = await fetch(`/api/projects/${selectedProject!.id}`);
        if (projResp.ok) {
          const projData = await projResp.json();
          if (projData.success) {
            setSelectedProject(projData.data as Project);
          }
        }

        navigateTo("review");
        const count =
          data.data?.analysisData?.summary?.total ??
          data.data?.changes?.length ??
          0;
        setNotice(
          `Comparison complete. ${count} ${count === 1 ? "change" : "changes"} detected.`
        );
      } catch (error) {
        setNotice(
          error instanceof Error
            ? error.message
            : "Comparison failed. Please try again."
        );
      } finally {
        setComparing(false);
        setLoading(false);
      }
    },
    [selectedProject, selectedVersion]
  );

  // Handle change review
  const handleChangeReview = useCallback(
    async (idOrChangeId: string, status: string, notes?: string) => {
      try {
        // Resolve Prisma ScopeChange.id when a logical changeId ("change-1") is passed
        const matchedChange = analysis?.changes?.find(
          (c) => c.id === idOrChangeId || c.changeId === idOrChangeId
        );
        const targetId = matchedChange?.id ?? idOrChangeId;

        const response = await fetch(`/api/scope/changes/${targetId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reviewStatus: status, notes, decidedBy: "user" }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Review update failed.");
        }

        // Refresh analysis to get updated review status and sync analysisData.changes
        if (analysis) {
          const refreshed = await fetch(`/api/scope/analyses/${analysis.id}`);
          const refreshedData = await refreshed.json();
          if (refreshedData.success && refreshedData.data) {
            const refreshedAnalysis = refreshedData.data;
            const liveChanges = (refreshedAnalysis.changes ?? []) as ChangeItem[];
            setAnalysis({
              ...refreshedAnalysis,
              changes: liveChanges,
              analysisData: {
                ...(refreshedAnalysis.analysisData || {}),
                changes: liveChanges.length > 0 ? liveChanges : refreshedAnalysis.analysisData?.changes ?? [],
              },
            });
          }
        }

        const statusLabels: Record<string, string> = {
          accepted: "Change accepted and queued for the next version.",
          rejected: "Change rejected and will be excluded from scope.",
          needs_clarification: "Change flagged for client clarification.",
          pending: "Change reset to pending review.",
        };
        setNotice(statusLabels[status] || "Change review updated.");
      } catch (error) {
        setNotice(
          error instanceof Error ? error.message : "Failed to update review."
        );
      }
    },
    [analysis]
  );

  // Handle assumption creation
  const handleAssumptionAdd = useCallback(
    async (data: {
      assumptionText: string;
      supportingEvidence?: string;
      reasonForClassification?: string;
    }) => {
      if (!selectedProject) {
        throw new Error("Select a project first before adding an assumption.");
      }

      const response = await fetch(`/api/projects/${selectedProject.id}/assumptions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: selectedProject.id,
          sourceVersionId: selectedVersion?.id,
          assumptionText: data.assumptionText,
          supportingEvidence: data.supportingEvidence,
          reasonForClassification: data.reasonForClassification,
          status: "open",
        }),
      });

      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Failed to add assumption.");
      }

      const refreshed = await fetch(`/api/projects/${selectedProject.id}`);
      const refreshedData = await refreshed.json();
      if (refreshedData.success) {
        setSelectedProject(refreshedData.data as Project);
      }

      setNotice("Assumption added to register.");
    },
    [selectedProject, selectedVersion]
  );

  // Handle assumption update
  const handleAssumptionUpdate = useCallback(
    async (id: string, data: {
      assumptionText?: string;
      supportingEvidence?: string;
      reasonForClassification?: string;
      relatedRequirementId?: string;
      status?: string;
      resolutionNotes?: string;
    }) => {
      try {
        const response = await fetch(`/api/assumptions/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || "Assumption update failed.");
        }

        // Update local selectedProject state immediately and refresh from server
        if (result.data) {
          setSelectedProject((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              assumptions: (prev.assumptions || []).map((a) =>
                a.id === id ? { ...a, ...result.data } : a
              ),
            };
          });
        }

        if (selectedProject) {
          const refreshed = await fetch(`/api/projects/${selectedProject.id}`);
          if (refreshed.ok) {
            const refreshedData = await refreshed.json();
            if (refreshedData.success) {
              setSelectedProject(refreshedData.data as Project);
            }
          }
        }

        const statusMessages: Record<string, string> = {
          confirmed: "Assumption confirmed.",
          rejected: "Assumption rejected.",
          superseded: "Assumption marked as superseded.",
          open: "Assumption reopened.",
        };
        setNotice(
          (data.status && statusMessages[data.status]) || "Assumption updated."
        );
      } catch (error) {
        setNotice(
          error instanceof Error ? error.message : "Failed to update assumption."
        );
      }
    },
    [selectedProject]
  );

  // Handle version selection from history - open alert with full brief text
  const handleVersionSelect = useCallback(
    (version: {
      id: string;
      versionNumber: number;
      title?: string | null;
      originalRequest: string;
      briefData: Record<string, unknown>;
      isApproved: boolean;
      approvedAt?: Date | null;
      createdAt: Date;
      updatedAt: Date;
    }) => {
      setViewVersionId(version.id);
    },
    []
  );

  // Handle version selection from BaselineSelector - select project and open alert
  const handleViewVersion = useCallback(
    (project: ProjectSummary, version: BriefVersionSummary) => {
      setSelectedProject(project as Project);
      setViewVersionId(version.id);
    },
    []
  );

  // Start version comparison
  const handleCompareVersions = useCallback(
    async (v1Id: string, v2Id: string) => {
      setCompareVersionIds([v1Id, v2Id]);
      navigateTo("compareVersions");
      setVersionCompareMode(false);
      setSelectedCompareVersionIds([]);
    },
    [navigateTo]
  );

  // Handle version comparison selection
  const handleVersionCompareSelect = useCallback(
    (versionId: string) => {
      setSelectedCompareVersionIds((prev) => {
        const next = prev.includes(versionId)
          ? prev.filter((id) => id !== versionId)
          : prev.length >= 2
            ? [versionId]
            : [...prev, versionId];

        if (next.length === 2) {
          const [v1, v2] = next;
          handleCompareVersions(v1, v2);
        }

        return next;
      });
    },
    [handleCompareVersions]
  );

  // Delete a version
  const handleDeleteVersion = useCallback(
    async (projectId: string, versionId: string) => {
      setLoading(true);
      setNotice("");

      try {
        const resp = await fetch(
          `/api/projects/${projectId}/versions/${versionId}`,
          { method: "DELETE" }
        );
        const data = await resp.json();
        if (!resp.ok || !data.success) {
          throw new Error(data.error || "Failed to delete version.");
        }

        if (selectedVersion?.id === versionId) {
          setSelectedVersion(null);
          setAnalysis(null);
          if (view === "comparison" || view === "review" || view === "graph") {
            navigateTo("intake");
          }
        }

        const projectsResp = await fetch("/api/projects");
        const projectsData = await projectsResp.json();
        if (projectsData.success) {
          setProjects(projectsData.data);
        }

        if (selectedProject && selectedProject.id === projectId) {
          const projResp = await fetch(`/api/projects/${projectId}`);
          if (projResp.ok) {
            const projData = await projResp.json();
            if (projData.success) {
              setSelectedProject(projData.data as Project);
            }
          }
        }

        setNotice("Version deleted successfully.");
      } catch (error) {
        setNotice(
          error instanceof Error ? error.message : "Failed to delete version."
        );
      } finally {
        setLoading(false);
      }
    },
    [selectedVersion, selectedProject, view, navigateTo]
  );

  // Approve a draft version so it can be used as a baseline
  const handleApproveVersion = useCallback(
    async (versionId: string) => {
      if (!selectedProject) return;
      setVersionLoading(true);
      try {
        const resp = await fetch(
          `/api/projects/${selectedProject.id}/versions/${versionId}/approve`,
          { method: "POST" }
        );
        const data = await resp.json();
        if (!resp.ok || !data.success) {
          throw new Error(data.error || "Failed to approve version.");
        }

        const [projectsResp, projResp] = await Promise.all([
          fetch("/api/projects"),
          fetch(`/api/projects/${selectedProject.id}`),
        ]);
        const projectsData = await projectsResp.json();
        if (projectsData.success) setProjects(projectsData.data);
        const projData = await projResp.json();
        if (projData.success) setSelectedProject(projData.data as Project);

        setNotice("Version approved and ready to use as a baseline.");
      } catch (err) {
        setNotice(
          err instanceof Error ? err.message : "Failed to approve version."
        );
      } finally {
        setVersionLoading(false);
      }
    },
    [selectedProject]
  );

  // Create new version
  const handleCreateVersion = useCallback(async () => {
    if (!analysis || !selectedVersion || !selectedProject) return;

    const currentChanges =
      analysis.changes && analysis.changes.length > 0
        ? analysis.changes
        : analysis.analysisData.changes;

    const acceptedChanges = currentChanges.filter(
      (c) => c.reviewStatus === "accepted"
    );

    const changeDecisions = currentChanges.map((c) => ({
      changeId: c.id ?? c.changeId,
      decision: c.reviewStatus === "accepted" ? "accepted" : c.reviewStatus === "rejected" ? "rejected" : "needs_clarification",
      decidedBy: "user",
    }));

    setVersionLoading(true);

    try {
      // Build briefData from baseline with accepted changes applied
      const baselineBriefData = selectedVersion.briefData as Record<string, unknown> || {};
      const baselineRequirements = (baselineBriefData.requirements as BriefRequirement[]) || [];

      // Apply accepted changes to requirements
      const updatedRequirements = baselineRequirements.map((req) => {
        const acceptedChange = acceptedChanges.find(
          (c) => c.baselineRequirementId === req.id && c.changeType === "modified"
        );
        if (acceptedChange) {
          return {
            ...req,
            description: acceptedChange.newWording || req.description,
            status: req.status,
            id: req.id,
          };
        }
        return req;
      });

      // Filter out accepted removals
      const acceptedRemovals = acceptedChanges.filter(
        (c) => c.changeType === "removed"
      );
      const removalIds = new Set(acceptedRemovals.map((c) => c.baselineRequirementId));

      const finalRequirements = updatedRequirements.filter(
        (req) => !removalIds.has(req.id)
      );

      // Add new requirements from accepted additions
      const acceptedAdditions = acceptedChanges.filter(
        (c) => c.changeType === "added"
      );
      const newRequirements = acceptedAdditions.map((c, index) => ({
        id: `req-added-${Date.now()}-${index}`,
        title: c.newWording?.slice(0, 50) || "New Requirement",
        description: c.newWording || "",
        status: "confirmed",
        evidence: c.supportingEvidence,
        reason: c.explanation,
      }));

      const allRequirements = [...finalRequirements, ...newRequirements];

      // Carry forward assumptions safely as string[]
      const carriedForwardAssumptions = Array.isArray(baselineBriefData.assumptions)
        ? baselineBriefData.assumptions
        : [];

      const briefData = {
        projectSummary: baselineBriefData.projectSummary || "",
        requirements: allRequirements,
        deliverables: baselineBriefData.deliverables || [],
        outOfScope: baselineBriefData.outOfScope || [],
        openDecisions: baselineBriefData.openDecisions || [],
        assumptions: carriedForwardAssumptions,
        vaguePhrases: baselineBriefData.vaguePhrases || [],
        questions: baselineBriefData.questions || [],
        scenarios: baselineBriefData.scenarios || [],
      };

      const resolvedTitle =
        newVersionTitle.trim() ||
        `Scope Update (from V${selectedVersion.versionNumber})`;

      const response = await fetch(
        `/api/projects/${selectedProject.id}/versions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            baselineVersionId: selectedVersion.id,
            title: resolvedTitle,
            originalRequest: analysis.newRequest || selectedVersion.originalRequest,
            briefData,
            acceptedChangeIds: acceptedChanges.map((c) => c.id ?? c.changeId),
            changeDecisions,
            carriedForwardAssumptionIds: [],
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Version creation failed.");
      }

      setVersionLoading(false);
      setNewVersionTitle("");
      navigateTo("intake");
      setAnalysis(null);
      setNotice("New version created and saved to version history.");

      // Refresh projects and update selectedProject so new version appears immediately
      const projectsResponse = await fetch("/api/projects");
      const projectsData = await projectsResponse.json();
      if (projectsData.success) {
        setProjects(projectsData.data);
      }
      const projResp = await fetch(`/api/projects/${selectedProject.id}`);
      if (projResp.ok) {
        const projData = await projResp.json();
        if (projData.success) {
          setSelectedProject(projData.data as Project);
        }
      }
    } catch (error) {
      setVersionLoading(false);
      setNotice(
        error instanceof Error ? error.message : "Failed to create version."
      );
    }
  }, [analysis, selectedVersion, selectedProject]);

  return (
    <main className="br-shell br-scopeguard-page">
      <div className="br-grain" aria-hidden="true" />

      <header className="br-header">
        <div className="br-header-left">
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              resetToHome();
            }}
            className="br-logo"
            aria-label="BriefReady home"
          >
            <span className="br-logo-mark">SG</span>
            ScopeGuard
          </a>
          
        </div>
        <nav className="br-nav" aria-label="ScopeGuard navigation">
          <div className="br-history-nav-btns">
            <button
              type="button"
              className="br-history-nav-btn"
              onClick={handleGoBack}
              disabled={!canGoBack}
              title="Back to previous screen"
              aria-label="Back"
            >
              <ArrowLeft size={14} /> Back
            </button>
            <button
              type="button"
              className="br-history-nav-btn"
              onClick={handleGoForward}
              disabled={!canGoForward}
              title="Forward to next screen"
              aria-label="Forward"
            >
              Forward <ArrowRight size={14} />
            </button>
          </div>
          <button
            type="button"
            className="br-create-project-btn"
            onClick={() => {
              setShowCreateProject(!showCreateProject);
              if (!showCreateProject) {
                navigateTo("intake");
              }
            }}
          >
            {showCreateProject ? "Cancel" : "Create New Project"}
          </button>
          {selectedProject && view !== "intake" && (
            <button
              className={view === "version" ? "active" : ""}
              onClick={() => navigateTo("version")}
            >
              Versions
            </button>
          )}
        </nav>
        <Link href="/" className="br-brief-pill">
          ← Back to BriefReady
        </Link>
      </header>

      <section className="br-kicker">
        <span className="br-star">✳</span> SCOPEGUARD <i /> Scope Change Detection
      </section>

      <section className="br-workspace">
        <div className="br-scopeguard-container">
          {notice && (
            <div className="br-toast" role="status">
              <span>{notice}</span>
              <button type="button" onClick={() => setNotice("")}>
                <X size={15} />
              </button>
            </div>
          )}

          {view === "intake" && (
            <div className="br-scopeguard-grid">
              {projects.length === 0 ? (
                <div className="br-panel">
                  <div className="br-panel-heading">
                    <div className="br-panel-icon">
                      <span>📁</span>
                    </div>
                    <div>
                      <h3>Create Your First Project</h3>
                      <p>
                        No projects found. Create a project to get started with
                        ScopeGuard.
                      </p>
                    </div>
                  </div>
                  <div className="br-project-create-form">
                    <label htmlFor="new-project-name" className="br-label">
                      PROJECT NAME
                    </label>
                    <input
                      id="new-project-name"
                      className="br-textarea"
                      value={newProjectName}
                      onChange={(e) => setNewProjectName(e.target.value)}
                      placeholder="Enter project name"
                    />
                    <label htmlFor="new-client-name" className="br-label">
                      CLIENT NAME (OPTIONAL)
                    </label>
                    <input
                      id="new-client-name"
                      className="br-textarea"
                      value={newClientName}
                      onChange={(e) => setNewClientName(e.target.value)}
                      placeholder="Enter client or business name"
                    />
                    <label htmlFor="new-project-description" className="br-label">
                      DESCRIPTION (OPTIONAL)
                    </label>
                    <textarea
                      id="new-project-description"
                      className="br-textarea"
                      value={newProjectDescription}
                      onChange={(e) => setNewProjectDescription(e.target.value)}
                      placeholder="Describe your project..."
                      rows={3}
                    />
                    <button
                      type="button"
                      className="br-btn-primary"
                      onClick={handleCreateProject}
                      disabled={projectCreating || !newProjectName.trim()}
                    >
                      {projectCreating ? "Creating..." : "Create Project"}
                    </button>
                    <p className="br-create-note">
                      After creating a project, go to BriefReady to run an
                      analysis and approve a brief. Then return here to compare
                      scope changes against the approved version.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  {showCreateProject && (
                    <div
                      className="br-version-alert-overlay"
                      onClick={() => setShowCreateProject(false)}
                    >
                      <div
                        className="br-version-alert-modal br-create-project-modal"
                        style={{ maxWidth: "520px" }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="br-version-alert-header br-create-modal-header">
                          <div className="br-create-modal-title-wrap">
                            <span className="br-modal-icon-badge">
                              <FolderPlus size={18} />
                            </span>
                            <div>
                              <h3>Create New Project</h3>
                              <p className="br-modal-subtitle">
                                Set up a workspace to track briefs, versions, and scope changes.
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            className="br-version-alert-close"
                            onClick={() => setShowCreateProject(false)}
                            aria-label="Close"
                          >
                            <X size={16} />
                          </button>
                        </div>
                        <div className="br-version-alert-content br-create-modal-body">
                          <div className="br-modal-field">
                            <label htmlFor="new-project-name" className="br-label">
                              PROJECT NAME <span style={{ color: "#d75b55" }}>*</span>
                            </label>
                            <input
                              id="new-project-name"
                              className="br-modal-input"
                              value={newProjectName}
                              onChange={(e) => setNewProjectName(e.target.value)}
                              placeholder="e.g., E-commerce Platform Redesign"
                              autoFocus
                            />
                          </div>
                          <div className="br-modal-field">
                            <label htmlFor="new-client-name" className="br-label">
                              CLIENT NAME <span className="br-label-opt">(optional)</span>
                            </label>
                            <input
                              id="new-client-name"
                              className="br-modal-input"
                              value={newClientName}
                              onChange={(e) => setNewClientName(e.target.value)}
                              placeholder="e.g., Acme Retail Co."
                            />
                          </div>
                          <div className="br-modal-field">
                            <label htmlFor="new-project-description" className="br-label">
                              DESCRIPTION <span className="br-label-opt">(optional)</span>
                            </label>
                            <textarea
                              id="new-project-description"
                              className="br-modal-input br-modal-textarea"
                              value={newProjectDescription}
                              onChange={(e) => setNewProjectDescription(e.target.value)}
                              placeholder="Short summary of project goals or context..."
                              rows={3}
                            />
                          </div>
                          <div className="br-modal-footer">
                            <button
                              type="button"
                              className="br-outline-btn"
                              onClick={() => setShowCreateProject(false)}
                              disabled={projectCreating}
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              className="br-btn-primary"
                              onClick={handleCreateProject}
                              disabled={projectCreating || !newProjectName.trim()}
                            >
                              {projectCreating ? "Creating..." : "Create Project"}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <BaselineSelector
                    projects={projects}
                    onSelectVersion={handleBaselineSelect}
                    onViewVersion={handleViewVersion}
                    onViewGraph={handleOpenProjectGraph}
                    onDelete={handleDeleteProject}
                    onDeleteVersion={handleDeleteVersion}
                    loading={loading}
                  />
                </>
              )}
            </div>
          )}

          {view === "graph" && selectedProject && selectedVersion && (
            <div className="br-scopeguard-comparison">
              <div className="br-comparison-header">
                <h2>{selectedProject.name} — Dependency &amp; Impact Graph</h2>
                <p>
                  Baseline V{selectedVersion.versionNumber}
                  {selectedVersion.title ? ` · ${selectedVersion.title}` : ""}
                </p>
                <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                  {selectedProject.versions.length > 1 && (
                    <select
                      className="br-input"
                      style={{ width: "auto", padding: "6px 12px", fontSize: "13px" }}
                      value={selectedVersion.id}
                      onChange={(e) => {
                        const nextVersion = selectedProject.versions.find(
                          (v) => v.id === e.target.value
                        );
                        if (nextVersion) {
                          setSelectedVersion(nextVersion);
                          const nextAnalysis = nextVersion.analyses?.[0];
                          if (nextAnalysis) {
                            setAnalysis({
                              id: nextAnalysis.id,
                              projectId: selectedProject.id,
                              baselineVersionId: nextVersion.id,
                              newRequest: "",
                              analysisData: {
                                summary: {
                                  total: nextAnalysis.changes.length,
                                  added: nextAnalysis.changes.filter((c) => c.changeType === "added").length,
                                  removed: nextAnalysis.changes.filter((c) => c.changeType === "removed").length,
                                  modified: nextAnalysis.changes.filter((c) => c.changeType === "modified").length,
                                  unchanged: nextAnalysis.changes.filter((c) => c.changeType === "unchanged").length,
                                  notMentioned: nextAnalysis.changes.filter((c) => c.changeType === "not_mentioned").length,
                                  unclear: nextAnalysis.changes.filter((c) => c.changeType === "unclear").length,
                                },
                                changes: nextAnalysis.changes,
                                assumptions: [],
                              },
                              status: "completed",
                              changes: nextAnalysis.changes,
                            });
                          } else {
                            setAnalysis(null);
                          }
                        }
                      }}
                    >
                      {selectedProject.versions.map((v) => (
                        <option key={v.id} value={v.id}>
                          V{v.versionNumber} {v.isApproved ? "(Approved)" : "(Draft)"}
                        </option>
                      ))}
                    </select>
                  )}
                  <button
                    type="button"
                    className="br-outline-btn"
                    onClick={() => navigateTo("intake")}
                  >
                    ← Back to Projects
                  </button>
                </div>
              </div>

              <DependencyGraph
                requirements={
                  ((selectedVersion.briefData?.requirements as BriefRequirement[]) || [])
                }
                deliverables={
                  ((selectedVersion.briefData?.deliverables as string[]) || [])
                }
                changes={analysis?.analysisData.changes ?? []}
              />
            </div>
          )}

          {view === "comparison" && selectedVersion && selectedProject && (
            <div className="br-scopeguard-comparison">
              <div className="br-comparison-header">
                <h2>Baseline: V{selectedVersion.versionNumber}</h2>
                <p>{selectedVersion.title ?? "Untitled"}</p>
                <button
                  type="button"
                  className="br-outline-btn"
                  onClick={() => navigateTo("intake")}
                >
                  <ArrowRight size={14} /> Change Baseline
                </button>
              </div>

              <div className="br-comparison-requests">
                <div className="br-request-panel">
                  <h4>Original Client Request</h4>
                  <blockquote className="br-original-request">
                    {selectedVersion.originalRequest}
                  </blockquote>
                </div>
                {analysis && analysis.newRequest ? (
                  <div className="br-request-panel">
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                      <h4 style={{ margin: 0 }}>New Client Request</h4>
                      <button
                        type="button"
                        className="br-outline-btn"
                        style={{ padding: "4px 10px", fontSize: "11px" }}
                        onClick={() => setAnalysis(null)}
                      >
                        Compare Another Request
                      </button>
                    </div>
                    <p style={{ margin: 0, fontSize: "14px", lineHeight: 1.55, color: "#2b1014" }}>{analysis.newRequest}</p>
                  </div>
                ) : (
                  <RequestInput
                    onStart={handleStartComparison}
                    loading={comparing}
                    disabled={loading}
                  />
                )}
              </div>

              {analysis && (
                <div className="br-comparison-results">
                  <ChangeSummary summary={analysis.analysisData.summary} />
                  <ImpactPanel changes={analysis.analysisData.changes} />
                </div>
              )}

              <DependencyGraph
                requirements={
                  ((selectedVersion.briefData?.requirements as BriefRequirement[]) || [])
                }
                deliverables={
                  ((selectedVersion.briefData?.deliverables as string[]) || [])
                }
                changes={analysis?.analysisData.changes ?? []}
              />

              <button
                type="button"
                className="br-btn-primary"
                onClick={() => navigateTo("review")}
                disabled={!analysis}
              >
                {comparing ? "Analyzing..." : "Review Changes"}
              </button>
            </div>
          )}

          {view === "review" && analysis && selectedVersion && selectedProject && (
            <div className="br-scopeguard-review">
              <div className="br-review-header">
                <h2>Change Review</h2>
                <p>
                  Review each scope change. AI suggestions are pending your
                  decision.
                </p>
              </div>

              <DependencyGraph
                requirements={
                  ((selectedVersion.briefData?.requirements as BriefRequirement[]) || [])
                }
                deliverables={
                  ((selectedVersion.briefData?.deliverables as string[]) || [])
                }
                changes={analysis.analysisData.changes}
              />

              <ChangeReviewPanel
                changes={
                  analysis.changes && analysis.changes.length > 0
                    ? analysis.changes
                    : analysis.analysisData.changes
                }
                onReview={handleChangeReview}
              />

              <div className="br-review-actions" style={{ alignItems: "center", flexWrap: "wrap" }}>
                <input
                  type="text"
                  className="br-modal-input"
                  style={{ maxWidth: "280px", marginRight: "auto" }}
                  value={newVersionTitle}
                  onChange={(e) => setNewVersionTitle(e.target.value)}
                  placeholder="Version name (optional, e.g. Phase 2)"
                  aria-label="Version name (optional)"
                />
                <button
                  type="button"
                  className="br-outline-btn"
                  onClick={() => navigateTo("comparison")}
                >
                  Back to Comparison
                </button>
                <button
                  type="button"
                  className="br-btn-primary"
                  onClick={handleCreateVersion}
                  disabled={
                    versionLoading ||
                    (analysis.changes && analysis.changes.length > 0
                      ? analysis.changes
                      : analysis.analysisData.changes
                    ).some((c) => c.reviewStatus === "needs_clarification")
                  }
                >
                  {versionLoading ? "Creating Version..." : "Create New Version"}
                </button>
              </div>

              <div className="br-review-note">
                Changes marked &quot;needs clarification&quot; will not be included in
                the new version until resolved.
              </div>
            </div>
          )}

          {view === "version" && selectedProject && (
            <div className="br-scopeguard-versions">
              <div className="br-version-history-header">
                <h2>Version History</h2>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  {selectedProject.versions.length >= 2 && (
                    <button
                      type="button"
                      className="br-outline-btn"
                      onClick={() => {
                        const sorted = [...selectedProject.versions].sort(
                          (a, b) => b.versionNumber - a.versionNumber
                        );
                        setCompareVersionIds([sorted[1].id, sorted[0].id]);
                        navigateTo("compareVersions");
                        setVersionCompareMode(false);
                        setSelectedCompareVersionIds([]);
                      }}
                    >
                      Compare Latest vs Previous
                    </button>
                  )}
                  <button
                    type="button"
                    className="br-outline-btn"
                    onClick={() => {
                      setVersionCompareMode(!versionCompareMode);
                      setSelectedCompareVersionIds([]);
                    }}
                  >
                    {versionCompareMode ? "Cancel Compare" : "Compare Versions"}
                  </button>
                </div>
              </div>
              <VersionHistory
                versions={selectedProject.versions.map((v) => ({
                  id: v.id,
                  versionNumber: v.versionNumber,
                  title: v.title,
                  originalRequest: v.originalRequest,
                  briefData: v.briefData,
                  isApproved: v.isApproved,
                  approvedAt: v.approvedAt,
                  createdAt: v.createdAt,
                  updatedAt: v.updatedAt,
                }))}
                onSelect={handleVersionSelect}
                onApprove={handleApproveVersion}
                onDelete={(versionId) =>
                  handleDeleteVersion(selectedProject.id, versionId)
                }
                onShare={(_versionId, versionNumber, url) => {
                  setNotice(`Shareable link for V${versionNumber} copied: ${url}`);
                }}
                compareMode={versionCompareMode}
                onCompare={handleVersionCompareSelect}
                selectedCompareIds={selectedCompareVersionIds}
              />
            </div>
          )}

          {viewVersionId && selectedProject && (
            <div className="br-version-alert-overlay" onClick={() => setViewVersionId(null)}>
              <div className="br-version-alert-modal" onClick={(e) => e.stopPropagation()}>
                <div className="br-version-alert-header">
                  <h3>Version Brief</h3>
                  <button
                    type="button"
                    className="br-version-alert-close"
                    onClick={() => setViewVersionId(null)}
                  >
                    ✕
                  </button>
                </div>
                <div className="br-version-alert-content">
                  {selectedProject.versions.map((v) => {
                    if (v.id !== viewVersionId) return null;
                    const briefData = v.briefData as Record<string, unknown> || {};
                    const requirements = (briefData.requirements as Array<{
                      id: string;
                      title?: string | null;
                      description?: string | null;
                      status?: string | null;
                      evidence?: string | null;
                      reason?: string | null;
                    }>) || [];
                    const deliverables = (briefData.deliverables as string[]) || [];
                    const assumptions = (briefData.assumptions as string[]) || [];
                    const outOfScope = (briefData.outOfScope as string[]) || [];
                    const openDecisions = (briefData.openDecisions as Array<{ text: string }>) || [];

                    return (
                      <div
                        key={v.id}
                        className="br-version-alert-version"
                      >
                        <div className="br-version-alert-meta">
                          <span className="br-version-alert-version-number">
                            V{v.versionNumber}
                          </span>
                          <span className="br-version-alert-title">
                            {v.title ?? "Untitled"}
                          </span>
                          {v.isApproved && (
                            <span className="br-version-alert-approved-badge">APPROVED</span>
                          )}
                          <span className="br-version-alert-date">
                            {new Date(v.createdAt).toLocaleDateString()}
                          </span>
                          {v.approvedAt && (
                            <span className="br-version-alert-approved-date">
                              Approved {new Date(v.approvedAt).toLocaleDateString()}
                            </span>
                          )}
                        </div>

                        <div className="br-version-alert-section">
                          <span className="br-version-alert-label">Original Client Request</span>
                          <p className="br-version-alert-text">{v.originalRequest}</p>
                        </div>

                        {requirements.length > 0 && (
                          <div className="br-version-alert-section">
                            <span className="br-version-alert-label">Requirements ({requirements.length})</span>
                            <ul className="br-version-alert-list">
                              {requirements.map((req) => (
                                <li key={req.id} className="br-version-alert-list-item">
                                  <strong>{req.title || "Requirement"}</strong>
                                  {req.description && <p className="br-version-alert-req-desc">{req.description}</p>}
                                  {req.evidence && <p className="br-version-alert-evidence">Evidence: {req.evidence}</p>}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {deliverables.length > 0 && (
                          <div className="br-version-alert-section">
                            <span className="br-version-alert-label">Deliverables ({deliverables.length})</span>
                            <ul className="br-version-alert-list">
                              {deliverables.map((d, i) => (
                                <li key={i} className="br-version-alert-list-item">{d}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {outOfScope.length > 0 && (
                          <div className="br-version-alert-section">
                            <span className="br-version-alert-label">Out of Scope ({outOfScope.length})</span>
                            <ul className="br-version-alert-list">
                              {outOfScope.map((o, i) => (
                                <li key={i} className="br-version-alert-list-item">{o}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {openDecisions.length > 0 && (
                          <div className="br-version-alert-section">
                            <span className="br-version-alert-label">Open Decisions ({openDecisions.length})</span>
                            <ul className="br-version-alert-list">
                              {openDecisions.map((d, i) => (
                                <li key={i} className="br-version-alert-list-item">{d.text}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {assumptions.length > 0 && (
                          <div className="br-version-alert-section">
                            <span className="br-version-alert-label">Assumptions ({assumptions.length})</span>
                            <ul className="br-version-alert-list">
                              {assumptions.map((a, i) => (
                                <li key={i} className="br-version-alert-list-item">{a}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {view === "compareVersions" && selectedProject && compareVersionIds && (
            <div className="br-version-compare-view">
              <div className="br-version-compare-header">
                <button
                  type="button"
                  className="br-outline-btn"
                  onClick={() => navigateTo("version")}
                >
                  ← Back to Version History
                </button>
                <h2>Version Comparison</h2>
              </div>

              {(() => {
                const vA = selectedProject.versions.find((x) => x.id === compareVersionIds[0]);
                const vB = selectedProject.versions.find((x) => x.id === compareVersionIds[1]);
                if (!vA || !vB) return null;
                const [older, newer] = vA.versionNumber <= vB.versionNumber ? [vA, vB] : [vB, vA];
                const olderBd = (older.briefData || {}) as Record<string, unknown>;
                const newerBd = (newer.briefData || {}) as Record<string, unknown>;

                const oldReqs = ((olderBd.requirements as BriefRequirement[]) || []).map((r) => (r.title || r.description || r.id).trim());
                const newReqs = ((newerBd.requirements as BriefRequirement[]) || []).map((r) => (r.title || r.description || r.id).trim());
                const oldDelivs = ((olderBd.deliverables as string[]) || []).map((d) => d.trim());
                const newDelivs = ((newerBd.deliverables as string[]) || []).map((d) => d.trim());
                const oldAssumps = ((olderBd.assumptions as string[]) || []).map((a) => a.trim());
                const newAssumps = ((newerBd.assumptions as string[]) || []).map((a) => a.trim());

                const diffList = (oldArr: string[], newArr: string[]) => ({
                  added: newArr.filter((x) => !oldArr.includes(x)),
                  removed: oldArr.filter((x) => !newArr.includes(x)),
                });

                const reqDiff = diffList(oldReqs, newReqs);
                const delivDiff = diffList(oldDelivs, newDelivs);
                const assumpDiff = diffList(oldAssumps, newAssumps);

                return (
                  <div className="br-panel" style={{ marginBottom: "18px" }}>
                    <h3 style={{ margin: "0 0 10px", fontSize: "15px", fontWeight: 900, color: "#2b1014" }}>
                      Tracked Changes: V{older.versionNumber} → V{newer.versionNumber}
                    </h3>
                    <div className="br-impact-grid">
                      <div className="br-impact-card">
                        <h4>Requirements</h4>
                        <p style={{ fontSize: "12px", fontWeight: 700, color: "#23945c", margin: "4px 0" }}>
                          +{reqDiff.added.length} Added · -{reqDiff.removed.length} Removed
                        </p>
                        {reqDiff.added.map((item) => (
                          <div key={`ra-${item}`} style={{ fontSize: "12px", color: "#166534" }}>+ {item}</div>
                        ))}
                        {reqDiff.removed.map((item) => (
                          <div key={`rr-${item}`} style={{ fontSize: "12px", color: "#991b1b" }}>- {item}</div>
                        ))}
                        {reqDiff.added.length === 0 && reqDiff.removed.length === 0 && (
                          <div style={{ fontSize: "12px", color: "#786b64" }}>No requirement changes</div>
                        )}
                      </div>
                      <div className="br-impact-card">
                        <h4>Deliverables</h4>
                        <p style={{ fontSize: "12px", fontWeight: 700, color: "#23945c", margin: "4px 0" }}>
                          +{delivDiff.added.length} Added · -{delivDiff.removed.length} Removed
                        </p>
                        {delivDiff.added.map((item) => (
                          <div key={`da-${item}`} style={{ fontSize: "12px", color: "#166534" }}>+ {item}</div>
                        ))}
                        {delivDiff.removed.map((item) => (
                          <div key={`dr-${item}`} style={{ fontSize: "12px", color: "#991b1b" }}>- {item}</div>
                        ))}
                        {delivDiff.added.length === 0 && delivDiff.removed.length === 0 && (
                          <div style={{ fontSize: "12px", color: "#786b64" }}>No deliverable changes</div>
                        )}
                      </div>
                      <div className="br-impact-card">
                        <h4>Assumptions</h4>
                        <p style={{ fontSize: "12px", fontWeight: 700, color: "#23945c", margin: "4px 0" }}>
                          +{assumpDiff.added.length} Added · -{assumpDiff.removed.length} Removed
                        </p>
                        {assumpDiff.added.map((item) => (
                          <div key={`aa-${item}`} style={{ fontSize: "12px", color: "#166534" }}>+ {item}</div>
                        ))}
                        {assumpDiff.removed.map((item) => (
                          <div key={`ar-${item}`} style={{ fontSize: "12px", color: "#991b1b" }}>- {item}</div>
                        ))}
                        {assumpDiff.added.length === 0 && assumpDiff.removed.length === 0 && (
                          <div style={{ fontSize: "12px", color: "#786b64" }}>No assumption changes</div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="br-version-compare-grid">
                {compareVersionIds.map((versionId) => {
                  const v = selectedProject.versions.find((x) => x.id === versionId);
                  if (!v) return null;

                  const briefData = v.briefData as Record<string, unknown> || {};
                  const requirements = (briefData.requirements as Array<{
                    id: string;
                    title?: string | null;
                    description?: string | null;
                    status?: string | null;
                    evidence?: string | null;
                    reason?: string | null;
                  }>) || [];
                  const deliverables = (briefData.deliverables as string[]) || [];
                  const assumptions = (briefData.assumptions as string[]) || [];

                  return (
                    <div key={v.id} className="br-version-compare-card">
                      <div className="br-version-compare-card-header">
                        <h3>V{v.versionNumber}</h3>
                        <span className="br-version-compare-badge">
                          {v.isApproved ? "APPROVED" : "DRAFT"}
                        </span>
                      </div>
                      <div className="br-version-compare-meta">
                        <span>{new Date(v.createdAt).toLocaleDateString()}</span>
                        {v.approvedAt && (
                          <span>Approved {new Date(v.approvedAt).toLocaleDateString()}</span>
                        )}
                      </div>
                      <div className="br-version-compare-section">
                        <span className="br-version-compare-label">Original Request</span>
                        <p className="br-version-compare-text">{v.originalRequest}</p>
                      </div>
                      <div className="br-version-compare-section">
                        <span className="br-version-compare-label">Requirements ({requirements.length})</span>
                        <ul className="br-version-compare-list">
                          {requirements.map((req) => (
                            <li key={req.id} className="br-version-compare-list-item">
                              <span className="br-version-compare-req-title">
                                {req.title || "Untitled Requirement"}
                              </span>
                              {req.description && (
                                <span className="br-version-compare-req-desc">
                                  {req.description.slice(0, 100)}{req.description.length > 100 ? "..." : ""}
                                </span>
                              )}
                            </li>
                          ))}
                          {requirements.length === 0 && (
                            <li className="br-version-compare-list-item br-version-compare-empty">No requirements</li>
                          )}
                        </ul>
                      </div>
                      <div className="br-version-compare-section">
                        <span className="br-version-compare-label">Deliverables ({deliverables.length})</span>
                        <ul className="br-version-compare-list">
                          {deliverables.map((d) => (
                            <li key={d} className="br-version-compare-list-item">{d}</li>
                          ))}
                          {deliverables.length === 0 && (
                            <li className="br-version-compare-list-item br-version-compare-empty">No deliverables</li>
                          )}
                        </ul>
                      </div>
                      <div className="br-version-compare-section">
                        <span className="br-version-compare-label">Assumptions ({assumptions.length})</span>
                        <ul className="br-version-compare-list">
                          {assumptions.map((a, i) => (
                            <li key={i} className="br-version-compare-list-item">{a}</li>
                          ))}
                          {assumptions.length === 0 && (
                            <li className="br-version-compare-list-item br-version-compare-empty">No assumptions</li>
                          )}
                        </ul>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="br-version-compare-actions">
                <button
                  type="button"
                  className="br-outline-btn"
                  onClick={() => setView("version")}
                >
                  Back to History
                </button>
              </div>
            </div>
          )}

          {view === "comparison" && selectedProject && (
            <div className="br-scopeguard-assumptions">
              <AssumptionRegister
                assumptions={(selectedProject.assumptions || []).map((a) => ({
                  id: a.id,
                  assumptionText: a.assumptionText,
                  supportingEvidence: a.supportingEvidence,
                  reasonForClassification: a.reasonForClassification,
                  relatedRequirementId: a.relatedRequirementId,
                  status: a.status,
                  resolutionNotes: a.resolutionNotes,
                  createdAt: a.createdAt,
                  updatedAt: a.updatedAt,
                }))}
                onAdd={handleAssumptionAdd}
                onUpdate={handleAssumptionUpdate}
                loading={loading}
              />
            </div>
          )}

          <div className="br-panel br-sg-howto">
            <div className="br-panel-heading">
              <div className="br-panel-icon">
                <span>🧭</span>
              </div>
              <div>
                <h3>How to Use ScopeGuard</h3>
                <p>Follow these 6 steps to detect scope creep, track assumptions, and approve new baselines.</p>
              </div>
            </div>
            <div className="br-sg-howto-timeline">
              {[
                {
                  num: "01",
                  title: "Open a Project",
                  body: "Click any project row under Your Available Projects to expand its approved baselines, or click Create New Project in the top bar.",
                  tip: "Tip: Projects created in BriefReady appear here automatically with V1 approved.",
                },
                {
                  num: "02",
                  title: "Check Dependency Graph",
                  body: "Click Graph on a project row (or preview any brief with the Eye icon) to see how requirements, deliverables, and components connect.",
                  tip: "Tip: Click any node inside the graph to highlight its downstream blast radius.",
                },
                {
                  num: "03",
                  title: "Compare a New Request",
                  body: "Click an approved baseline (e.g., V1), paste the client's revised request in New Client Request, and click Start Scope Comparison.",
                  tip: "Tip: ScopeGuard compares semantic meaning so paraphrases aren't misclassified as new scope.",
                },
                {
                  num: "04",
                  title: "Review Changes & Assumptions",
                  body: "Mark each detected change as Accept, Reject, or Needs Clarification, and confirm or reject items in the Assumption Register.",
                  tip: "Tip: Resolve any Needs Clarification items before creating a new version.",
                },
                {
                  num: "05",
                  title: "Create New Version",
                  body: "Optionally enter a version name at the bottom of Change Review and click Create New Version to save accepted changes as a draft (e.g., V2).",
                  tip: "Tip: Rejected changes are excluded from the new version while keeping their audit record.",
                },
                {
                  num: "06",
                  title: "Approve & Compare Versions",
                  body: "Open Versions in the top bar, click Approve Baseline on your new draft version so it can be used for future comparisons, or click Compare Latest vs Previous.",
                  tip: "Tip: Once approved, V2 becomes selectable as a baseline under Your Available Projects.",
                },
              ].map((step, idx) => {
                const isActive = activeSgStep === idx;
                return (
                  <button
                    key={step.num}
                    type="button"
                    className={`br-sg-howto-step ${isActive ? "is-active" : ""}`}
                    style={{ animationDelay: `${idx * 65}ms` }}
                    onMouseEnter={() => setActiveSgStep(idx)}
                    onFocus={() => setActiveSgStep(idx)}
                    onClick={() => setActiveSgStep(idx)}
                  >
                    <span className="br-sg-howto-num">{step.num}</span>
                    <div className="br-sg-howto-body">
                      <div className="br-sg-howto-head">
                        <h4>{step.title}</h4>
                        <span className="br-sg-howto-badge">{isActive ? "Active" : "Details"}</span>
                      </div>
                      <p>{step.body}</p>
                      <div className={`br-sg-howto-tip ${isActive ? "open" : ""}`}>
                        <span>{step.tip}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <style jsx global>{`
        .br-scopeguard-container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 40px 20px;
          display: grid;
          gap: 24px;
        }

        .br-scopeguard-page .br-header {
          position: relative;
          z-index: 2;
          max-width: 1440px;
          margin: 0 auto;
          padding: 20px 5.5%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 24px;
        }

        .br-scopeguard-page .br-header-left {
          display: flex;
          align-items: center;
          gap: 14px;
        }

        .br-scopeguard-page .br-logo {
          gap: 9px;
        }

        .br-scopeguard-page .br-logo-mark {
          display: grid;
          place-items: center;
          width: 34px;
          height: 34px;
          border: 2px solid var(--ink);
          border-radius: 11px;
          background: var(--cream);
          color: var(--ink);
          font-size: 14px;
        }

        .br-scopeguard-page .br-nav {
          display: flex;
          align-items: center;
          gap: 18px;
          margin-left: auto;
        }

        .br-scopeguard-page .br-history-nav-btns {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 3px;
          border-radius: 99px;
          background: rgba(255, 247, 237, 0.55);
          border: 1px solid rgba(43, 16, 20, 0.14);
        }

        .br-scopeguard-page .br-nav button.br-history-nav-btn {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 6px 12px;
          border-radius: 99px;
          border: none;
          background: transparent;
          color: var(--ink);
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
          transition: background 0.15s, box-shadow 0.15s;
        }

        .br-scopeguard-page .br-nav button.br-history-nav-btn::after {
          display: none;
        }

        .br-scopeguard-page .br-nav button.br-history-nav-btn:hover:not(:disabled) {
          background: var(--cream);
          box-shadow: 0 3px 10px #2b101414;
        }

        .br-scopeguard-page .br-nav button.br-history-nav-btn:disabled {
          opacity: 0.35;
          cursor: not-allowed;
        }

        .br-scopeguard-page .br-nav button.br-create-project-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 9px 16px;
          border-radius: 99px;
          border: 0;
          background: var(--ink);
          color: var(--cream);
          font-size: 13px;
          font-weight: 800;
          box-shadow: 0 7px 18px #2b101424;
          cursor: pointer;
          transition: transform 0.2s, opacity 0.2s;
          white-space: nowrap;
        }

        .br-scopeguard-page .br-nav button.br-create-project-btn::after {
          display: none;
        }

        .br-scopeguard-page .br-nav button.br-create-project-btn:hover {
          opacity: 0.92;
          transform: translateY(-1px);
        }

        .br-scopeguard-page .br-nav button:not(.br-history-nav-btn):not(.br-create-project-btn) {
          padding: 8px 0 10px;
          border: 0;
          background: none;
          color: var(--ink);
          font-size: 13px;
          font-weight: 800;
          white-space: nowrap;
        }

        .br-scopeguard-page .br-brief-pill {
          text-decoration: none;
          border-radius: 99px;
          padding: 10px 17px;
          background: var(--cream);
          color: var(--ink);
          font-size: 13px;
          font-weight: 800;
          box-shadow: 0 7px 18px #2b10141c;
          transition: transform 0.2s, box-shadow 0.2s;
        }

        .br-scopeguard-page .br-brief-pill:hover {
          transform: translateY(-1px);
          box-shadow: 0 10px 22px #2b101426;
        }

        .br-scopeguard-page .br-kicker {
          max-width: 1200px;
          margin: 18px auto 0;
          padding: 0 20px;
          display: flex;
          align-items: center;
          gap: 12px;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.18em;
          color: var(--ink);
        }

        .br-scopeguard-page .br-kicker .br-star {
          font-size: 20px;
          color: var(--ink);
        }

        .br-scopeguard-page .br-kicker i {
          width: 34px;
          height: 1px;
          background: var(--ink);
          opacity: 0.55;
        }

        @media (max-width: 900px) {
          .br-scopeguard-page .br-header {
            flex-wrap: wrap;
            padding: 16px 20px;
          }
          .br-scopeguard-page .br-nav {
            order: 3;
            width: 100%;
            margin-left: 0;
            justify-content: flex-start;
            flex-wrap: wrap;
          }
        }

        .br-scopeguard-page .br-panel-heading {
          display: flex;
          align-items: center;
          justify-content: flex-start;
          gap: 14px;
          padding: 14px 18px;
          border-radius: 12px;
          background: #f5efe8;
          border: 1px solid #e4dad1;
          margin-bottom: 14px;
        }

        .br-scopeguard-page .br-panel-heading > div:last-child {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 2px;
        }

        .br-scopeguard-page .br-panel-heading h3 {
          margin: 0;
          font-size: 16px;
          font-weight: 800;
          color: #2b1014;
        }

        .br-scopeguard-page .br-panel-heading p {
          margin: 0;
          font-size: 12px;
          color: #6f625a;
        }

        .br-scopeguard-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 24px;
          width: 100%;
        }

        .br-scopeguard-comparison {
          display: grid;
          gap: 24px;
        }
        .br-brief-pill {
          display: flex;
          align-items: center;
          gap: 10px;
          border: 0;
          border-radius: 99px;
          padding: 10px 13px 10px 17px;
          background: var(--cream);
          color: var(--ink);
          font-size: 13px;
          font-weight: 800;
          box-shadow: 0 7px 18px #2b10141c;
          white-space: nowrap;
          transition: transform 0.25s cubic-bezier(0.2, 0.7, 0.1, 1), box-shadow 0.25s;
        }

        .br-comparison-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 16px;
          margin-bottom: 20px;
        }

        .br-comparison-header h2 {
          margin: 0;
          font-size: 24px;
          font-weight: 800;
          letter-spacing: -0.04em;
        }

        .br-comparison-header p {
          margin: 4px 0 0;
          color: #766b65;
          font-size: 13px;
        }

        .br-comparison-requests {
          display: grid;
          grid-template-columns: 1fr;
          gap: 18px;
          margin-bottom: 20px;
          width: 100%;
        }

        .br-original-request {
          margin: 0;
          padding: 12px 14px;
          border-left: 3px solid #23945c;
          background: #faf6f1;
          border-radius: 8px;
          font-size: 14px;
          line-height: 1.55;
          color: #2b1014;
        }

        .br-request-input-panel {
          width: 100%;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .br-textarea {
          width: 100%;
          box-sizing: border-box;
          padding: 12px 14px;
          border: 1.5px solid #e0d6cd;
          border-radius: 10px;
          background: #ffffff;
          font-size: 14px;
          line-height: 1.5;
          color: #2b1014;
          font-family: inherit;
          resize: vertical;
          transition: border-color 0.15s, box-shadow 0.15s;
        }

        .br-textarea:focus {
          outline: none;
          border-color: #2b1014;
          box-shadow: 0 0 0 3px rgba(43, 16, 20, 0.08);
        }

        .br-char-count {
          font-size: 11px;
          font-weight: 700;
          color: #8c7a70;
          text-align: right;
          margin-top: -6px;
        }

        .br-request-actions {
          display: flex;
          justify-content: flex-end;
          padding-top: 4px;
        }

        .br-request-panel {
          border: 3px solid #2b10141c;
          border-radius: 12px;
          padding: 16px;
          background: #fffdfa;
        }

        .br-request-panel h4 {
          margin: 0 0 10px;
          font-size: 13px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: #987b75;
        }

        .br-original-request {
          margin: 0;
          padding: 12px;
          border-left: 3px solid #df987e;
          background: #faf6f2;
          color: #5e514a;
          font-size: 12px;
          line-height: 1.5;
          white-space: pre-wrap;
        }

        .br-comparison-results {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 16px;
        }

        .br-scopeguard-review {
          display: grid;
          gap: 24px;
        }

        .br-review-header {
          margin-bottom: 20px;
        }

        .br-review-header h2 {
          margin: 0;
          font-size: 24px;
          font-weight: 800;
          letter-spacing: -0.04em;
        }

        .br-review-header p {
          margin: 6px 0 0;
          color: #766b65;
          font-size: 13px;
        }

        .br-review-actions {
          display: flex;
          gap: 12px;
          margin-top: 20px;
        }

        .br-review-note {
          margin-top: 16px;
          padding: 12px;
          border-radius: 8px;
          background: #fff3df;
          color: #815b22;
          font-size: 12px;
          line-height: 1.5;
        }

        .br-scopeguard-versions,
        .br-scopeguard-assumptions {
          display: grid;
          gap: 24px;
        }

        .br-outline-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          border: 1px solid #2b1014;
          border-radius: 99px;
          padding: 10px 16px;
          background: transparent;
          color: #2b1014;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
        }

        .br-outline-btn:hover {
          background: #f8f4ef;
        }

        .br-btn-primary {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          border: 0;
          border-radius: 99px;
          padding: 12px 20px;
          background: #2b1014;
          color: #fff7ed;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
        }

        .br-btn-primary:hover:not(:disabled) {
          background: #1a0a0d;
        }

        .br-btn-primary:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        @media (max-width: 768px) {
          .br-scopeguard-grid {
            grid-template-columns: 1fr;
          }
          .br-comparison-requests {
            grid-template-columns: 1fr;
          }
          .br-comparison-results {
            grid-template-columns: 1fr;
          }
          .br-review-actions {
            flex-direction: column;
          }
        }

        .br-intake-header {
          size: 100%;
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 16px;
        }

        .br-project-create-form {
          display: grid;
          gap: 16px;
          margin-top: 16px;
        }

        .br-label {
          display: block;
          margin: 16px 0 6px;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #987b75;
        }

        .br-create-note {
          margin-top: 16px;
          padding: 12px;
          border-radius: 8px;
          background: #fff3df;
          color: #815b22;
          font-size: 12px;
          line-height: 1.5;
        }

        /* Two-level BaselineSelector styles */
        .br-back-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          border: 1px solid #d4c8bd;
          border-radius: 8px;
          padding: 8px 14px;
          background: #fff;
          color: #2b1014;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
          margin-bottom: 20px;
          transition: all 0.2s;
        }

        .br-back-btn:hover:not(:disabled) {
          border-color: #2b1014;
          background: #f8f4ef;
        }

        .br-back-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .br-baseline-project-card {
          border: 1px solid #d4c8bd;
          border-radius: 12px;
          padding: 16px;
          background: #faf9f6;
          cursor: pointer;
          transition: all 0.2s;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .br-baseline-project-card:hover {
          border-color: #2b1014;
          background: #f8f4ef;
          transform: translateY(-2px);
        }

        .br-baseline-project-card.br-no-approved {
          border-color: #e2d1c4;
          background: #f7f3f0;
          cursor: default;
        }

        .br-baseline-project-card.br-no-approved:hover {
          border-color: #e2d1c4;
          background: #f7f3f0;
          transform: none;
        }

        .br-project-card-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
        }

        .br-project-card-info h4 {
          margin: 0;
          font-size: 18px;
          font-weight: 900;
          color: #2b1014;
        }

        .br-project-client {
          display: inline-block;
          margin-top: 6px;
          padding: 4px 10px;
          border-radius: 4px;
          background: #e8e2db;
          color: #6f625a;
          font-size: 11px;
          font-weight: 700;
        }

        .br-project-card-description {
          margin: 0;
          font-size: 13px;
          color: #786b64;
          line-height: 1.4;
        }

        .br-project-no-versions {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 12px;
          border-radius: 8px;
          background: #fff3df;
          color: #815b22;
          font-size: 12px;
          font-weight: 600;
        }

        .br-project-versions-preview {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .br-versions-label {
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #987b75;
        }

        .br-version-preview-item {
          display: flex;
          gap: 12px;
          padding: 8px 0;
          border-bottom: 1px solid #e8e2db;
          font-size: 13px;
          color: #2b1014;
        }

        .br-version-preview-number {
          font-weight: 900;
          color: #23945c;
          min-width: 30px;
        }

        .br-version-preview-date {
          color: #987b75;
          font-size: 12px;
        }

        .br-select-project-btn {
          margin-top: 12px;
          padding: 10px 16px;
          border: 1px solid #2b1014;
          border-radius: 8px;
          background: #2b1014;
          color: #fff7ed;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
          transition: all 0.2s;
        }

        .br-select-project-btn:hover {
          background: #1a0a0d;
        }

        .br-version-cards-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
          gap: 16px;
          margin-top: 16px;
        }

        .br-version-card {
          border: 1px solid #d4c8bd;
          border-radius: 12px;
          padding: 20px;
          background: #fff;
          cursor: pointer;
          transition: all 0.2s;
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        .br-version-card:hover {
          border-color: #2b1014;
          background: #f8f4ef;
          transform: translateY(-2px);
        }

        .br-version-card-header {
          display: flex;
          align-items: center;
          gap: 24px;
          flex-wrap: wrap;
        }

        .br-version-card-number {
          font-size: 22px;
          font-weight: 900;
          color: #23945c;
          white-space: nowrap;
          padding-right: 12px;
        }

        .br-version-card-title {
          font-size: 15px;
          font-weight: 900;
          color: #2b1014;
          white-space: nowrap;
          padding-left: 8px;
        }

        .br-version-card-status {
          display: inline-flex;
          align-items: center;
          font-size: 11px;
          font-weight: 900;
          color: #23945c;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          white-space: nowrap;
        }

        .br-version-eye-btn {
          margin-left: auto;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 30px;
          height: 30px;
          border-radius: 8px;
          border: 1px solid #e0d6cd;
          background: #faf6f1;
          color: #5b4d47;
          cursor: pointer;
          transition: all 0.15s;
          flex-shrink: 0;
        }

        .br-version-eye-btn:hover:not(:disabled) {
          border-color: #2b1014;
          background: #2b1014;
          color: #ffffff;
        }

        .br-version-eye-btn:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }

        .br-version-card-meta {
          display: flex;
          gap: 16px;
          font-size: 11px;
          font-weight: 700;
          color: #786b64;
        }

        .br-version-card-date {
          white-space: nowrap;
        }

        .br-version-card-label {
          display: block;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #987b75;
          margin-bottom: 6px;
        }

        .br-version-card-request-text {
          margin: 0;
          font-size: 13px;
          color: #2b1014;
          line-height: 1.5;
          padding: 12px;
          border-radius: 8px;
          background: #faf9f6;
          border: 1px solid #e8e2db;
          white-space: pre-wrap;
        }

        .br-version-card-brief-preview {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .br-brief-preview {
          display: flex;
          flex-direction: column;
          gap: 10px;
          border: 1px solid #e8e2db;
          border-radius: 8px;
          padding: 14px;
          background: #faf9f6;
        }

        .br-brief-section {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .br-brief-section-title {
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #987b75;
        }

        .br-brief-list {
          margin: 0;
          padding-left: 18px;
          list-style: disc;
          color: #2b1014;
          font-size: 12px;
          line-height: 1.5;
        }

        .br-brief-list-item {
          margin-bottom: 4px;
        }

        @media (max-width: 768px) {
          .br-version-cards-grid {
            grid-template-columns: 1fr;
          }
        }

        /* Accordion BaselineSelector styles */
        .br-projects-panel {
          background: linear-gradient(180deg, #fffdfa 0%, #faf6f1 100%);
          border: 1px solid #e4dad1;
          box-shadow: 0 10px 30px rgba(43, 16, 20, 0.05);
        }

        .br-projects-panel-icon {
          background: #f3ece4;
          color: #2b1014;
          border: 1px solid #e2d6ca;
        }

        .br-accordion-projects {
          display: flex;
          flex-direction: column;
          gap: 10px;
          margin-top: 16px;
        }

        .br-accordion-project {
          border: 1px solid #e2d8ce;
          border-radius: 12px;
          background: #ffffff;
          overflow: hidden;
          transition: border-color 0.2s, box-shadow 0.2s;
        }

        .br-accordion-project:hover {
          border-color: #c8b9ab;
          box-shadow: 0 4px 14px rgba(43, 16, 20, 0.06);
        }

        .br-accordion-project-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 14px 18px;
          cursor: pointer;
          transition: background 0.2s;
        }

        .br-accordion-project-header:hover {
          background: #faf6f1;
        }

        .br-accordion-header-row {
          display: flex;
          align-items: center;
          gap: 12px;
          width: 100%;
        }

        .br-project-title-group {
          display: flex;
          align-items: center;
          gap: 10px;
          flex: 1;
          min-width: 0;
          flex-wrap: wrap;
        }

        .br-accordion-header-row h4 {
          margin: 0;
          font-size: 16px;
          font-weight: 800;
          color: #2b1014;
          letter-spacing: -0.01em;
        }

        /* Create New Project Modal */
        .br-create-project-modal {
          border: 1px solid #dfd4c9;
          box-shadow: 0 24px 60px rgba(43, 16, 20, 0.22);
          border-radius: 16px;
          background: #fffdfa;
        }

        .br-create-modal-header {
          padding: 20px 24px 16px;
          border-bottom: 1px solid #ece3da;
          background: #faf6f1;
        }

        .br-create-modal-title-wrap {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .br-modal-icon-badge {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 38px;
          height: 38px;
          border-radius: 10px;
          background: #2b1014;
          color: #ffffff;
          flex-shrink: 0;
        }

        .br-modal-subtitle {
          margin: 2px 0 0;
          font-size: 12px;
          color: #786b64;
        }

        .br-create-modal-body {
          padding: 20px 24px 24px;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .br-modal-field {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .br-label-opt {
          font-weight: 600;
          text-transform: none;
          letter-spacing: 0;
          color: #987b75;
        }

        .br-modal-input {
          width: 100%;
          padding: 10px 14px;
          border: 1.5px solid #e0d6cd;
          border-radius: 10px;
          background: #ffffff;
          font-size: 14px;
          color: #2b1014;
          transition: border-color 0.15s, box-shadow 0.15s;
          box-sizing: border-box;
        }

        .br-modal-input:focus {
          outline: none;
          border-color: #2b1014;
          box-shadow: 0 0 0 3px rgba(43, 16, 20, 0.08);
        }

        .br-modal-textarea {
          resize: vertical;
          min-height: 84px;
          font-family: inherit;
        }

        .br-modal-footer {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          padding-top: 12px;
          border-top: 1px solid #ece3da;
        }

        .br-accordion-project-info {
          display: flex;
          align-items: center;
          gap: 12px;
          flex: 1;
        }

        .br-accordion-arrow {
          font-size: 12px;
          font-weight: 900;
          color: #6f625a;
          transition: transform 0.2s;
        }

        .br-accordion-project-info h4 {
          margin: 0;
          font-size: 18px;
          font-weight: 900;
          color: #2b1014;
        }

        .br-project-client {
          display: inline-block;
          padding: 4px 10px;
          border-radius: 4px;
          background: #e8e2db;
          color: #6f625a;
          font-size: 11px;
          font-weight: 700;
        }

        .br-project-version-count {
          font-size: 12px;
          font-weight: 800;
          color: #23945c;
        }

        .br-accordion-project-actions {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .br-no-versions-badge {
          padding: 4px 10px;
          border-radius: 4px;
          background: #e2d1c4;
          color: #815b22;
          font-size: 11px;
          font-weight: 700;
        }

        .br-graph-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: #f0fdf6;
          border: 1px solid #23945c;
          border-radius: 6px;
          padding: 6px 12px;
          color: #166534;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
          transition: all 0.2s;
          white-space: nowrap;
        }

        .br-graph-btn:hover:not(:disabled) {
          background: #23945c;
          color: #ffffff;
        }

        .br-graph-btn:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }

        .br-delete-btn {
          background: transparent;
          border: 1px solid #d4c8bd;
          border-radius: 6px;
          padding: 6px 10px;
          color: #d75b55;
          font-size: 14px;
          cursor: pointer;
          transition: all 0.2s;
        }

        .br-delete-btn:hover:not(:disabled) {
          background: #fdeaea;
          border-color: #d75b55;
        }

        .br-delete-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .br-delete-confirm {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 6px 10px;
          background: #fff3df;
          border: 1px solid #dfa52a;
          border-radius: 6px;
          font-size: 12px;
          color: #815b22;
          font-weight: 600;
        }

        .br-delete-confirm-yes {
          background: #d75b55;
          color: #fff;
          border: none;
          border-radius: 4px;
          padding: 4px 12px;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }

        .br-delete-confirm-yes:hover {
          background: #b94a44;
        }

        .br-delete-confirm-no {
          background: transparent;
          color: #987b75;
          border: 1px solid #d4c8bd;
          border-radius: 4px;
          padding: 4px 12px;
          font-size: 12px;
          cursor: pointer;
        }

        .br-delete-confirm-no:hover {
          background: #f0eae2;
        }

        .br-accordion-versions-body {
          padding: 0 20px 20px;
          border-top: 1px solid #e8e2db;
          animation: slideDown 0.3s ease-out;
        }

        @keyframes slideDown {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .br-versions-section-label {
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #32eb28;
          margin-bottom: 12px;
          margin-left: 16px;
        }

        .br-version-list {
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        .br-version-card {
          border: 1px solid #d4c8bd;
          border-radius: 10px;
          padding: 16px;
          background: #fff;
          cursor: pointer;
          transition: all 0.2s;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .br-version-card:hover {
          border-color: #2b1014;
          background: #f8f4ef;
        }

        .br-version-card.br-version-selected {
          border-color: #23945c;
          background: #f0fdf6;
        }

        .br-version-card-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 12px;
        }

        .br-version-card-number {
          font-size: 22px;
          font-weight: 900;
          color: #23945c;
        }

        .br-version-card-title {
          font-size: 15px;
          font-weight: 900;
          color: #2b1014;
        }

        .br-version-card-status {
          font-size: 10px;
          font-weight: 900;
          color: #23945c;
          text-transform: uppercase;
          letter-spacing: 0.08em;
        }

        .br-version-card-meta {
          display: flex;
          gap: 16px;
          font-size: 11px;
          font-weight: 700;
          color: #786b64;
        }

        .br-version-card-date {
          white-space: nowrap;
        }

        .br-version-brief-details {
          margin-top: 12px;
          padding: 16px;
          border: 1px solid #e8e2db;
          border-radius: 10px;
          background: #faf9f6;
          animation: fadeIn 0.3s ease-out;
        }

        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        .br-brief-section-label {
          display: block;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #987b75;
          margin-bottom: 8px;
        }

        .br-brief-request-text {
          margin: 0;
          font-size: 13px;
          color: #2b1014;
          line-height: 1.5;
          padding: 12px;
          border-radius: 8px;
          background: #fff;
          border: 1px solid #e8e2db;
          white-space: pre-wrap;
        }

        .br-brief-preview-container {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .br-brief-section {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .br-brief-section-title {
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #987b75;
        }

        .br-brief-list {
          margin: 0;
          padding-left: 18px;
          list-style: disc;
          color: #2b1014;
          font-size: 12px;
          line-height: 1.5;
        }

        .br-brief-list-item {
          margin-bottom: 4px;
        }

        .br-version-action {
          margin-top: 16px;
          display: flex;
          justify-content: flex-end;
        }

        .br-compare-btn {
          background: #2b1014;
        }

        .br-compare-btn:hover:not(:disabled) {
          background: #1a0a0d;
        }

        .br-header-left {
          display: flex;
          align-items: center;
          gap: 24px;
        }

        
        .br-create-project-btn {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          border: 0;
          border-radius: 99px;
          padding: 10px 13px 10px 17px;
          margin: 0;
          background: var(--cream);
          color: var(--ink);
          font-size: 13px;
          font-weight: 800;
          text-decoration: none;
          box-shadow: 0 7px 18px #2b10141c;
          white-space: nowrap;
          cursor: pointer;
          transition: transform 0.25s cubic-bezier(0.2, 0.7, 0.1, 1), box-shadow 0.25s;
        }

        .br-create-project-btn:hover {
          text-decoration: none;
          transform: translateY(-1px);
          box-shadow: 0 10px 22px #2b101426;
        }

        .br-create-project-btn:focus-visible {
          outline: 2px solid var(--ink);
          outline-offset: 2px;
        }

        /* Assumption History Panel */
        .br-history-panel {
          animation: slideDown 0.3s ease-out;
        }

        .br-back-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          border: 1px solid #d4c8bd;
          border-radius: 8px;
          padding: 8px 14px;
          background: #fff;
          color: #2b1014;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
          margin-bottom: 20px;
          transition: all 0.2s;
        }

        .br-back-btn:hover {
          border-color: #2b1014;
          background: #f8f4ef;
        }

        .br-loading-state {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 20px;
          color: #987b75;
          font-size: 13px;
        }

        .br-history-timeline {
          display: flex;
          flex-direction: column;
          gap: 16px;
          margin-top: 16px;
        }

        .br-history-timeline-item {
          display: flex;
          flex-direction: column;
          gap: 8px;
          padding: 16px;
          border: 1px solid #e8e2db;
          border-radius: 10px;
          background: #faf9f6;
        }

        .br-history-event {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .br-history-event-meta {
          display: flex;
          gap: 12px;
          font-size: 11px;
          font-weight: 700;
          color: #786b64;
        }

        .br-history-event-date {
          white-space: nowrap;
        }

        .br-history-event-by {
          color: #987b75;
        }

        .br-history-event-reason {
          font-size: 13px;
          color: #2b1014;
          font-weight: 600;
        }

        .br-history-field-changes {
          display: flex;
          flex-direction: column;
          gap: 8px;
          margin-top: 8px;
          padding-top: 8px;
          border-top: 1px solid #e8e2db;
        }

        .br-history-field-change {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 12px;
        }

        .br-history-field-label {
          font-weight: 800;
          color: #987b75;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          font-size: 10px;
          min-width: 100px;
        }

        .br-history-field-arrow {
          color: #dfa52a;
          font-weight: 900;
        }

        .br-history-field-prev {
          color: #d75b55;
        }

        .br-history-field-new {
          color: #23945c;
          font-weight: 700;
        }

        .br-assumption-btn-history {
          background: transparent;
          border: 1px solid #d4c8bd;
          border-radius: 6px;
          padding: 6px 12px;
          font-size: 12px;
          font-weight: 700;
          color: #6f625a;
          cursor: pointer;
        }

        .br-assumption-btn-history:hover {
          border-color: #2b1014;
          background: #f8f4ef;
          color: #2b1014;
        }

        /* Assumption Register Panel & Cards */
        .br-scopeguard-assumptions {
          margin-top: 24px;
        }

        .br-assumption-panel {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .br-assumption-topbar {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 16px;
          flex-wrap: wrap;
        }

        .br-assumption-filter-bar {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }

        .br-assumption-filter-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 6px 12px;
          border-radius: 999px;
          border: 1px solid #e0d6cd;
          background: #ffffff;
          color: #5b4d47;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.15s;
        }

        .br-assumption-filter-pill:hover {
          border-color: #2b1014;
        }

        .br-assumption-filter-pill.active {
          background: #2b1014;
          border-color: #2b1014;
          color: #ffffff;
        }

        .br-assumption-filter-count {
          font-size: 11px;
          font-weight: 800;
          opacity: 0.8;
        }

        .br-assumption-add,
        .br-assumption-edit {
          border: 1px solid #e0d6cd;
          border-radius: 12px;
          padding: 16px;
          background: #faf6f1;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .br-assumption-form-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
        }

        .br-assumption-form-field {
          display: flex;
          flex-direction: column;
          gap: 5px;
        }

        .br-assumption-form-actions {
          display: flex;
          justify-content: flex-end;
          gap: 8px;
          padding-top: 4px;
        }

        .br-assumption-list {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .br-assumption-item {
          border: 1px solid #e0d6cd;
          border-radius: 12px;
          padding: 16px 18px;
          background: #ffffff;
          box-shadow: 0 2px 8px rgba(43, 16, 20, 0.04);
        }

        .br-assumption-view {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .br-assumption-header-row {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }

        .br-assumption-status {
          padding: 3px 10px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .br-assumption-date {
          margin-left: auto;
          font-size: 11px;
          font-weight: 700;
          color: #8c7a70;
        }

        .br-assumption-text {
          font-size: 14px;
          font-weight: 700;
          color: #2b1014;
          line-height: 1.5;
        }

        .br-assumption-evidence,
        .br-assumption-resolution {
          padding: 8px 12px;
          border-radius: 8px;
          background: #faf6f1;
          border: 1px solid #ece3da;
          font-size: 12px;
          color: #4a3f3a;
          line-height: 1.45;
        }

        .br-assumption-label {
          font-weight: 800;
          color: #2b1014;
        }

        .br-assumption-actions {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
          padding-top: 6px;
          border-top: 1px solid #f2ece5;
        }

        .br-assumption-btn {
          padding: 6px 12px;
          border-radius: 6px;
          border: 1px solid #d4c8bd;
          background: #ffffff;
          color: #2b1014;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.15s;
        }

        .br-assumption-btn:hover:not(:disabled) {
          border-color: #2b1014;
          background: #faf6f1;
        }

        .br-assumption-btn:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }

        .br-assumption-btn-confirm:hover:not(:disabled) {
          border-color: #23945c;
          background: #e6f7ea;
          color: #166534;
        }

        .br-assumption-btn-reject:hover:not(:disabled) {
          border-color: #d75b55;
          background: #fef2f2;
          color: #991b1b;
        }

        .br-history-panel {
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        .br-back-btn {
          align-self: flex-start;
          padding: 6px 12px;
          border-radius: 8px;
          border: 1px solid #d4c8bd;
          background: #ffffff;
          color: #2b1014;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }

        .br-history-timeline {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .br-history-timeline-item {
          border: 1px solid #e0d6cd;
          border-left: 3px solid #2b1014;
          border-radius: 10px;
          padding: 12px 16px;
          background: #ffffff;
        }

        @media (max-width: 640px) {
          .br-assumption-form-grid {
            grid-template-columns: 1fr;
          }
        }

        /* How to Use ScopeGuard — Vertical Interactive Timeline */
        .br-sg-howto-timeline {
          position: relative;
          display: flex;
          flex-direction: column;
          gap: 12px;
          padding-left: 14px;
        }

        .br-sg-howto-timeline::before {
          content: "";
          position: absolute;
          left: 28px;
          top: 22px;
          bottom: 22px;
          width: 2px;
          background: linear-gradient(180deg, #23945c 0%, #e0d6cd 100%);
          border-radius: 2px;
        }

        .br-sg-howto-step {
          position: relative;
          width: 100%;
          text-align: left;
          border: 1.5px solid #e4dad1;
          border-radius: 14px;
          padding: 15px 18px;
          background: #ffffff;
          display: flex;
          align-items: flex-start;
          gap: 14px;
          cursor: pointer;
          transition: transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1), border-color 0.2s, box-shadow 0.25s, background 0.2s;
          animation: brSgStepIn 0.4s ease-out both;
        }

        .br-sg-howto-step:hover {
          transform: translateX(6px);
          border-color: #23945c;
          box-shadow: 0 8px 20px rgba(43, 16, 20, 0.07);
        }

        .br-sg-howto-step.is-active {
          border-color: #2b1014;
          background: #fffdf9;
          transform: translateX(6px);
          box-shadow: 0 10px 26px rgba(43, 16, 20, 0.09);
        }

        .br-sg-howto-num {
          position: relative;
          z-index: 1;
          flex-shrink: 0;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 28px;
          height: 28px;
          border-radius: 999px;
          background: #faf6f1;
          border: 2px solid #2b1014;
          color: #2b1014;
          font-size: 11px;
          font-weight: 900;
          transition: background 0.25s, color 0.25s, border-color 0.25s, transform 0.25s, box-shadow 0.25s;
        }

        .br-sg-howto-step.is-active .br-sg-howto-num {
          background: #23945c;
          border-color: #23945c;
          color: #ffffff;
          transform: scale(1.1);
          box-shadow: 0 0 0 5px rgba(35, 148, 92, 0.16);
        }

        .br-sg-howto-body {
          flex: 1;
          min-width: 0;
        }

        .br-sg-howto-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 4px;
        }

        .br-sg-howto-step h4 {
          margin: 0;
          font-size: 14px;
          font-weight: 800;
          color: #2b1014;
        }

        .br-sg-howto-badge {
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          padding: 3px 9px;
          border-radius: 999px;
          background: #f5efe8;
          color: #6f625a;
          transition: background 0.2s, color 0.2s;
        }

        .br-sg-howto-step.is-active .br-sg-howto-badge {
          background: #2b1014;
          color: #fffaf4;
        }

        .br-sg-howto-step p {
          margin: 0;
          font-size: 12.5px;
          line-height: 1.55;
          color: #5b4d47;
        }

        .br-sg-howto-tip {
          display: grid;
          grid-template-rows: 0fr;
          opacity: 0;
          margin-top: 0;
          transition: grid-template-rows 0.28s ease, opacity 0.25s ease, margin-top 0.25s ease;
        }

        .br-sg-howto-tip.open {
          grid-template-rows: 1fr;
          opacity: 1;
          margin-top: 10px;
        }

        .br-sg-howto-tip > span {
          overflow: hidden;
          display: block;
          padding: 0 12px;
          border-radius: 8px;
          background: #f0fdf6;
          font-size: 12px;
          font-weight: 700;
          color: #166534;
        }

        .br-sg-howto-tip.open > span {
          padding: 8px 12px;
          border-left: 3px solid #23945c;
        }

        @keyframes brSgStepIn {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .br-sg-howto-step,
          .br-sg-howto-num,
          .br-sg-howto-tip {
            animation: none !important;
            transition: none !important;
          }
        }

        @media (max-width: 600px) {
          .br-sg-howto-timeline {
            padding-left: 0;
          }
          .br-sg-howto-timeline::before {
            left: 14px;
          }
        }

        /* Change Analysis Summary & Impact Assessment */
        .br-comparison-results {
          display: flex;
          flex-direction: column;
          gap: 20px;
          margin: 20px 0;
        }

        .br-summary-stats {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
          gap: 12px;
        }

        .br-summary-total {
          border-radius: 12px;
          padding: 16px;
          background: #2b1014;
          color: #fffaf4;
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 4px;
        }

        .br-summary-total strong {
          font-size: 26px;
          font-weight: 900;
          line-height: 1;
        }

        .br-summary-total span {
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          opacity: 0.85;
        }

        .br-summary-stat {
          border: 1px solid #e2d8ce;
          border-radius: 12px;
          padding: 14px 16px;
          background: #ffffff;
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 4px;
          box-shadow: 0 2px 6px rgba(43, 16, 20, 0.03);
        }

        .br-summary-stat strong {
          font-size: 24px;
          font-weight: 900;
          line-height: 1;
        }

        .br-summary-stat span {
          font-size: 11px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: #6f625a;
        }

        .br-impact-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 14px;
        }

        .br-impact-card {
          border: 1px solid #e2d8ce;
          border-radius: 12px;
          padding: 16px;
          background: #ffffff;
          display: flex;
          flex-direction: column;
          gap: 8px;
          box-shadow: 0 2px 8px rgba(43, 16, 20, 0.04);
        }

        .br-impact-card h4 {
          margin: 0;
          font-size: 12px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: #786b64;
        }

        .br-impact-count {
          margin: 0;
          font-size: 26px;
          font-weight: 900;
          color: #2b1014;
          line-height: 1;
        }

        .br-impact-list {
          margin: 4px 0 0;
          padding-left: 16px;
          display: flex;
          flex-direction: column;
          gap: 5px;
          font-size: 12px;
          color: #4a3f3a;
          line-height: 1.45;
        }

        .br-impact-empty {
          list-style: none;
          margin-left: -16px;
          color: #987b75;
          font-style: italic;
        }

        .br-impact-note {
          margin-top: 14px;
          padding: 10px 14px;
          border-radius: 8px;
          background: #faf6f1;
          border: 1px solid #ece3da;
        }

        .br-impact-note p {
          margin: 0;
          font-size: 12px;
          color: #6f625a;
          line-height: 1.45;
        }

        .br-version-history-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 16px;
        }

        .br-version-history-header h2 {
          margin: 0;
          font-size: 24px;
          font-weight: 800;
          letter-spacing: -0.04em;
        }

        .br-version-compare-btn {
          background: transparent;
          border: 1px solid #d4c8bd;
          border-radius: 4px;
          padding: 4px 10px;
          font-size: 11px;
          color: #6f625a;
          cursor: pointer;
          margin-left: 8px;
        }

        .br-version-compare-btn:hover {
          border-color: #2b1014;
          background: #f8f4ef;
        }

        .br-version-item {
          border: 1px solid #d4c8bd;
          border-radius: 12px;
          padding: 16px 20px;
          background: #ffffff;
          cursor: pointer;
          transition: all 0.2s;
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .br-version-item:hover {
          border-color: #2b1014;
          background: #f8f4ef;
        }

        .br-version-item.br-version-approved {
          border-left: 4px solid #23945c;
        }

        .br-version-header {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
        }

        .br-version-number {
          font-size: 16px;
          font-weight: 900;
          color: #23945c;
        }

        .br-version-title {
          font-size: 15px;
          font-weight: 800;
          color: #2b1014;
        }

        .br-version-approved-badge {
          padding: 3px 8px;
          border-radius: 999px;
          background: #e6f7ea;
          color: #23945c;
          font-size: 10px;
          font-weight: 900;
          letter-spacing: 0.06em;
          text-transform: uppercase;
        }

        .br-version-meta {
          display: flex;
          gap: 14px;
          font-size: 11px;
          font-weight: 700;
          color: #786b64;
        }

        .br-version-request-preview {
          font-size: 13px;
          color: #5b4d47;
          line-height: 1.5;
        }

        .br-version-compare-selected,
        .br-version-item.br-version-compare-selected {
          border-color: #23945c;
          background: #f0fdf6;
        }

        .br-version-compared-badge {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 22px;
          height: 22px;
          margin-left: auto;
          border-radius: 999px;
          background: #23945c;
          color: #ffffff;
          box-shadow: 0 2px 6px rgba(35, 148, 92, 0.28);
          flex-shrink: 0;
        }

        @keyframes slideDown {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        /* Version Alert Modal */
        .br-version-alert-overlay {
          position: fixed;
          inset: 0;
          background: rgba(43, 16, 20, 0.6);
          backdrop-filter: blur(4px);
          z-index: 1000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          animation: slideDown 0.3s ease-out;
        }

        .br-version-alert-modal {
          background: #faf9f6;
          border: 1px solid #d4c8bd;
          border-radius: 12px;
          width: 100%;
          max-width: 800px;
          max-height: 80vh;
          display: flex;
          flex-direction: column;
          overflow: hidden;
          animation: slideDown 0.3s ease-out;
        }

        .br-version-alert-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 16px 20px;
          border-bottom: 1px solid #e8e2db;
          background: #fff;
        }

        .br-version-alert-header h3 {
          margin: 0;
          font-size: 18px;
          font-weight: 900;
          color: #2b1014;
        }

        .br-version-alert-close {
          background: transparent;
          border: none;
          border-radius: 6px;
          padding: 8px;
          font-size: 18px;
          color: #786b64;
          cursor: pointer;
          line-height: 1;
        }

        .br-version-alert-close:hover {
          background: #f0eae2;
          color: #2b1014;
        }

        .br-version-alert-content {
          overflow-y: auto;
          padding: 20px;
          max-height: 60vh;
        }

        .br-version-alert-version {
          margin-bottom: 20px;
        }

        .br-version-alert-meta {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          align-items: center;
          margin-bottom: 12px;
        }

        .br-version-alert-version-number {
          font-size: 22px;
          font-weight: 900;
          color: #23945c;
        }

        .br-version-alert-title {
          font-size: 16px;
          font-weight: 900;
          color: #2b1014;
        }

        .br-version-alert-approved-badge {
          font-size: 10px;
          font-weight: 900;
          color: #23945c;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          background: #e6f7ea;
          padding: 4px 8px;
          border-radius: 4px;
        }

        .br-version-alert-date {
          font-size: 11px;
          font-weight: 700;
          color: #987b75;
        }

        .br-version-alert-approved-date {
          font-size: 11px;
          font-weight: 700;
          color: #987b75;
          margin-left: 4px;
        }

        .br-version-alert-section {
          margin-bottom: 16px;
        }

        .br-version-alert-label {
          display: block;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #987b75;
          margin-bottom: 8px;
        }

        .br-version-alert-text {
          margin: 0;
          font-size: 13px;
          color: #2b1014;
          line-height: 1.6;
          padding: 12px;
          border-radius: 8px;
          background: #fff;
          border: 1px solid #e8e2db;
          white-space: pre-wrap;
        }

        .br-version-alert-list {
          margin: 0;
          padding-left: 20px;
          list-style: disc;
          color: #2b1014;
          font-size: 13px;
          line-height: 1.6;
        }

        .br-version-alert-list-item {
          margin-bottom: 8px;
          padding: 8px;
          border-radius: 6px;
          background: #fff;
          border: 1px solid #e8e2db;
        }

        .br-version-alert-req-desc {
          margin-top: 4px;
          font-size: 12px;
          color: #786b64;
        }

        .br-version-alert-evidence {
          margin-top: 4px;
          font-size: 12px;
          color: #815b22;
          font-style: italic;
        }

        @media (max-width: 768px) {
          .br-version-alert-overlay {
            padding: 12px;
          }
          .br-version-alert-modal {
            max-height: 90vh;
          }
        }

        /* Version Comparison View */
        .br-version-compare-view {
          display: flex;
          flex-direction: column;
          gap: 24px;
        }

        .br-version-compare-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 8px;
        }

        .br-version-compare-header h2 {
          margin: 0;
          font-size: 24px;
          font-weight: 800;
          letter-spacing: -0.04em;
        }

        .br-version-compare-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 24px;
          margin-bottom: 24px;
        }

        .br-version-compare-card {
          border: 1px solid #d4c8bd;
          border-radius: 12px;
          padding: 20px;
          background: #faf9f6;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .br-version-compare-card-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
        }

        .br-version-compare-card-header h3 {
          margin: 0;
          font-size: 20px;
          font-weight: 900;
          color: #2b1014;
        }

        .br-version-compare-badge {
          font-size: 10px;
          font-weight: 900;
          padding: 4px 8px;
          border-radius: 4px;
          text-transform: uppercase;
          letter-spacing: 0.08em;
        }

        .br-version-compare-badge[style*="green"] {
          background: #e6f7ea;
          color: #23945c;
        }

        .br-version-compare-badge[style*="red"] {
          background: #fdeaea;
          color: #d75b55;
        }

        .br-version-compare-meta {
          display: flex;
          gap: 12px;
          font-size: 11px;
          font-weight: 700;
          color: #786b64;
        }

        .br-version-compare-section {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .br-version-compare-label {
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #987b75;
        }

        .br-version-compare-text {
          margin: 0;
          font-size: 13px;
          color: #2b1014;
          line-height: 1.5;
          padding: 12px;
          border-radius: 8px;
          background: #fff;
          border: 1px solid #e8e2db;
          white-space: pre-wrap;
        }

        .br-version-compare-list {
          margin: 0;
          padding-left: 18px;
          list-style: disc;
          color: #2b1014;
          font-size: 12px;
          line-height: 1.5;
        }

        .br-version-compare-list-item {
          margin-bottom: 4px;
        }

        .br-version-compare-req-title {
          font-weight: 700;
          color: #2b1014;
        }

        .br-version-compare-req-desc {
          margin-left: 6px;
          color: #786b64;
        }

        .br-version-compare-empty {
          color: #987b75;
          font-style: italic;
        }

        .br-version-compare-actions {
          display: flex;
          justify-content: flex-end;
          margin-top: 8px;
        }

        @media (max-width: 768px) {
          .br-version-compare-grid {
            grid-template-columns: 1fr;
          }
        }

        /* Requirement Dependency & Impact Graph */
        .br-dep-graph-panel {
          margin-top: 20px;
          margin-bottom: 20px;
        }

        .br-dep-graph-topbar {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 16px;
          flex-wrap: wrap;
          margin-bottom: 14px;
        }

        .br-dep-graph-controls {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .br-dep-filter-active {
          background: #2b1014 !important;
          color: #ffffff !important;
          border-color: #2b1014 !important;
        }

        .br-dep-quick-select {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 12px;
        }

        .br-dep-quick-label {
          font-size: 11px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: #786b64;
        }

        .br-dep-quick-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 5px 10px;
          border-radius: 999px;
          border: 1px solid;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: transform 0.15s, box-shadow 0.15s;
        }

        .br-dep-quick-pill:hover {
          transform: translateY(-1px);
          box-shadow: 0 2px 6px rgba(43, 16, 20, 0.12);
        }

        .br-dep-pill-tag {
          font-size: 9px;
          font-weight: 900;
          letter-spacing: 0.06em;
          opacity: 0.85;
        }

        .br-dep-legend {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 16px;
          font-size: 11px;
          font-weight: 700;
          color: #6f625a;
          margin-bottom: 14px;
          padding-bottom: 10px;
          border-bottom: 1px solid #e8e2db;
        }

        .br-dep-legend-item {
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }

        .br-dep-dot {
          width: 9px;
          height: 9px;
          border-radius: 999px;
          display: inline-block;
        }

        .br-dep-line-solid {
          width: 18px;
          height: 2px;
          background: #8d7f76;
          display: inline-block;
        }

        .br-dep-line-dashed {
          width: 18px;
          height: 0;
          border-top: 2px dashed #8d7f76;
          display: inline-block;
        }

        .br-dep-workspace {
          display: grid;
          grid-template-columns: minmax(0, 1fr) 300px;
          gap: 16px;
          align-items: start;
        }

        .br-dep-canvas-scroll {
          overflow-x: auto;
          border: 1px solid #e8e2db;
          border-radius: 12px;
          background: #fcfaf7;
        }

        .br-dep-canvas {
          position: relative;
          min-height: 260px;
        }

        .br-dep-col-header {
          position: absolute;
          top: 14px;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 11px;
          font-weight: 900;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #786b64;
        }

        .br-dep-svg {
          position: absolute;
          inset: 0;
          pointer-events: none;
        }

        .br-dep-node {
          position: absolute;
          border: 1.5px solid #d4c8bd;
          border-radius: 10px;
          padding: 10px 12px;
          text-align: left;
          cursor: pointer;
          transition: transform 0.15s, box-shadow 0.15s, opacity 0.2s, border-color 0.2s;
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 5px;
          box-shadow: 0 2px 6px rgba(43, 16, 20, 0.05);
        }

        .br-dep-node:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 14px rgba(43, 16, 20, 0.1);
        }

        .br-dep-node.selected {
          border-width: 2px;
          box-shadow: 0 6px 18px rgba(43, 16, 20, 0.16);
        }

        .br-dep-node.affected {
          box-shadow: 0 4px 12px rgba(215, 91, 85, 0.18);
        }

        .br-dep-node-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
        }

        .br-dep-node-badge {
          font-size: 9px;
          font-weight: 900;
          letter-spacing: 0.07em;
          text-transform: uppercase;
        }

        .br-dep-impact-tag {
          padding: 2px 6px;
          border-radius: 999px;
          background: #fdeaea;
          color: #d75b55;
          font-size: 9px;
          font-weight: 900;
          letter-spacing: 0.05em;
        }

        .br-dep-upstream-tag {
          padding: 2px 6px;
          border-radius: 999px;
          background: #e6f7ea;
          color: #23945c;
          font-size: 9px;
          font-weight: 900;
          letter-spacing: 0.05em;
        }

        .br-dep-node-title {
          font-size: 13px;
          font-weight: 800;
          color: #2b1014;
          line-height: 1.25;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        .br-dep-inspector {
          border: 1px solid #e8e2db;
          border-radius: 12px;
          padding: 16px;
          background: #ffffff;
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        .br-dep-inspector-head h4 {
          margin: 4px 0 6px;
          font-size: 16px;
          font-weight: 900;
          color: #2b1014;
        }

        .br-dep-inspector-kind {
          font-size: 10px;
          font-weight: 900;
          letter-spacing: 0.08em;
          color: #23945c;
        }

        .br-dep-inspector-desc {
          margin: 0;
          font-size: 12px;
          color: #5b4d47;
          line-height: 1.45;
        }

        .br-dep-inspector-group h5 {
          margin: 0 0 6px;
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 11px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: #786b64;
        }

        .br-dep-inspector-group ul {
          margin: 0;
          padding-left: 14px;
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .br-dep-link-btn {
          background: none;
          border: none;
          padding: 0;
          text-align: left;
          font-size: 12px;
          font-weight: 700;
          color: #2b1014;
          text-decoration: underline;
          text-decoration-color: #d4c8bd;
          cursor: pointer;
        }

        .br-dep-link-btn:hover {
          color: #d75b55;
          text-decoration-color: #d75b55;
        }

        .br-dep-comp-item {
          font-size: 12px;
          font-weight: 600;
          color: #5b4d47;
        }

        .br-dep-empty {
          margin: 0;
          font-size: 12px;
          color: #987b75;
          font-style: italic;
        }

        .br-dep-inspector-empty {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          gap: 8px;
          padding: 24px 12px;
          color: #786b64;
          font-size: 12px;
        }

        @media (max-width: 960px) {
          .br-dep-workspace {
            grid-template-columns: 1fr;
          }
        }

        /* Back / Forward Navigation Buttons */
        .br-history-nav-btns {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          margin-right: 8px;
        }

        .br-history-nav-btn {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          padding: 6px 12px;
          border-radius: 999px;
          border: 1px solid #d4c8bd;
          background: #ffffff;
          color: #2b1014;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.15s;
        }

        .br-history-nav-btn:hover:not(:disabled) {
          background: #faf6f1;
          border-color: #2b1014;
        }

        .br-history-nav-btn:disabled {
          opacity: 0.4;
          cursor: not-allowed;
        }

        /* Change Review Section & Cards */
        .br-change-review-panel {
          display: flex;
          flex-direction: column;
          gap: 28px;
          margin: 20px 0 24px;
        }

        .br-change-type-section {
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        .br-change-type-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding-bottom: 10px;
          border-bottom: 2px solid #e8e2db;
        }

        .br-change-type-header h3 {
          margin: 0;
          font-size: 18px;
          font-weight: 900;
          color: #2b1014;
          letter-spacing: -0.02em;
        }

        .br-change-type-count {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 26px;
          height: 26px;
          padding: 0 8px;
          border-radius: 999px;
          background: #2b1014;
          color: #ffffff;
          font-size: 12px;
          font-weight: 800;
        }

        .br-change-cards-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
          gap: 16px;
        }

        .br-change-card {
          border: 1px solid #e0d6cd;
          border-radius: 14px;
          padding: 20px;
          background: #ffffff;
          box-shadow: 0 4px 14px rgba(43, 16, 20, 0.04);
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        .br-change-header {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-wrap: wrap;
          padding-bottom: 10px;
          border-bottom: 1px solid #f0eae2;
        }

        .br-change-type {
          font-size: 12px;
          font-weight: 900;
          text-transform: uppercase;
          letter-spacing: 0.06em;
        }

        .br-change-id {
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          font-size: 11px;
          font-weight: 700;
          padding: 3px 8px;
          border-radius: 6px;
          background: #f5f0ea;
          color: #6f625a;
        }

        .br-change-status {
          margin-left: auto;
          padding: 4px 10px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 800;
          text-transform: capitalize;
          letter-spacing: 0.03em;
        }

        .br-change-meta {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 12px;
        }

        .br-change-meta-label {
          font-weight: 700;
          color: #786b64;
        }

        .br-change-meta-value {
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          font-weight: 700;
          color: #2b1014;
          background: #faf6f1;
          padding: 2px 7px;
          border-radius: 5px;
        }

        .br-change-section-label,
        .br-change-wording-label {
          font-size: 10px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.07em;
          color: #8c7a70;
          margin-bottom: 4px;
        }

        .br-change-wording-text {
          padding: 10px 12px;
          border-radius: 8px;
          font-size: 13px;
          line-height: 1.5;
          color: #2b1014;
        }

        .br-change-wording-text.old {
          background: #fef2f2;
          border-left: 3px solid #d75b55;
        }

        .br-change-wording-text.new {
          background: #f0fdf6;
          border-left: 3px solid #23945c;
        }

        .br-change-evidence-text {
          padding: 10px 12px;
          border-radius: 8px;
          background: #faf6f1;
          border: 1px solid #ece3da;
          font-size: 13px;
          color: #4a3f3a;
          line-height: 1.5;
        }

        .br-change-explanation-text {
          font-size: 13px;
          color: #2b1014;
          line-height: 1.55;
        }

        .br-change-clarification {
          padding: 10px 12px;
          border-radius: 8px;
          background: #fffbeb;
          border: 1px solid #fde68a;
        }

        .br-change-clarification-text {
          font-size: 13px;
          font-weight: 600;
          color: #92400e;
          line-height: 1.45;
        }

        .br-change-tag-list {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }

        .br-change-tag {
          padding: 4px 10px;
          border-radius: 999px;
          background: #f3ece4;
          color: #2b1014;
          font-size: 12px;
          font-weight: 700;
        }

        .br-change-impact-list {
          margin: 0;
          padding-left: 18px;
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .br-change-impact-item {
          font-size: 12px;
          color: #5b4d47;
          line-height: 1.45;
        }

        .br-change-confidence {
          display: flex;
          align-items: center;
          gap: 10px;
          padding-top: 6px;
        }

        .br-change-confidence .br-change-section-label {
          margin-bottom: 0;
          min-width: 72px;
        }

        .br-confidence-bar {
          flex: 1;
          height: 8px;
          border-radius: 999px;
          background: #ede5dc;
          overflow: hidden;
        }

        .br-confidence-fill {
          height: 100%;
          border-radius: 999px;
          transition: width 0.3s ease;
        }

        .br-confidence-value {
          font-size: 12px;
          font-weight: 800;
          color: #2b1014;
          min-width: 36px;
          text-align: right;
        }

        .br-change-review-controls {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
          padding-top: 10px;
          border-top: 1px solid #f0eae2;
        }

        .br-review-btn {
          flex: 1;
          min-width: 90px;
          padding: 8px 12px;
          border-radius: 8px;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
          border: 1px solid transparent;
          transition: all 0.15s;
        }

        .br-review-accept {
          background: #e6f7ea;
          border-color: #23945c;
          color: #166534;
        }

        .br-review-accept:hover:not(:disabled),
        .br-review-accept.is-selected {
          background: #23945c;
          color: #ffffff;
        }

        .br-review-reject {
          background: #fef2f2;
          border-color: #d75b55;
          color: #991b1b;
        }

        .br-review-reject:hover:not(:disabled),
        .br-review-reject.is-selected {
          background: #d75b55;
          color: #ffffff;
        }

        .br-review-clarify {
          background: #fffbeb;
          border-color: #dfa52a;
          color: #815b22;
        }

        .br-review-clarify:hover:not(:disabled),
        .br-review-clarify.is-selected {
          background: #dfa52a;
          color: #ffffff;
        }

        .br-review-btn:disabled:not(.is-selected) {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .br-review-btn.is-selected:disabled {
          opacity: 1;
          cursor: default;
        }

        .br-review-actions {
          display: flex;
          justify-content: flex-end;
          gap: 12px;
          margin-top: 20px;
        }

        .br-review-note {
          margin-top: 12px;
          font-size: 12px;
          color: #786b64;
          text-align: right;
        }

        @media (max-width: 640px) {
          .br-change-cards-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </main>
  );
}
