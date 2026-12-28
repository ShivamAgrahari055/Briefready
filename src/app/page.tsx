"use client";
import Link from "next/link";
import { jsPDF } from "jspdf";
import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import {
  ArrowDownRight,
  ArrowRight,
  Check,
  CheckCircle2,
  CircleHelp,
  Copy,
  FileText,
  GitBranch,
  Layers3,
  Sparkles,
  X,
} from "lucide-react";
type Status = "confirmed" | "unclear" | "missing";

type Requirement = {
  id: string;
  title: string;
  description: string;
  status: Status;
  evidence: string;
  reason: string;
  priority: "High" | "Medium" | "Low";
};

type Scenario = {
  id: string;
  name: string;
  interpretation: string;
  includedFeatures: string[];
  excludedFeatures: string[];
  dependencies: string[];
  scopeImpact: string;
  assumptions: string[];
};

type EditableBrief = {
  projectSummary: string;
  deliverables: string[];
  outOfScope: string[];
  openDecisions: string[];
  assumptions: string[];
};

type Question = {
  id: string;
  question: string;
  reason: string;
  priority: "High" | "Medium" | "Low";
};

type Analysis = {
  projectSummary: string;
  requirements: Requirement[];
  vaguePhrases: {
    phrase: string;
    whyItIsVague: string;
    clarification: string;
  }[];
  questions: Question[];
  scenarios: Scenario[];
  brief: {
    objective: string;
    deliverables: string[];
    outOfScope: string[];
    openDecisions: string[];
    assumptions: string[];
  };
};

const initialRequirements: Requirement[] = [
  {
    id: "1",
    title: "E-commerce website",
    description: "Build an e-commerce website",
    status: "confirmed",
    evidence: "Sample preview — not yet verified",
    reason: "Explicitly mentioned in the sample request.",
    priority: "High",
  },
  {
    id: "2",
    title: "Payment integration",
    description: "Integrate a payment process",
    status: "confirmed",
    evidence: "Sample preview — not yet verified",
    reason: "Explicitly mentioned in the sample request.",
    priority: "High",
  },
  {
    id: "3",
    title: "Admin dashboard",
    description: "Provide an admin dashboard",
    status: "confirmed",
    evidence: "Sample preview — not yet verified",
    reason: "Explicitly mentioned in the sample request.",
    priority: "Medium",
  },
];
const stages = [
  { id: "intake", label: "Intake", number: "01", title: "SCOPE\nSTART", description: "Start with the client's words. BriefReady keeps the original request visible while surfacing what needs clarification." },
  { id: "analysis", label: "Analysis", number: "02", title: "CLEAR\nFACTS", description: "Separate what the client actually said from vague wording and decisions that are still missing." },
  { id: "scopetwin", label: "ScopeTwin", number: "03", title: "SCOPE\nTWIN", description: "Compare plausible interpretations before choosing what belongs in the agreed project scope." },
  { id: "questions", label: "Questions", number: "04", title: "ASK\nBETTER", description: "Turn unresolved decisions into prioritized, client-ready questions." },
  { id: "brief", label: "Brief", number: "05", title: "BRIEF\nREADY", description: "Review approved requirements and create a clear brief and deliverables checklist." },
] as const;

const sampleRequest =
  "Build a modern e-commerce website with payment integration and an admin dashboard. It should be ready quickly.";

