"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CheckCircle2, FileText, Printer } from "lucide-react";

type ShareableBrief = {
  id: string;
  versionNumber: number;
  title?: string | null;
  originalRequest: string;
  briefData: {
    projectSummary?: string;
    objective?: string;
    requirements?: Array<{
      id: string;
      title?: string;
      description?: string;
      status?: string;
      evidence?: string;
    }>;
    deliverables?: string[];
    outOfScope?: string[];
    openDecisions?: string[];
    assumptions?: Array<string | { assumptionText?: string }>;
  };
  isApproved: boolean;
  approvedAt?: string | null;
  createdAt: string;
  project: {
    id: string;
    name: string;
    clientName?: string | null;
  };
};

function ShareableBriefContent() {
  const params = useParams<{ versionId: string }>();
  const versionId = params?.versionId;

  const [brief, setBrief] = useState<ShareableBrief | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingOff, setSigningOff] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!versionId) return;
    let cancelled = false;

    fetch(`/api/brief/${versionId}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (!data.success) {
          setError(data.error || "Brief not found.");
        } else {
          setBrief(data.data as ShareableBrief);
        }
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load brief.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [versionId]);

  const handleSignOff = async () => {
    if (!versionId || !brief || brief.isApproved) return;
    setSigningOff(true);
    setNotice("");
    try {
      const resp = await fetch(`/api/brief/${versionId}`, { method: "POST" });
      const data = await resp.json();
      if (!resp.ok || !data.success) {
        throw new Error(data.error || "Failed to record sign-off.");
      }
      setBrief((prev) =>
        prev
          ? {
              ...prev,
              isApproved: true,
              approvedAt: data.data.approvedAt,
            }
          : prev
      );
      setNotice("Brief approved and signed off.");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Failed to sign off.");
    } finally {
      setSigningOff(false);
    }
  };

  if (loading) {
    return (
      <main className="br-shell" style={{ padding: "60px 20px", textAlign: "center" }}>
        <p style={{ fontWeight: 700, color: "#2b1014" }}>Loading project brief...</p>
      </main>
    );
  }

  if (error || !brief) {
    return (
      <main className="br-shell" style={{ padding: "60px 20px", textAlign: "center" }}>
        <div style={{ maxWidth: "520px", margin: "0 auto", background: "#fffdfa", padding: "32px", borderRadius: "16px", border: "1px solid #e4dad1" }}>
          <h1 style={{ margin: "0 0 8px", fontSize: "22px", color: "#2b1014" }}>Brief Unavailable</h1>
          <p style={{ margin: "0 0 20px", color: "#6f625a", fontSize: "14px" }}>{error || "This brief could not be found."}</p>
          <Link href="/" className="br-brief-pill" style={{ display: "inline-flex", textDecoration: "none" }}>
            Open BriefReady
          </Link>
        </div>
      </main>
    );
  }

  const bd = brief.briefData || {};
  const summary = bd.projectSummary || bd.objective || "";
  const requirements = bd.requirements || [];
  const deliverables = bd.deliverables || [];
  const outOfScope = bd.outOfScope || [];
  const openDecisions = bd.openDecisions || [];
  const assumptions = bd.assumptions || [];

  return (
    <main className="br-shell" style={{ padding: "32px 20px 64px" }}>
      <div style={{ maxWidth: "900px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "20px" }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
          <Link href="/" className="br-logo" style={{ textDecoration: "none" }}>
            <span className="br-logo-mark">
              <FileText size={16} />
            </span>
            BriefReady
          </Link>
          <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
            <button
              type="button"
              onClick={() => window.print()}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "9px 14px",
                borderRadius: "999px",
                border: "1px solid rgba(43,16,20,0.2)",
                background: "#fffaf4",
                color: "#2b1014",
                fontWeight: 800,
                fontSize: "12px",
              }}
            >
              <Printer size={14} /> Print
            </button>
            <button
              type="button"
              onClick={handleSignOff}
              disabled={brief.isApproved || signingOff}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "9px 16px",
                borderRadius: "999px",
                border: "none",
                background: brief.isApproved ? "#23945c" : "#2b1014",
                color: "#ffffff",
                fontWeight: 800,
                fontSize: "12px",
                cursor: brief.isApproved ? "default" : "pointer",
              }}
            >
              <CheckCircle2 size={14} />
              {brief.isApproved
                ? `Approved${brief.approvedAt ? ` (${new Date(brief.approvedAt).toLocaleDateString()})` : ""}`
                : signingOff
                  ? "Signing Off..."
                  : "Approve & Sign Off Brief"}
            </button>
          </div>
        </header>

        {notice && (
          <div style={{ padding: "12px 16px", borderRadius: "10px", background: "#e6f7ea", color: "#166534", fontWeight: 700, fontSize: "13px" }}>
            {notice}
          </div>
        )}

        <article style={{ background: "#fffdfa", border: "1px solid #e4dad1", borderRadius: "18px", padding: "32px", boxShadow: "0 14px 36px rgba(43,16,20,0.08)", display: "flex", flexDirection: "column", gap: "22px" }}>
          <div style={{ borderBottom: "1px solid #ece3da", paddingBottom: "16px", display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "16px", flexWrap: "wrap" }}>
            <div>
              <span style={{ fontSize: "11px", fontWeight: 800, letterSpacing: "0.12em", color: "#c85a32", textTransform: "uppercase" }}>
                PROJECT BRIEF · V{brief.versionNumber}
              </span>
              <h1 style={{ margin: "6px 0 4px", fontSize: "28px", fontWeight: 900, color: "#2b1014" }}>
                {brief.project.name}
              </h1>
              <p style={{ margin: 0, fontSize: "13px", color: "#6f625a" }}>
                {brief.title ? `${brief.title} · ` : ""}
                {brief.project.clientName ? `Client: ${brief.project.clientName} · ` : ""}
                Created {new Date(brief.createdAt).toLocaleDateString()}
              </p>
            </div>
            <span
              style={{
                padding: "6px 12px",
                borderRadius: "999px",
                fontSize: "11px",
                fontWeight: 900,
                background: brief.isApproved ? "#e6f7ea" : "#fff0d9",
                color: brief.isApproved ? "#166534" : "#93601a",
              }}
            >
              {brief.isApproved ? "CLIENT APPROVED" : "AWAITING SIGN-OFF"}
            </span>
          </div>

          {summary && (
            <section>
              <h2 style={{ margin: "0 0 8px", fontSize: "13px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.08em", color: "#786b64" }}>Objective</h2>
              <p style={{ margin: 0, fontSize: "14px", lineHeight: 1.6, color: "#2b1014" }}>{summary}</p>
            </section>
          )}

          <section>
            <h2 style={{ margin: "0 0 8px", fontSize: "13px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.08em", color: "#786b64" }}>Original Client Request</h2>
            <blockquote style={{ margin: 0, padding: "12px 16px", background: "#faf6f1", borderLeft: "3px solid #2b1014", borderRadius: "8px", fontSize: "13.5px", lineHeight: 1.55, color: "#2b1014" }}>
              {brief.originalRequest}
            </blockquote>
          </section>

          {requirements.length > 0 && (
            <section>
              <h2 style={{ margin: "0 0 10px", fontSize: "13px", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.08em", color: "#786b64" }}>Requirements ({requirements.length})</h2>
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {requirements.map((req) => (
                  <div key={req.id} style={{ padding: "12px 14px", borderRadius: "10px", border: "1px solid #ece3da", background: "#ffffff" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "8px", marginBottom: "4px" }}>
                      <strong style={{ fontSize: "14px", color: "#2b1014" }}>{req.title || "Requirement"}</strong>
                      {req.status && (
                        <span style={{ fontSize: "10px", fontWeight: 800, textTransform: "uppercase", color: "#23945c" }}>{req.status}</span>
                      )}
                    </div>
                    {req.description && <p style={{ margin: 0, fontSize: "13px", color: "#5b4d47" }}>{req.description}</p>}
                    {req.evidence && <p style={{ margin: "6px 0 0", fontSize: "12px", color: "#786b64" }}>Evidence: &ldquo;{req.evidence}&rdquo;</p>}
                  </div>
                ))}
              </div>
            </section>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "16px" }}>
            {deliverables.length > 0 && (
              <section style={{ padding: "14px", borderRadius: "10px", background: "#faf6f1", border: "1px solid #ece3da" }}>
                <h3 style={{ margin: "0 0 8px", fontSize: "12px", fontWeight: 800, textTransform: "uppercase", color: "#23945c" }}>Deliverables</h3>
                <ul style={{ margin: 0, paddingLeft: "16px", fontSize: "13px", color: "#2b1014", lineHeight: 1.55 }}>
                  {deliverables.map((d, i) => <li key={i}>{d}</li>)}
                </ul>
              </section>
            )}
            {outOfScope.length > 0 && (
              <section style={{ padding: "14px", borderRadius: "10px", background: "#faf6f1", border: "1px solid #ece3da" }}>
                <h3 style={{ margin: "0 0 8px", fontSize: "12px", fontWeight: 800, textTransform: "uppercase", color: "#d75b55" }}>Out of Scope</h3>
                <ul style={{ margin: 0, paddingLeft: "16px", fontSize: "13px", color: "#2b1014", lineHeight: 1.55 }}>
                  {outOfScope.map((o, i) => <li key={i}>{o}</li>)}
                </ul>
              </section>
            )}
            {openDecisions.length > 0 && (
              <section style={{ padding: "14px", borderRadius: "10px", background: "#faf6f1", border: "1px solid #ece3da" }}>
                <h3 style={{ margin: "0 0 8px", fontSize: "12px", fontWeight: 800, textTransform: "uppercase", color: "#815b22" }}>Open Decisions</h3>
                <ul style={{ margin: 0, paddingLeft: "16px", fontSize: "13px", color: "#2b1014", lineHeight: 1.55 }}>
                  {openDecisions.map((q, i) => <li key={i}>{q}</li>)}
                </ul>
              </section>
            )}
            {assumptions.length > 0 && (
              <section style={{ padding: "14px", borderRadius: "10px", background: "#faf6f1", border: "1px solid #ece3da" }}>
                <h3 style={{ margin: "0 0 8px", fontSize: "12px", fontWeight: 800, textTransform: "uppercase", color: "#6f625a" }}>Assumptions</h3>
                <ul style={{ margin: 0, paddingLeft: "16px", fontSize: "13px", color: "#2b1014", lineHeight: 1.55 }}>
                  {assumptions.map((a, i) => (
                    <li key={i}>{typeof a === "string" ? a : a.assumptionText || ""}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </article>
      </div>
    </main>
  );
}

export default function ShareableBriefPage() {
  return (
    <Suspense
      fallback={
        <main className="br-shell" style={{ padding: "60px 20px", textAlign: "center" }}>
          <p style={{ fontWeight: 700, color: "#2b1014" }}>Loading project brief...</p>
        </main>
      }
    >
      <ShareableBriefContent />
    </Suspense>
  );
}