export default function Home() {
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [loading, setLoading] = useState(false);
  const [request, setRequest] = useState(sampleRequest);
  const [projectName, setProjectName] = useState("E-commerce website");
  const [clientName, setClientName] = useState("");
  const [versionTitle, setVersionTitle] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [reopeningProject, setReopeningProject] = useState(false);
  const [availableProjects, setAvailableProjects] = useState<Array<{id: string; name: string; clientName?: string | null; versionCount: number}>>([]);
  const [editableBrief, setEditableBrief] = useState<EditableBrief | null>(null);
  const [completedDeliverables, setCompletedDeliverables] = useState<string[]>([]);
  const [stage, setStage] = useState<(typeof stages)[number]["id"]>("intake");
  const [requirements, setRequirements] = useState(initialRequirements);
  const [approved, setApproved] = useState<string[]>([]);
  const [scenario, setScenario] = useState<"A" | "B">("A");
  const [showBrief, setShowBrief] = useState(false);
  const [notice, setNotice] = useState("");
  const [analyzed, setAnalyzed] = useState(false);
  const [activeGuideStep, setActiveGuideStep] = useState(0);
  const artRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLElement>(null);

  const currentStage = stages.find((s) => s.id === stage)!;
  const approvedItems = requirements.filter((item) => approved.includes(item.id));
  const counts = useMemo(
    () => ({
      confirmed: requirements.filter((r) => r.status === "confirmed").length,
      unclear: requirements.filter((r) => r.status === "unclear").length,
      missing: requirements.filter((r) => r.status === "missing").length,
    }),
    [requirements]
  );

  // function toggleApproval(id: number) {
  //   setApproved((old) => (old.includes(id) ? old.filter((x) => x !== id) : [...old, id]));
  // }
  function toggleApproval(id: string) {
    setApproved((old) =>
      old.includes(id)
        ? old.filter((x) => x !== id)
        : [...old, id]
    );
  }

  function updateBriefList(
    key: "deliverables" | "outOfScope" | "openDecisions" | "assumptions",
    value: string
  ) {
    setEditableBrief((current) =>
      current
        ? { ...current, [key]: value.split("\n").map((item) => item.trim()).filter(Boolean) }
        : current
    );
  }

  function updateRequirement(id: string, changes: Partial<Requirement>) {
    setRequirements((current) =>
      current.map((item) => item.id === id ? { ...item, ...changes } : item)
    );
  }

  function updateQuestion(id: string, changes: Partial<Question>) {
    setQuestions((current) =>
      current.map((item) => item.id === id ? { ...item, ...changes } : item)
    );
  }

  function goToWorkspace() {
    document.getElementById("workspace")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleAnalyze() {
    if (request.trim().length < 30) {
      setNotice("Please enter at least 30 characters.");
      return;
    }

    setLoading(true);
    setNotice("Analyzing your request with Gemini...");

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          request: request.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Analysis failed.");
      }

      const result: Analysis = data.analysis;

      if (!result || !Array.isArray(result.requirements)) {
        throw new Error("Invalid analysis response.");
      }

      const mappedRequirements = result.requirements.map(
        (item, index) => ({
          ...item,
          id: String(item.id || `requirement-${index + 1}`),
          status: item.status.toLowerCase() as Status,
        })
      );

      setAnalysis(result);
      setRequirements(mappedRequirements);
      setApproved(mappedRequirements.filter((item) => item.status === "confirmed").map((item) => item.id));
      setQuestions(result.questions || []);
      setScenarios(result.scenarios || []);
      setEditableBrief({
        projectSummary: result.projectSummary || result.brief.objective || "",
        deliverables: [...(result.brief.deliverables || [])],
        outOfScope: [...(result.brief.outOfScope || [])],
        openDecisions: [...(result.brief.openDecisions || [])],
        assumptions: [...(result.brief.assumptions || [])],
      });
      setCompletedDeliverables([]);
      setAnalyzed(true);
      setStage("analysis");

      setNotice(
        "Analysis complete! Review and approve your requirements."
      );

      // Persist to database for ScopeGuard
      try {
        await saveAnalysisToDatabase(result, request);
        setNotice("Analysis complete! Brief saved to database for ScopeGuard.");
      } catch (dbError) {
        setNotice(
          "Analysis complete. Database save failed: " +
            (dbError instanceof Error ? dbError.message : "unknown error")
        );
      }
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }

  // Save analysis results to database as a project with approved version
  const saveAnalysisToDatabase = async (
    analysisResult: Analysis,
    requestText: string
  ) => {
    try {
      // Create a fresh new project for this analysis
      const createResp = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: projectName.trim() || "BriefReady Project",
          ...(clientName.trim() ? { clientName: clientName.trim() } : {}),
        }),
      });

      if (!createResp.ok) {
        const errData = await createResp.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to create project.");
      }

      const projectData = await createResp.json();
      const projectId: string = projectData.data.id;

      // Refresh available projects list so newly created projects appear immediately
      fetch("/api/projects")
        .then((r) => r.json())
        .then((d) => {
          if (d.success) setAvailableProjects(d.data);
        })
        .catch(() => {});

      // Create an approved brief version from the analysis
      const briefData = {
        projectSummary: analysisResult.projectSummary,
        requirements: analysisResult.requirements,
        deliverables: analysisResult.brief?.deliverables || [],
        outOfScope: analysisResult.brief?.outOfScope || [],
        openDecisions: analysisResult.brief?.openDecisions || [],
        assumptions: analysisResult.brief?.assumptions || [],
        vaguePhrases: analysisResult.vaguePhrases || [],
        questions: analysisResult.questions || [],
        scenarios: analysisResult.scenarios || [],
      };

      const baseTitle = (projectName || "Project").trim();
      const customVersionName = versionTitle.trim();
      const versionBody: Record<string, unknown> = {
        title: customVersionName || `${baseTitle} — Initial Brief`,
        originalRequest: requestText,
        briefData: briefData,
      };

      const versionResp = await fetch(
        `/api/projects/${projectId}/versions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(versionBody),
        }
      );

      if (!versionResp.ok) {
        const errData = await versionResp.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to create version.");
      }

      const versionData = await versionResp.json();

      // Approve the version
      await fetch(
        `/api/projects/${projectId}/versions/${versionData.data.id}/approve`,
        {
          method: "POST",
        }
      );

      return versionData.data;
    } catch (error) {
      // Re-throw so the caller can show the error to the user
      throw error;
    }
  };
  const scenarioInfo = scenarios[scenario === "A" ? 0 : 1] ?? scenarios[0] ?? null;
  useEffect(() => {
    const ctx = gsap.context(() => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) return;

      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.fromTo(".br-hero-copy .br-eyebrow", { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45 })
        .fromTo(
          ".br-hero h1 span",
          { yPercent: 115, rotate: 3, opacity: 0 },
          { yPercent: 0, rotate: 0, opacity: 1, duration: 0.8, stagger: 0.12, ease: "back.out(1.25)" },
          "-=0.18"
        )
        .fromTo(
          ".br-description, .br-stage-dots, .br-text-link",
          { y: 18, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.45, stagger: 0.08 },
          "-=0.35"
        )
        .fromTo(
          ".br-twin-card",
          { scale: 0.92, rotation: -4, y: 35, opacity: 0 },
          { scale: 1, rotation: 5, y: 0, opacity: 1, duration: 0.85, ease: "power3.out" },
          "-=0.55"
        )
        .fromTo(
          ".br-input-tin",
          { y: 80, rotation: -9, opacity: 0 },
          { y: 0, rotation: -2, opacity: 1, duration: 0.8, ease: "back.out(1.3)" },
          "-=0.55"
        )
        .fromTo(
          ".br-lid",
          { x: 110, rotation: -35, scale: 0.7, opacity: 0 },
          { x: 0, rotation: 8, scale: 1, opacity: 1, duration: 0.9, ease: "back.out(1.5)" },
          "-=0.65"
        )
        .fromTo(
          ".br-float-note",
          { scale: 0, rotation: -25, opacity: 0 },
          { scale: 1, rotation: 0, opacity: 1, duration: 0.5, stagger: 0.1, ease: "back.out(2)" },
          "-=0.55"
        )
        .fromTo(
          ".br-sticker",
          { scale: 0.75, rotation: -8, opacity: 0 },
          { scale: 1, rotation: 9, opacity: 1, duration: 0.65, ease: "back.out(1.4)" },
          "-=0.45"
        );
    }, rootRef);
    return () => ctx.revert();
  }, [stage]);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    const floating = gsap.to(".br-twin-card", {
      y: -5,
      duration: 3.5,
      ease: "sine.inOut",
      yoyo: true,
      repeat: -1,
    });

    const sticker = gsap.to(".br-sticker", {
      y: -4,
      rotation: 1,
      duration: 3,
      ease: "sine.inOut",
      yoyo: true,
      repeat: -1,
    });

    const notes = gsap.utils.toArray<HTMLElement>(".br-float-note").map((el, i) =>
      gsap.to(el, {
        y: i % 2 ? -8 : 7,
        duration: 2.2 + i * 0.35,
        delay: i * 0.12,
        ease: "sine.inOut",
        yoyo: true,
        repeat: -1,
      })
    );

    const onPointerMove = (event: PointerEvent) => {
      if (!artRef.current) return;
      const rect = artRef.current.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      gsap.to(".br-lid", { x: x * 13, y: y * 10, duration: 0.65, ease: "power2.out", overwrite: "auto" });
      gsap.to(".br-input-tin", { x: -x * 8, y: -y * 6, duration: 0.75, ease: "power2.out", overwrite: "auto" });
    };

    window.addEventListener("pointermove", onPointerMove);
    return () => {
      floating.kill();
      sticker.kill();
      notes.forEach((t) => t.kill());
      window.removeEventListener("pointermove", onPointerMove);
      gsap.killTweensOf([".br-lid", ".br-input-tin"]);
    };
  }, []);

  // Fetch available projects for project selection
  useEffect(() => {
    let cancelled = false;
    fetch("/api/projects")
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled && data.success) {
          setAvailableProjects(data.data);
        }
      })
      .catch((err) => {
        console.warn("Failed to load projects:", err);
      });
    return () => { cancelled = true; };
  }, []);

  const handleReopenProjectBrief = async (projectId: string) => {
    if (!projectId) return;
    setReopeningProject(true);
    setNotice("");
    try {
      const resp = await fetch(`/api/projects/${projectId}`);
      const json = await resp.json();
      if (!resp.ok || !json.success) {
        throw new Error(json.error || "Failed to load saved project brief.");
      }

      const project = json.data as {
        id: string;
        name: string;
        clientName?: string | null;
        versions?: Array<{
          versionNumber: number;
          originalRequest: string;
          briefData: Record<string, unknown>;
        }>;
      };

      const versions = project.versions ?? [];
      const latestVersion = [...versions].sort(
        (a, b) => b.versionNumber - a.versionNumber
      )[0];

      if (!latestVersion) {
        setNotice("This project has no saved brief versions yet.");
        return;
      }

      const bd = (latestVersion.briefData || {}) as Record<string, unknown>;
      const loadedReqs = Array.isArray(bd.requirements)
        ? (bd.requirements as Requirement[]).map((r) => ({
            ...r,
            status: (String(r.status || "unclear").toLowerCase() as Status),
          }))
        : [];
      const loadedVague = Array.isArray(bd.vaguePhrases)
        ? (bd.vaguePhrases as Analysis["vaguePhrases"])
        : [];
      const loadedQuestions = Array.isArray(bd.questions)
        ? (bd.questions as Question[])
        : [];
      const loadedScenarios = Array.isArray(bd.scenarios)
        ? (bd.scenarios as Scenario[])
        : [];
      const loadedDeliverables = Array.isArray(bd.deliverables)
        ? (bd.deliverables as string[])
        : [];
      const loadedOutOfScope = Array.isArray(bd.outOfScope)
        ? (bd.outOfScope as string[])
        : [];
      const loadedOpenDecisions = Array.isArray(bd.openDecisions)
        ? (bd.openDecisions as string[])
        : [];
      const loadedAssumptions = Array.isArray(bd.assumptions)
        ? (bd.assumptions as string[])
        : [];
      const loadedSummary =
        typeof bd.projectSummary === "string"
          ? bd.projectSummary
          : typeof bd.objective === "string"
            ? bd.objective
            : "";

      setProjectName(project.name || "Untitled project");
      setClientName(project.clientName || "");
      setRequest(latestVersion.originalRequest || "");
      setRequirements(loadedReqs.length > 0 ? loadedReqs : initialRequirements);
      setApproved(loadedReqs.map((r) => r.id));
      setQuestions(loadedQuestions);
      setScenarios(loadedScenarios);
      setAnalysis({
        projectSummary: loadedSummary,
        requirements: loadedReqs,
        vaguePhrases: loadedVague,
        questions: loadedQuestions,
        scenarios: loadedScenarios,
        brief: {
          objective: loadedSummary,
          deliverables: loadedDeliverables,
          outOfScope: loadedOutOfScope,
          openDecisions: loadedOpenDecisions,
          assumptions: loadedAssumptions,
        },
      });
      setEditableBrief({
        projectSummary: loadedSummary,
        deliverables: loadedDeliverables,
        outOfScope: loadedOutOfScope,
        openDecisions: loadedOpenDecisions,
        assumptions: loadedAssumptions,
      });
      setAnalyzed(true);
      setStage("brief");
      setNotice(
        `Reopened ${project.name} (V${latestVersion.versionNumber}) from database.`
      );
    } catch (err) {
      setNotice(
        err instanceof Error ? err.message : "Failed to reopen saved brief."
      );
    } finally {
      setReopeningProject(false);
    }
  };

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;
    gsap.fromTo(
      ".br-req",
      { x: -28, y: 12, scale: 0.94, opacity: 0 },
      { x: 0, y: 0, scale: 1, opacity: 1, duration: 0.55, stagger: 0.055, ease: "back.out(1.35)", delay: 0.12 }
    );
  }, [stage, requirements]);

  const briefText = [
    `PROJECT: ${projectName || "Untitled project"}`,
    ...(clientName.trim() ? [`CLIENT: ${clientName.trim()}`] : []),
    "",
    "PROJECT SUMMARY",
    editableBrief?.projectSummary || analysis?.projectSummary || "Analysis has not been run yet.",
    "",
    "ORIGINAL CLIENT REQUEST",
    request,
    "",
    "REQUIREMENTS",
    ...(requirements.length
      ? requirements.map((item) =>
          `• ${item.title} — ${item.status.toUpperCase()}${approved.includes(item.id) ? " — INCLUDED IN DRAFT" : ""}\n  ${item.description}${item.evidence ? `\n  Evidence: "${item.evidence}"` : ""}`
        )
      : ["• No requirements generated yet."]),
    "",
    "DELIVERABLES CHECKLIST",
    ...(editableBrief?.deliverables || []).map((item) =>
      `${completedDeliverables.includes(item) ? "[x]" : "[ ]"} ${item}`
    ),
    "",
    "OUT OF SCOPE",
    ...(editableBrief?.outOfScope || []).map((item) => `• ${item}`),
    "",
    "OPEN DECISIONS",
    ...(editableBrief?.openDecisions || []).map((item) => `• ${item}`),
    "",
    "ASSUMPTIONS",
    ...(editableBrief?.assumptions || []).map((item) => `• ${item}`),
    "",
    `SCOPETWIN SCENARIO: ${scenarioInfo?.name || "Not generated"} (hypothetical until client-approved)`,
    scenarioInfo?.interpretation || "",
    "INCLUDED SCENARIO SCOPE",
    ...(scenarioInfo?.includedFeatures || []).map((item) => `• ${item}`),
    "EXCLUDED SCENARIO SCOPE",
    ...(scenarioInfo?.excludedFeatures || []).map((item) => `• ${item}`),
    "SCENARIO DEPENDENCIES",
    ...(scenarioInfo?.dependencies || []).map((item) => `• ${item}`),
    "SCENARIO ASSUMPTIONS",
    ...(scenarioInfo?.assumptions || []).map((item) => `• ${item}`),
    `SCOPE IMPACT: ${scenarioInfo?.scopeImpact || "Not available"}`,
    "",
    "CLIENT QUESTIONS",
    ...(questions.length
      ? questions.map((item, index) =>
          `${index + 1}. ${item.question} — ${item.priority} priority: ${item.reason}`
        )
      : ["No client questions generated yet."]),
  ].join("\n");

  async function copyBrief() {
    try {
      await navigator.clipboard.writeText(briefText);
      setNotice("Brief copied to clipboard.");
    } catch {
      setNotice("Clipboard access was blocked. Select and copy the brief text manually.");
    }
  }

  function downloadBriefPdf() {
    if (!analysis) {
      setNotice("Run an analysis before exporting your PDF brief.");
      return;
    }

    const pdf = new jsPDF({ unit: "mm", format: "a4" });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 18;
    const usableWidth = pageWidth - margin * 2;
    let y = 25;

    pdf.setProperties({
      title: `${projectName || "Project"} - BriefReady Project Brief`,
      subject: "Approved project scope and clarification brief",
      author: "BriefReady",
      creator: "BriefReady",
    });

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(20);
    pdf.text("BriefReady", margin, y);
    y += 9;
    pdf.setFontSize(14);
    const titleLines = pdf.splitTextToSize(projectName || "Untitled project", usableWidth);
    pdf.text(titleLines, margin, y);
    y += titleLines.length * 7 + 3;

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(115, 105, 100);
    pdf.text(`Generated ${new Date().toLocaleDateString()}`, margin, y);
    y += 9;

    const cleanText = briefText
      .replace(/[•]/g, "-")
      .replace(/[—–]/g, "-")
      .replace(/[“”]/g, '"')
      .replace(/[’]/g, "'");
    const lines = cleanText.split("\n");

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) {
        y += 3;
        continue;
      }

      const isHeading = /^[A-Z][A-Z0-9 _-]{2,}$/.test(trimmed) || trimmed.startsWith("PROJECT:");
      pdf.setFont("helvetica", isHeading ? "bold" : "normal");
      pdf.setFontSize(isHeading ? 10 : 9);
      pdf.setTextColor(isHeading ? 65 : 45, isHeading ? 45 : 40, isHeading ? 45 : 38);
      const wrapped = pdf.splitTextToSize(trimmed, usableWidth);
      const lineHeight = isHeading ? 5.5 : 4.8;

      for (const wrappedLine of wrapped) {
        if (y + lineHeight > pageHeight - 18) {
          pdf.addPage();
          y = 20;
        }
        pdf.text(wrappedLine, margin, y);
        y += lineHeight;
      }
    }

    const pageCount = pdf.getNumberOfPages();
    for (let page = 1; page <= pageCount; page += 1) {
      pdf.setPage(page);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8);
      pdf.setTextColor(140, 130, 125);
      pdf.text(`BriefReady | Page ${page} of ${pageCount}`, pageWidth - margin, pageHeight - 9, { align: "right" });
    }

    const safeName = (projectName || "project-brief")
      .trim()
      .replace(/[^a-z0-9-_]+/gi, "-")
      .replace(/^-+|-+$/g, "") || "project-brief";
    pdf.save(`${safeName}-briefready-brief.pdf`);
    setNotice("Your project brief PDF has been downloaded.");
  }

  return (
    <main ref={rootRef} className="br-shell">
      <div className="br-grain" aria-hidden="true" />
      <header className="br-header">
        <a
          className="br-logo"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setStage("intake");
          }}
          aria-label="BriefReady home"
        >
          <span className="br-logo-mark">
            <Layers3 size={19} strokeWidth={2.5} />
          </span>
          BriefReady<span className="br-reg">®</span>
        </a>
        <nav className="br-nav" aria-label="Product stages">
          {stages.map((item) => (
            <button
              key={item.id}
              className={stage === item.id ? "active" : ""}
              onClick={() => setStage(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <Link
          href="/scopeguard"
          className="br-brief-pill"
          style={{ marginLeft: "12px", background: "#23945c", color: "#fff7ed" }}
        >
          <Layers3 size={18} /> ScopeGuard
        </Link>
        <button className="br-brief-pill" onClick={() => setShowBrief(true)}>
          <FileText size={18} /> My brief <span>{approved.length}</span>
        </button>
      </header>

      <section className="br-kicker">
        <span className="br-star">✳</span> PROJECT CLARITY ENGINE <i /> {currentStage.number} / 05
      </section>

      <section className="br-hero">
        <div className="br-hero-copy">
          <p className="br-eyebrow">
            <Sparkles size={14} /> UNDERSTAND BEFORE YOU BUILD
          </p>
          <h1>
            {currentStage.title.split("\n").map((line) => (
              <span key={line}>{line}</span>
            ))}
          </h1>
          <p className="br-description">{currentStage.description}</p>
          <div className="br-stage-dots">
            {stages.map((s) => (
              <button
                key={s.id}
                aria-label={`Go to ${s.label}`}
                className={stage === s.id ? "selected" : ""}
                onClick={() => setStage(s.id)}
              />
            ))}
          </div>
          <button className="br-text-link" onClick={() => setShowBrief(true)}>
            Review &amp; export brief <ArrowRight size={16} />
          </button>
        </div>

        <div className="br-art" ref={artRef}>
          <div className="br-splash" aria-hidden="true" />

          <div className="br-twin-card">
            <div className="br-card-top">
              <span>
                <GitBranch size={13} /> SCOPETWIN
              </span>
              <span className="br-live-dot">●</span>
            </div>
            <div className="br-twin-switch" role="group" aria-label="ScopeTwin option">
              <button className={scenario === "A" ? "on" : ""} onClick={() => setScenario("A")}>
                A
              </button>
              <button className={scenario === "B" ? "on" : ""} onClick={() => setScenario("B")}>
                B
              </button>
            </div>
            <h3>{scenarioInfo?.name || "Run an analysis first"}</h3>
            {/* <p>{scenarioInfo.scope}</p> */}
            <p>{scenarioInfo?.interpretation || "Run an analysis to compare project scope."}</p>
            <div className="br-card-rule" />
            <div className="br-card-foot">Hypothetical preview</div>
          </div>

          <div className="br-sticker">
            ZERO
            <br />
            CREEP
          </div>

          <div className="br-float-note br-note-one">
            <span className="br-note-dot green" /> {counts.confirmed} Confirmed <b>{counts.confirmed}</b>
          </div>
          <div className="br-float-note br-note-two">
            <span className="br-note-dot yellow" /> {counts.unclear} Unclear <b>{counts.unclear}</b>
          </div>
          <div className="br-float-note br-note-three">
            <span className="br-note-dot red" /> {counts.missing} Missing <b>{counts.missing}</b>
          </div>
          <div className="br-input-tin br-input-preview">
            <div className="br-tin-head">
              <span>BRIEFREADY WORKSPACE</span>
              <span>PROJECT CLARITY</span>
            </div>

            <div className="br-preview-heading">
              <Sparkles size={20} />
              <h3>From vague request to clear scope.</h3>
            </div>

            <p>
              Capture the client&apos;s words, identify missing details and compare
              possible project interpretations.
            </p>

            <div className="br-preview-steps">
              <span>01 &nbsp; INTAKE</span>
              <span>02 &nbsp; ANALYZE</span>
              <span>03 &nbsp; AGREE</span>
            </div>
          </div>

          <button
            type="button"
            className="br-lid"
            onClick={() => setStage(stages[(stages.findIndex((s) => s.id === stage) + 1) % stages.length].id)}
            aria-label="Advance to next BriefReady stage"
          >
            <span className="br-lid-small">NEXT STAGE</span>
            <strong>{currentStage.label}</strong>
            <span className="br-lid-bottom">CLICK TO CYCLE</span>
          </button>
        </div>
      </section>
      <section className="br-dashboard" id="workspace">
        <div className="br-dashboard-heading">
          <div>
            <p className="br-eyebrow">YOUR PROJECT WORKSPACE</p>
            <h2>Let&rsquo;s make the scope clear.</h2>
            <p>Enter a client request and let BriefReady organize the requirements.</p>
          </div>
          <span className="br-dashboard-status">
            <span />
            {analyzed ? "ANALYSIS COMPLETE" : "READY FOR INPUT"}
          </span>
        </div>

        <div className="br-guided-flow" aria-label="BriefReady workflow">
          {[
            { number: "01", title: "Enter request", detail: "Project details", action: () => { setStage("intake"); goToWorkspace(); } },
            { number: "02", title: "Analyse", detail: "Run Gemini analysis", action: () => { goToWorkspace(); if (!analyzed && !loading) handleAnalyze(); else setStage("analysis"); } },
            { number: "03", title: "Review", detail: "Check requirements", action: () => { setStage("analysis"); document.getElementById("review-workspace")?.scrollIntoView({ behavior: "smooth", block: "start" }); } },
            { number: "04", title: "My Brief", detail: "Edit your draft", action: () => { if (!analysis) { setNotice("Analyse a client request before opening My Brief."); return; } setStage("brief"); setShowBrief(true); } },
            { number: "05", title: "Export", detail: "Copy or download", action: () => { if (!analysis) { setNotice("Analyse a client request before exporting."); return; } downloadBriefPdf(); } },
          ].map((step, index) => {
            const done = index === 0 ? Boolean(request.trim()) : index < 3 ? analyzed : index === 3 ? Boolean(analysis) : false;
            const active = index === 0 ? !analyzed : index === 1 ? loading : index === 2 ? analyzed && stage === "analysis" : index === 3 ? showBrief : false;
            return (
              <button
                type="button"
                key={step.number}
                className={`br-flow-step ${active ? "active" : ""} ${done ? "done" : ""}`}
                onClick={step.action}
                disabled={loading && index !== 1}
              >
                <span className="br-flow-number">{done && index < 3 ? "✓" : step.number}</span>
                <span className="br-flow-copy"><strong>{step.title}</strong><small>{step.detail}</small></span>
                {index < 4 && <span className="br-flow-arrow" aria-hidden="true">→</span>}
              </button>
            );
          })}
        </div>

        <div className="br-dashboard-grid">
          <div className="br-dashboard-card">
            <div className="br-dashboard-card-heading">
              <FileText size={20} />
              <div>
                <h3>New project</h3>
                <p>Enter the original client request.</p>
              </div>
            </div>

            {availableProjects.length > 0 && (
              <div
                className="br-project-selector"
                style={{
                  padding: "12px 14px",
                  borderRadius: "12px",
                  background: "#faf6f1",
                  border: "1px solid #e4dad1",
                  marginBottom: "14px",
                }}
              >
                <label htmlFor="existing-project">REOPEN EXISTING PROJECT BRIEF</label>
                <div className="br-project-dropdown" style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap", marginTop: "6px" }}>
                  <select
                    id="existing-project"
                    className="br-dashboard-input br-project-select"
                    value={selectedProjectId ?? ""}
                    onChange={(e) => setSelectedProjectId(e.target.value || null)}
                    style={{ flex: 1, minWidth: "200px" }}
                  >
                    <option value="">Select a saved project to reopen</option>
                    {availableProjects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}{p.clientName ? ` (${p.clientName})` : ""}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="br-pill"
                    disabled={!selectedProjectId || reopeningProject}
                    onClick={() => selectedProjectId && handleReopenProjectBrief(selectedProjectId)}
                    style={{ padding: "8px 14px", fontSize: "12px", cursor: selectedProjectId ? "pointer" : "not-allowed" }}
                  >
                    {reopeningProject ? "Loading..." : "Reopen Brief"}
                  </button>
                </div>
              </div>
            )}

            <label htmlFor="project-name">PROJECT NAME</label>
            <input
              id="project-name"
              className="br-dashboard-input"
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              placeholder="Enter project name"
            />

            <label htmlFor="client-name">CLIENT NAME (OPTIONAL)</label>
            <input
              id="client-name"
              className="br-dashboard-input"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Enter client or business name"
            />

            <label htmlFor="version-title">VERSION NAME (OPTIONAL)</label>
            <input
              id="version-title"
              className="br-dashboard-input"
              value={versionTitle}
              onChange={(e) => setVersionTitle(e.target.value)}
              placeholder="e.g., Initial MVP Scope"
            />

            <label htmlFor="client-request">CLIENT REQUEST</label>
            <textarea
              id="client-request"
              className="br-dashboard-textarea"
              value={request}
              onChange={(e) => {
                setRequest(e.target.value);
                setAnalyzed(false);
                setAnalysis(null);
                setQuestions([]);
                setScenarios([]);
                setRequirements(initialRequirements);
                setApproved([]);
                setEditableBrief(null);
                setCompletedDeliverables([]);
                setSelectedProjectId(null);
              }}
              placeholder="Paste the client's complete project request here..."
            />

            <div className="br-dashboard-actions">
              <span>{request.length} characters</span>

              <button
                type="button"
                className="br-dashboard-analyze"
                onClick={handleAnalyze}
                disabled={loading}
              >
                <Sparkles size={16} />
                {loading ? "Analyzing..." : "Analyze request"}
                <ArrowRight size={16} />
              </button>
            </div>
          </div>

          <div className="br-dashboard-card br-dashboard-overview">
            <div className="br-dashboard-card-heading">
              <CheckCircle2 size={20} />
              <div>
                <h3>Analysis overview</h3>
                <p>Requirement status at a glance.</p>
              </div>
            </div>

            <div className="br-dashboard-stat-grid">
              <div>
                <strong className="confirmed-number">
                  {analyzed ? counts.confirmed : "—"}
                </strong>
                <span>Confirmed</span>
              </div>

              <div>
                <strong className="unclear-number">
                  {analyzed ? counts.unclear : "—"}
                </strong>
                <span>Unclear</span>
              </div>

              <div>
                <strong className="missing-number">
                  {analyzed ? counts.missing : "—"}
                </strong>
                <span>Missing</span>
              </div>
            </div>

            <div className="br-dashboard-overview-note">
              {analyzed
                ? `${requirements.length} requirements identified. ${approved.length} approved by you.`
                : "Your extracted requirements, uncertainties and missing decisions will appear here after analysis."}
            </div>

            {analyzed && (
              <button
                type="button"
                className="br-dashboard-analyze br-open-brief"
                onClick={() => { setStage("brief"); setShowBrief(true); }}
              >
                Review and edit My Brief <ArrowRight size={16} />
              </button>
            )}

            <div className="br-dashboard-review-note">
              <CircleHelp size={16} />
              AI suggestions require human review.
            </div>
          </div>
        </div>
      </section>
      <section className="br-workspace" id="review-workspace" aria-label="Scope review workspace">
        <div className="br-section-heading">
          <h2>Review, compare &amp; approve</h2>
          {!analyzed && (
            <div className="br-preview-tag">
              <span /> EXAMPLE PREVIEW — CLICK ANALYSE FOR LIVE AI OUTPUT
            </div>
          )}

          <div className="br-preview-tag">
            <span />
            {analyzed ? "LIVE GEMINI ANALYSIS" : "SAMPLE PREVIEW DATA"}
          </div>
        </div>

        <div className="br-grid">
          <div className="br-panel">
            <div className="br-panel-heading">
              <div>
                <div className="br-panel-icon">
                  <CheckCircle2 size={18} />
                </div>
                <div>
                  <h3>Extracted requirements</h3>
                  <p>Click any item to toggle approval in your brief.</p>
                </div>
              </div>
              <div className="br-count">{approved.length} approved</div>
            </div>

            <div className="br-legend">
              <span className="conf">CONFIRMED ({counts.confirmed})</span>
              <span className="unclear">UNCLEAR ({counts.unclear})</span>
              <span className="missing">MISSING ({counts.missing})</span>
            </div>

            <div className="br-req-list">
              {/* {requirements.map((item) => {
                const isApproved = approved.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`br-req ${isApproved ? "is-approved" : ""}`}
                    onClick={() => toggleApproval(item.id)}
                  >
                    <span className={`br-status ${item.status}`} />
                    <span className="br-req-main">
                      <b>{item.text}</b>
                      <small>{item.evidence}</small>
                    </span>
                    <span className="br-req-state">
                      {isApproved ? (
                        <>
                          <Check size={13} /> Approved
                        </>
                      ) : (
                        "Include"
                      )}
                    </span>
                  </button>
                );
              })} */}

              {requirements.map((item) => {
                const isApproved = approved.includes(item.id);

                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`br-req ${isApproved ? "is-approved" : ""}`}
                    onClick={() => toggleApproval(item.id)}
                  >
                    <span className={`br-status ${item.status}`} />

                    <span className="br-req-main">
                      <b>{item.title}</b>
                      <small>{item.description}</small>
                      {item.evidence && (
                        <small>Evidence: “{item.evidence}”</small>
                      )}
                    </span>

                    <span className="br-req-state">
                      {isApproved ? (
                        <>
                          <Check size={13} /> Approved
                        </>
                      ) : (
                        "Include"
                      )}
                    </span>
                  </button>
                );
              })}


              <div className="br-vague-panel">
                <div className="br-vague-heading">
                  <div>
                    <span className="br-vague-icon">
                      <CircleHelp size={18} />
                    </span>
                  </div>
                  <div>
                    <h3>Vague phrase detection</h3>
                    <p>Words that need clarification before scope is agreed.</p>
                  </div>
                  <span className="br-vague-count">
                    {analysis?.vaguePhrases?.length || 0} FOUND
                  </span>
                </div>

                {analysis?.vaguePhrases?.length ? (
                  <div className="br-vague-items">
                    {analysis.vaguePhrases.map((item, index) => (
                      <div className="br-vague-item" key={`${item.phrase}-${index}`}>
                        <div className="br-vague-item-top">
                          <span className="br-vague-quote">
                            “{item.phrase}”
                          </span>
                          <span className="br-vague-tag">NEEDS CLARIFICATION</span>
                        </div>

                        <div className="br-vague-explanation">
                          <strong>Why it is vague</strong>
                          <p>{item.whyItIsVague}</p>
                        </div>

                        <div className="br-vague-clarification">
                          <strong>Suggested clarification</strong>
                          <p>{item.clarification}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="br-vague-empty">
                    <CheckCircle2 size={20} />
                    <p>
                      {analyzed
                        ? "No vague phrases were identified in this request."
                        : "Run an analysis to detect vague client wording."}
                    </p>
                  </div>
                )}
              </div>

            </div>
          </div>

          <div className="br-panel">
            <div className="br-panel-heading">
              <div>
                <div className="br-panel-icon twin">
                  <GitBranch size={18} />
                </div>
                <div>
                  <h3>ScopeTwin comparison</h3>
                  <p>Side-by-side scope interpretations before committing.</p>
                </div>
              </div>
              <div className="br-hypo">OPTION {scenario}</div>
            </div>

            <div className="br-scenario-tabs">
              <button
                type="button"
                className={scenario === "A" ? "active" : ""}
                onClick={() => setScenario("A")}
              >
                Scenario A <small>Lean</small>
              </button>
              <button
                type="button"
                className={scenario === "B" ? "active" : ""}
                onClick={() => setScenario("B")}
              >
                Scenario B <small>Custom</small>
              </button>
            </div>

            {/* <h4 className="br-scenario-title">{scenarioInfo.name}</h4>
            <p className="br-scenario-detail">{scenarioInfo.detail}</p>

            <div className="br-mini-label">INCLUDED SCOPE</div>
            <ul className="br-feature-list">
              {scenarioInfo.features.map((f) => (
                <li key={f}>
                  <CheckCircle2 size={14} /> {f}
                </li>
              ))}
            </ul> */}
            <h4 className="br-scenario-title">
              {scenarioInfo?.name || "Run an analysis first"}
            </h4>

            <p className="br-scenario-detail">
              {scenarioInfo?.interpretation || ""}
            </p>

            <div className="br-mini-label">INCLUDED SCOPE</div>

            <ul className="br-feature-list">
              {(scenarioInfo?.includedFeatures || []).map((item) => (
                <li key={item}>
                  <CheckCircle2 size={14} /> {item}
                </li>
              ))}
            </ul>

            <div className="br-mini-label">EXCLUDED SCOPE</div>

            <ul className="br-question-list">
              {(scenarioInfo?.excludedFeatures || []).map((item, index) => (
                <li key={`excluded-${index}-${item}`}>
                  <CircleHelp size={14} /> {item}
                </li>
              ))}
            </ul>

            <div className="br-mini-label">DEPENDENCIES</div>
            <ul className="br-question-list">
              {(scenarioInfo?.dependencies || []).map((item, index) => (
                <li key={`dependency-${index}-${item}`}>
                  <CircleHelp size={14} /> {item}
                </li>
              ))}
            </ul>

            <p className="br-caveat">
              {scenarioInfo?.scopeImpact}
              {" "}Hypothetical only — client approval is required.
            </p>

            <div className="br-mini-label">OPEN DECISIONS</div>
            {/* <ul className="br-question-list">
              {scenarioInfo.decisions.map((d) => (
                <li key={d}>
                  <CircleHelp size={14} /> {d}
                </li>
              ))}
            </ul> */}
            <ul className="br-question-list">
              {(analysis?.brief.openDecisions || []).map((item, index) => (
                <li key={`decision-${index}-${item}`}>
                  <CircleHelp size={14} /> {item}
                </li>
              ))}
            </ul>

            <p className="br-caveat">
              ScopeTwin scenarios are hypothetical models to surface trade-offs early; nothing is locked until client sign-off.
            </p>
          </div>
        </div>

        <div className="br-bottom-grid">
          <div className="br-question-card">
            <p className="br-eyebrow">CLIENT QUESTIONS</p>
            <h3>What to clarify before kickoff</h3>
            {/* <ol>
              <li>Which pages and user journeys must the first release include?</li>
              <li>Which payment provider should be integrated?</li>
              <li>What does “quickly” mean: a target date or milestone plan?</li>
              <li>Who will provide product content, images and pricing?</li>
            </ol> */}

            {questions.length ? (
              <ol>
                {questions.map((item) => (
                  <li key={item.id}>
                    <strong>{item.question}</strong>
                    <small> — {item.priority} priority: {item.reason}</small>
                  </li>
                ))}
              </ol>
            ) : (
              <p>{analyzed ? "No clarification questions were generated." : "Run an analysis to generate client-ready questions."}</p>
            )}
          </div>

          <div className="br-brief-card">
            <p className="br-eyebrow">DELIVERABLE</p>
            <h2>Turn approved scope into one brief.</h2>
            <p>
              Export your approved requirements, open decisions, ScopeTwin choice, and client questions in a single copyable brief.
            </p>
            <button type="button" className="br-dark-btn" onClick={() => setShowBrief(true)}>
              Open project brief <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </section>


      <style jsx>{`
        .br-guided-flow {
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 10px;
          margin: 22px 0 26px;
        }
        .br-flow-step {
          position: relative;
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
          padding: 13px 12px;
          border: 1px solid rgba(50, 35, 30, .13);
          border-radius: 15px;
          background: rgba(255,255,255,.58);
          color: #332b27;
          text-align: left;
          cursor: pointer;
          transition: transform .2s ease, background .2s ease, border-color .2s ease;
        }
        .br-flow-step:hover { transform: translateY(-2px); }
        .br-flow-step.active { background: #fff0e8; border-color: #e99b82; }
        .br-flow-step.done .br-flow-number { background: #315f4a; color: white; }
        .br-flow-number {
          display: grid; place-items: center; flex: 0 0 31px; height: 31px;
          border-radius: 50%; background: #f2ded3; font-size: 11px; font-weight: 800;
        }
        .br-flow-copy { display: grid; gap: 3px; min-width: 0; }
        .br-flow-copy strong { font-size: 12px; line-height: 1.2; }
        .br-flow-copy small { color: #766b65; font-size: 10px; line-height: 1.25; }
        .br-flow-arrow { margin-left: auto; color: #a18e84; font-size: 16px; }
        .br-open-brief { margin-top: 16px; }
        .br-editor-modal { max-height: 88vh; overflow: auto; }
        .br-editor-content { display: grid; gap: 15px; padding: 4px 2px 14px; }
        .br-edit-section {
          display: grid; gap: 9px; padding: 15px;
          border: 1px solid rgba(50,35,30,.12); border-radius: 13px; background: #fffaf7;
        }
        .br-edit-section h3 { display: flex; align-items: baseline; flex-wrap: wrap; gap: 8px; margin: 0; font-size: 15px; }
        .br-edit-section h3 span { color: #887970; font-size: 11px; font-weight: 400; }
        .br-edit-section textarea, .br-edit-section input:not([type="checkbox"]), .br-edit-section select {
          width: 100%; box-sizing: border-box; border: 1px solid #dfd0c8; border-radius: 8px;
          padding: 10px 11px; background: white; color: #302824; font: inherit; font-size: 13px;
        }
        .br-edit-section textarea { resize: vertical; line-height: 1.5; }
        .br-edit-requirement, .br-edit-question {
          display: grid; gap: 8px; padding: 11px; border: 1px solid #eadbd3; border-radius: 10px; background: white;
        }
        .br-edit-requirement-top { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
        .br-edit-requirement-top select { max-width: 145px; }
        .br-edit-include, .br-deliverable-row { display: flex; align-items: center; gap: 8px; color: #4b403a; font-size: 12px; }
        .br-edit-include input, .br-deliverable-row input { accent-color: #315f4a; }
        .br-edit-evidence { margin: 0; color: #786b64; font-size: 11px; line-height: 1.45; }
        .br-deliverable-row { padding: 5px 0; }
        .br-edit-field-label { margin-top: 5px; color: #6f625a; font-size: 11px; font-weight: 700; }
        .br-original-request { margin: 0; padding: 12px; border-left: 3px solid #df987e; background: white; color: #5e514a; font-size: 13px; line-height: 1.5; white-space: pre-wrap; }
        .br-edit-preview summary { cursor: pointer; font-size: 13px; font-weight: 700; }
        .br-edit-preview pre { max-height: 260px; overflow: auto; white-space: pre-wrap; font-size: 11px; }
        .br-editor-empty { padding: 25px; text-align: center; }
        @media (max-width: 760px) {
          .br-guided-flow { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .br-flow-step:last-child { grid-column: 1 / -1; }
          .br-flow-arrow { display: none; }
          .br-editor-modal { max-height: 92vh; }
        }

        .br-project-selector {
          margin-bottom: 20px;
          padding: 16px;
          border: 1px solid #e8e2db;
          border-radius: 12px;
          background: #faf9f6;
        }

        .br-project-selector label {
          display: block;
          margin: 0 0 10px;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #987b75;
        }

        .br-project-toggle {
          display: flex;
          gap: 8px;
          margin-bottom: 12px;
        }

        .br-project-toggle-btn {
          flex: 1;
          padding: 8px 12px;
          border: 1px solid #d4c8bd;
          border-radius: 8px;
          background: #fff;
          color: #6f625a;
          font-size: 11px;
          font-weight: 800;
          cursor: pointer;
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }

        .br-project-toggle-btn.active {
          border-color: #2b1014;
          background: #2b1014;
          color: #fff7ed;
        }

        .br-project-toggle-btn:hover:not(.active) {
          border-color: #6f625a;
        }

        .br-project-dropdown select {
          width: 100%;
          padding: 10px 14px;
          border: 1px solid #d4c8bd;
          border-radius: 8px;
          background: #fff;
          color: #2b1014;
          font-size: 13px;
          font-weight: 600;
        }

        .br-project-dropdown select:focus {
          outline: none;
          border-color: #2b1014;
        }
      `}</style>

      <section className="br-howto-section" aria-label="How to use BriefReady">
        <div className="br-howto-card">
          <div className="br-howto-head">
            <span className="br-howto-eyebrow">QUICK GUIDE</span>
            <h2>How to Use BriefReady</h2>
            <p>Turn any vague client message into an agreed, exportable project brief in five steps.</p>
          </div>
          <div className="br-howto-timeline">
            {[
              {
                num: "01",
                title: "Paste or Reopen",
                body: "Use Reopen Existing Project Brief to reload a saved brief, or enter a new project name, optional version name, and paste the client's request (30+ chars).",
                tip: "Tip: Reopening a saved brief restores requirements, ScopeTwin, and draft edits instantly.",
              },
              {
                num: "02",
                title: "Run Analysis",
                body: "Click Analyse to extract Confirmed, Unclear, and Missing requirements backed by exact quotes from the client's message.",
                tip: "Tip: Any quote that cannot be matched word-for-word is flagged for human review.",
              },
              {
                num: "03",
                title: "Compare ScopeTwin",
                body: "Toggle between Reading A (Lean MVP) and Reading B (Expanded Build) to compare inclusions, exclusions, and client dependencies.",
                tip: "Tip: Both ScopeTwin readings stay hypothetical until you choose one.",
              },
              {
                num: "04",
                title: "Review Questions",
                body: "Check prioritized High / Medium / Low client questions and vague-phrase clarifications before locking in scope.",
                tip: "Tip: Start client calls with High-priority blockers first.",
              },
              {
                num: "05",
                title: "Export & Guard",
                body: "Edit the draft brief, copy to clipboard or download an A4 PDF, and open ScopeGuard anytime to track future scope changes.",
                tip: "Tip: Every new analysis is auto-saved as an approved V1 baseline in ScopeGuard.",
              },
            ].map((step, idx) => {
              const isActive = activeGuideStep === idx;
              return (
                <button
                  key={step.num}
                  type="button"
                  className={`br-howto-step ${isActive ? "is-active" : ""}`}
                  style={{ animationDelay: `${idx * 70}ms` }}
                  onMouseEnter={() => setActiveGuideStep(idx)}
                  onFocus={() => setActiveGuideStep(idx)}
                  onClick={() => setActiveGuideStep(idx)}
                >
                  <span className="br-howto-num">{step.num}</span>
                  <div className="br-howto-step-body">
                    <div className="br-howto-step-head">
                      <h3>{step.title}</h3>
                      <span className="br-howto-chevron">{isActive ? "Active" : "View tip"}</span>
                    </div>
                    <p>{step.body}</p>
                    <div className={`br-howto-tip ${isActive ? "open" : ""}`}>
                      <span>{step.tip}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <style jsx>{`
        .br-howto-section {
          max-width: 1320px;
          margin: 28px auto 0;
          padding: 0 5.5%;
        }
        .br-howto-card {
          background: rgba(255, 250, 244, 0.94);
          border: 1px solid rgba(43, 16, 20, 0.12);
          border-radius: 22px;
          padding: 28px 32px;
          box-shadow: 0 14px 36px rgba(43, 16, 20, 0.06);
        }
        .br-howto-head {
          margin-bottom: 22px;
        }
        .br-howto-eyebrow {
          display: inline-block;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.16em;
          color: #c85a32;
          margin-bottom: 6px;
        }
        .br-howto-head h2 {
          margin: 0 0 6px;
          font-size: 24px;
          font-weight: 900;
          letter-spacing: -0.03em;
          color: var(--ink);
        }
        .br-howto-head p {
          margin: 0;
          font-size: 13px;
          color: var(--muted);
        }
        .br-howto-timeline {
          position: relative;
          display: flex;
          flex-direction: column;
          gap: 12px;
          padding-left: 18px;
        }
        .br-howto-timeline::before {
          content: "";
          position: absolute;
          left: 31px;
          top: 22px;
          bottom: 22px;
          width: 2px;
          background: linear-gradient(180deg, #c85a32 0%, #e4d8cd 100%);
          border-radius: 2px;
        }
        .br-howto-step {
          position: relative;
          width: 100%;
          text-align: left;
          background: #ffffff;
          border: 1.5px solid #e6ddd4;
          border-radius: 16px;
          padding: 16px 18px;
          display: flex;
          align-items: flex-start;
          gap: 16px;
          cursor: pointer;
          transition: transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1), border-color 0.2s, box-shadow 0.25s, background 0.2s;
          animation: brStepFadeIn 0.45s ease-out both;
        }
        .br-howto-step:hover {
          transform: translateX(6px);
          border-color: #c85a32;
          box-shadow: 0 8px 22px rgba(43, 16, 20, 0.08);
        }
        .br-howto-step.is-active {
          border-color: #2b1014;
          background: #fffdf9;
          box-shadow: 0 12px 28px rgba(43, 16, 20, 0.1);
          transform: translateX(6px);
        }
        .br-howto-num {
          position: relative;
          z-index: 1;
          flex-shrink: 0;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 30px;
          height: 30px;
          border-radius: 999px;
          background: var(--cream);
          border: 2px solid var(--ink);
          color: var(--ink);
          font-size: 11px;
          font-weight: 900;
          transition: background 0.25s, color 0.25s, transform 0.25s, box-shadow 0.25s;
        }
        .br-howto-step.is-active .br-howto-num {
          background: #c85a32;
          border-color: #c85a32;
          color: #ffffff;
          transform: scale(1.1);
          box-shadow: 0 0 0 5px rgba(200, 90, 50, 0.16);
        }
        .br-howto-step-body {
          flex: 1;
          min-width: 0;
        }
        .br-howto-step-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 4px;
        }
        .br-howto-step h3 {
          margin: 0;
          font-size: 15px;
          font-weight: 800;
          color: var(--ink);
        }
        .br-howto-chevron {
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
        .br-howto-step.is-active .br-howto-chevron {
          background: #2b1014;
          color: #fffaf4;
        }
        .br-howto-step p {
          margin: 0;
          font-size: 13px;
          line-height: 1.55;
          color: #5b4d47;
        }
        .br-howto-tip {
          display: grid;
          grid-template-rows: 0fr;
          opacity: 0;
          margin-top: 0;
          transition: grid-template-rows 0.28s ease, opacity 0.25s ease, margin-top 0.25s ease;
        }
        .br-howto-tip.open {
          grid-template-rows: 1fr;
          opacity: 1;
          margin-top: 10px;
        }
        .br-howto-tip > span {
          overflow: hidden;
          display: block;
          padding: 0 12px;
          border-radius: 8px;
          background: #f5efe8;
          font-size: 12px;
          font-weight: 700;
          color: #2b1014;
        }
        .br-howto-tip.open > span {
          padding: 8px 12px;
          border-left: 3px solid #c85a32;
        }
        @keyframes brStepFadeIn {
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
          .br-howto-step,
          .br-howto-num,
          .br-howto-tip {
            animation: none !important;
            transition: none !important;
          }
        }
        @media (max-width: 600px) {
          .br-howto-card {
            padding: 20px 16px;
          }
          .br-howto-timeline {
            padding-left: 0;
          }
          .br-howto-timeline::before {
            left: 15px;
          }
        }
      `}</style>

      <footer className="br-footer">
        <a
          className="br-logo"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setStage("intake");
          }}
        >
          <span className="br-logo-mark">
            <Layers3 size={15} />
          </span>
          BriefReady<span className="br-reg">®</span>
        </a>
        <span>SCOPE CLARITY FOR FREELANCERS &amp; SMALL TEAMS</span>
        <span>ZERO GUESSWORK</span>
      </footer>

      {notice && (
        <div className="br-toast" role="status">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")} aria-label="Dismiss notice">
            <X size={15} />
          </button>
        </div>
      )}

      {showBrief && (
        <div
          className="br-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Editable project brief"
          onClick={() => setShowBrief(false)}
        >
          <div className="br-modal br-editor-modal" onClick={(e) => e.stopPropagation()}>
            <div className="br-modal-head">
              <div>
                <p className="br-eyebrow">YOUR WORKING DOCUMENT · EDITABLE</p>
                <h2>My Brief — {projectName || "Untitled project"}</h2>
                {clientName.trim() && <p className="br-modal-note">Client: {clientName}</p>}
              </div>
              <button
                type="button"
                className="br-close"
                onClick={() => setShowBrief(false)}
                aria-label="Close brief editor"
              >
                <X size={18} />
              </button>
            </div>
            <p className="br-modal-note">
              Edit any field below. Your changes are used by Copy Brief and Download PDF.
              Original client wording is kept separate from your edits.
            </p>

            {!analysis || !editableBrief ? (
              <div className="br-editor-empty">
                <p>Run an analysis first to create your editable brief.</p>
                <button type="button" className="br-dark-btn" onClick={() => { setShowBrief(false); goToWorkspace(); }}>
                  Go to project setup
                </button>
              </div>
            ) : (
              <div className="br-editor-content">
                <section className="br-edit-section">
                  <h3>Project summary</h3>
                  <textarea
                    aria-label="Edit project summary"
                    value={editableBrief.projectSummary}
                    onChange={(e) => setEditableBrief((current) => current ? { ...current, projectSummary: e.target.value } : current)}
                    rows={3}
                  />
                </section>

                <section className="br-edit-section">
                  <h3>Original client request <span>source text</span></h3>
                  <blockquote className="br-original-request">{request}</blockquote>
                </section>

                <section className="br-edit-section">
                  <h3>Requirements <span>Edit details and choose what to include in the draft</span></h3>
                  {requirements.map((item) => (
                    <div className="br-edit-requirement" key={item.id}>
                      <div className="br-edit-requirement-top">
                        <label className="br-edit-include">
                          <input
                            type="checkbox"
                            checked={approved.includes(item.id)}
                            onChange={() => toggleApproval(item.id)}
                          />
                          Include in brief
                        </label>
                        <select
                          aria-label={`Status for ${item.title}`}
                          value={item.status}
                          onChange={(e) => updateRequirement(item.id, { status: e.target.value as Status })}
                        >
                          <option value="confirmed">Confirmed</option>
                          <option value="unclear">Unclear</option>
                          <option value="missing">Missing</option>
                        </select>
                      </div>
                      <input
                        aria-label="Requirement title"
                        value={item.title}
                        onChange={(e) => updateRequirement(item.id, { title: e.target.value })}
                        placeholder="Requirement title"
                      />
                      <textarea
                        aria-label="Requirement description"
                        value={item.description}
                        onChange={(e) => updateRequirement(item.id, { description: e.target.value })}
                        rows={2}
                        placeholder="Requirement description"
                      />
                      <p className="br-edit-evidence">
                        {item.evidence ? `Original evidence: “${item.evidence}”` : "No exact source quote — clarification required."}
                      </p>
                    </div>
                  ))}
                </section>

                <section className="br-edit-section">
                  <h3>Deliverables checklist <span>Tick items as they are completed</span></h3>
                  {(editableBrief.deliverables || []).map((item, index) => (
                    <label className="br-deliverable-row" key={`${item}-${index}`}>
                      <input
                        type="checkbox"
                        checked={completedDeliverables.includes(item)}
                        onChange={(e) => setCompletedDeliverables((current) =>
                          e.target.checked ? [...current, item] : current.filter((value) => value !== item)
                        )}
                      />
                      <span>{item}</span>
                    </label>
                  ))}
                  <label className="br-edit-field-label">Edit deliverables (one item per line)</label>
                  <textarea
                    aria-label="Edit deliverables"
                    value={editableBrief.deliverables.join("\n")}
                    onChange={(e) => updateBriefList("deliverables", e.target.value)}
                    rows={4}
                  />
                </section>

                {([
                  ["outOfScope", "Out of scope"],
                  ["openDecisions", "Open decisions"],
                  ["assumptions", "Assumptions"],
                ] as const).map(([key, title]) => (
                  <section className="br-edit-section" key={key}>
                    <h3>{title} <span>One item per line</span></h3>
                    <textarea
                      aria-label={`Edit ${title}`}
                      value={editableBrief[key].join("\n")}
                      onChange={(e) => updateBriefList(key, e.target.value)}
                      rows={Math.max(3, Math.min(7, editableBrief[key].length + 1))}
                    />
                  </section>
                ))}

                <section className="br-edit-section">
                  <h3>Client questions <span>Edit the questions before sharing</span></h3>
                  {questions.map((item) => (
                    <div className="br-edit-question" key={item.id}>
                      <textarea
                        aria-label="Edit client question"
                        value={item.question}
                        onChange={(e) => updateQuestion(item.id, { question: e.target.value })}
                        rows={2}
                      />
                      <input
                        aria-label="Edit question reason"
                        value={item.reason}
                        onChange={(e) => updateQuestion(item.id, { reason: e.target.value })}
                      />
                      <select
                        aria-label="Question priority"
                        value={item.priority}
                        onChange={(e) => updateQuestion(item.id, { priority: e.target.value as Question["priority"] })}
                      >
                        <option>High</option>
                        <option>Medium</option>
                        <option>Low</option>
                      </select>
                    </div>
                  ))}
                </section>

                <details className="br-edit-preview">
                  <summary>Preview the complete brief text</summary>
                  <pre>{briefText}</pre>
                </details>
              </div>
            )}

            <div className="br-modal-actions">
              <button type="button" className="br-outline-btn" onClick={copyBrief} disabled={!analysis}>
                <Copy size={14} /> Copy complete brief
              </button>
              <button type="button" className="br-dark-btn" onClick={downloadBriefPdf} disabled={!analysis}>
                <FileText size={14} /> Download PDF
              </button>
              <button type="button" className="br-dark-btn" onClick={() => setShowBrief(false)}>
                Save &amp; close <Check size={14} />
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
