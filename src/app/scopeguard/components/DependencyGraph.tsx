"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  FileCheck2,
  GitBranch,
  Layers,
  RotateCcw,
} from "lucide-react";
import {
  buildDependencyGraph,
  getDownstreamImpact,
  type ChangeStatusKind,
  type GraphChangeInput,
  type GraphNode,
  type GraphRequirementInput,
} from "@/lib/scopeguard/dependency-graph";

type DependencyGraphProps = {
  requirements: GraphRequirementInput[];
  deliverables: string[];
  changes?: GraphChangeInput[];
};

const CHANGE_COLORS: Record<
  ChangeStatusKind,
  { bg: string; border: string; text: string; badge: string }
> = {
  added: {
    bg: "#f0fdf6",
    border: "#23945c",
    text: "#166534",
    badge: "ADDED",
  },
  modified: {
    bg: "#fff8eb",
    border: "#dfa52a",
    text: "#815b22",
    badge: "MODIFIED",
  },
  removed: {
    bg: "#fef2f2",
    border: "#d75b55",
    text: "#991b1b",
    badge: "REMOVED",
  },
  unclear: {
    bg: "#fef3c7",
    border: "#d97706",
    text: "#92400e",
    badge: "UNCLEAR",
  },
  unchanged: {
    bg: "#f8f4ef",
    border: "#d4c8bd",
    text: "#6f625a",
    badge: "UNCHANGED",
  },
  not_mentioned: {
    bg: "#f8f4ef",
    border: "#d4c8bd",
    text: "#786b64",
    badge: "NOT MENTIONED",
  },
  baseline: {
    bg: "#ffffff",
    border: "#d4c8bd",
    text: "#2b1014",
    badge: "BASELINE",
  },
};

const NODE_WIDTH = 230;
const NODE_HEIGHT = 76;
const COL_GAP = 110;
const ROW_GAP = 22;
const PADDING_X = 48;
const PADDING_Y = 48;

export function DependencyGraph({
  requirements,
  deliverables,
  changes = [],
}: DependencyGraphProps) {
  const [filterChangedOnly, setFilterChangedOnly] = useState(false);

  const fullGraph = useMemo(
    () => buildDependencyGraph({ requirements, deliverables, changes }),
    [requirements, deliverables, changes]
  );

  const changedReqNodes = useMemo(
    () =>
      fullGraph.nodes.filter(
        (n) =>
          n.kind === "requirement" &&
          n.changeType !== "baseline" &&
          n.changeType !== "unchanged" &&
          n.changeType !== "not_mentioned"
      ),
    [fullGraph.nodes]
  );

  // Default to the first changed requirement if available, otherwise first requirement
  const defaultSelectedId = useMemo(() => {
    if (changedReqNodes.length > 0) return changedReqNodes[0].id;
    const firstReq = fullGraph.nodes.find((n) => n.kind === "requirement");
    return firstReq?.id ?? null;
  }, [changedReqNodes, fullGraph.nodes]);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    defaultSelectedId
  );

  const activeSelectedId =
    selectedNodeId && fullGraph.nodes.some((n) => n.id === selectedNodeId)
      ? selectedNodeId
      : defaultSelectedId;

  const visibleGraph = useMemo(() => {
    if (!filterChangedOnly || changedReqNodes.length === 0) {
      return fullGraph;
    }

    const keepNodeIds = new Set<string>();
    for (const changedNode of changedReqNodes) {
      const impact = getDownstreamImpact(fullGraph, changedNode.id);
      for (const id of impact.affectedNodeIds) keepNodeIds.add(id);
      for (const upId of impact.upstreamRequirementIds) keepNodeIds.add(upId);
    }

    return {
      nodes: fullGraph.nodes.filter((n) => keepNodeIds.has(n.id)),
      edges: fullGraph.edges.filter(
        (e) => keepNodeIds.has(e.source) && keepNodeIds.has(e.target)
      ),
    };
  }, [filterChangedOnly, changedReqNodes, fullGraph]);

  const downstream = useMemo(() => {
    if (!activeSelectedId) return null;
    return getDownstreamImpact(visibleGraph, activeSelectedId);
  }, [visibleGraph, activeSelectedId]);

  const layout = useMemo(() => {
    const reqNodes = visibleGraph.nodes.filter((n) => n.kind === "requirement");
    const delivNodes = visibleGraph.nodes.filter((n) => n.kind === "deliverable");
    const compNodes = visibleGraph.nodes.filter((n) => n.kind === "component");

    const positions = new Map<string, { x: number; y: number }>();

    const placeColumn = (nodes: GraphNode[], colIndex: number) => {
      const x = PADDING_X + colIndex * (NODE_WIDTH + COL_GAP);
      nodes.forEach((node, idx) => {
        const y = PADDING_Y + idx * (NODE_HEIGHT + ROW_GAP);
        positions.set(node.id, { x, y });
      });
    };

    placeColumn(reqNodes, 0);
    placeColumn(delivNodes, 1);
    placeColumn(compNodes, 2);

    const maxRows = Math.max(reqNodes.length, delivNodes.length, compNodes.length, 1);
    const width = PADDING_X * 2 + NODE_WIDTH * 3 + COL_GAP * 2;
    const height = Math.max(260, PADDING_Y * 2 + maxRows * (NODE_HEIGHT + ROW_GAP) - ROW_GAP);

    return { positions, width, height, reqNodes, delivNodes, compNodes };
  }, [visibleGraph.nodes]);

  const nodeById = useMemo(
    () => new Map(visibleGraph.nodes.map((n) => [n.id, n])),
    [visibleGraph.nodes]
  );

  const selectedNode = activeSelectedId ? nodeById.get(activeSelectedId) ?? null : null;

  if (fullGraph.nodes.length === 0) {
    return (
      <div className="br-panel">
        <div className="br-panel-heading">
          <div className="br-panel-icon">
            <GitBranch size={18} />
          </div>
          <div>
            <h3>Requirement Dependency &amp; Impact Graph</h3>
            <p>Add baseline requirements or run a comparison to map dependencies.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="br-panel br-dep-graph-panel">
      <div className="br-dep-graph-topbar">
        <div className="br-panel-heading" style={{ marginBottom: 0 }}>
          <div className="br-panel-icon">
            <GitBranch size={18} />
          </div>
          <div>
            <h3>Requirement Dependency &amp; Impact Graph</h3>
            <p>
              Click any requirement, deliverable, or component to trace downstream effects before accepting scope changes.
            </p>
          </div>
        </div>

        <div className="br-dep-graph-controls">
          {changedReqNodes.length > 0 && (
            <button
              type="button"
              className={`br-outline-btn ${filterChangedOnly ? "br-dep-filter-active" : ""}`}
              onClick={() => setFilterChangedOnly((prev) => !prev)}
            >
              {filterChangedOnly ? "Show All Nodes" : `Changed Only (${changedReqNodes.length})`}
            </button>
          )}
          {activeSelectedId && (
            <button
              type="button"
              className="br-outline-btn"
              onClick={() => setSelectedNodeId(null)}
              title="Clear selection"
            >
              <RotateCcw size={13} /> Reset
            </button>
          )}
        </div>
      </div>

      {changedReqNodes.length > 0 && (
        <div className="br-dep-quick-select">
          <span className="br-dep-quick-label">Changed requirements:</span>
          {changedReqNodes.map((node) => {
            const isActive = activeSelectedId === node.id;
            const palette = CHANGE_COLORS[node.changeType];
            return (
              <button
                key={node.id}
                type="button"
                className={`br-dep-quick-pill ${isActive ? "active" : ""}`}
                style={{
                  borderColor: palette.border,
                  background: isActive ? palette.border : palette.bg,
                  color: isActive ? "#ffffff" : palette.text,
                }}
                onClick={() => setSelectedNodeId(node.id)}
              >
                <span>{node.label}</span>
                <span className="br-dep-pill-tag">{palette.badge}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="br-dep-legend">
        <span className="br-dep-legend-item">
          <span className="br-dep-dot" style={{ background: "#23945c" }} /> Added
        </span>
        <span className="br-dep-legend-item">
          <span className="br-dep-dot" style={{ background: "#dfa52a" }} /> Modified
        </span>
        <span className="br-dep-legend-item">
          <span className="br-dep-dot" style={{ background: "#d75b55" }} /> Removed
        </span>
        <span className="br-dep-legend-item">
          <span className="br-dep-line-solid" /> Explicit link
        </span>
        <span className="br-dep-legend-item">
          <span className="br-dep-line-dashed" /> Inferred link
        </span>
      </div>

      <div className="br-dep-workspace">
        <div className="br-dep-canvas-scroll">
          <div
            className="br-dep-canvas"
            style={{ width: layout.width, height: layout.height }}
          >
            {/* Column Headers */}
            <div className="br-dep-col-header" style={{ left: PADDING_X, width: NODE_WIDTH }}>
              <Layers size={13} /> Requirements ({layout.reqNodes.length})
            </div>
            <div
              className="br-dep-col-header"
              style={{ left: PADDING_X + NODE_WIDTH + COL_GAP, width: NODE_WIDTH }}
            >
              <FileCheck2 size={13} /> Deliverables ({layout.delivNodes.length})
            </div>
            <div
              className="br-dep-col-header"
              style={{ left: PADDING_X + (NODE_WIDTH + COL_GAP) * 2, width: NODE_WIDTH }}
            >
              <Box size={13} /> Affected Components ({layout.compNodes.length})
            </div>

            {/* SVG Edges */}
            <svg
              className="br-dep-svg"
              width={layout.width}
              height={layout.height}
              viewBox={`0 0 ${layout.width} ${layout.height}`}
            >
              <defs>
                <marker
                  id="br-arrow-default"
                  markerWidth="8"
                  markerHeight="8"
                  refX="7"
                  refY="4"
                  orient="auto"
                >
                  <path d="M0,1 L7,4 L0,7 Z" fill="#b5a69b" />
                </marker>
                <marker
                  id="br-arrow-active"
                  markerWidth="8"
                  markerHeight="8"
                  refX="7"
                  refY="4"
                  orient="auto"
                >
                  <path d="M0,1 L7,4 L0,7 Z" fill="#d75b55" />
                </marker>
                <marker
                  id="br-arrow-dep"
                  markerWidth="8"
                  markerHeight="8"
                  refX="7"
                  refY="4"
                  orient="auto"
                >
                  <path d="M0,1 L7,4 L0,7 Z" fill="#23945c" />
                </marker>
              </defs>

              {visibleGraph.edges.map((edge) => {
                const src = layout.positions.get(edge.source);
                const tgt = layout.positions.get(edge.target);
                if (!src || !tgt) return null;

                const isHighlighted = downstream?.affectedEdgeIds.has(edge.id) ?? false;
                const isDimmed = Boolean(downstream && !isHighlighted);

                let d = "";
                if (edge.kind === "depends_on") {
                  // Arc on the left side of the Requirements column
                  const x1 = src.x;
                  const y1 = src.y + NODE_HEIGHT / 2;
                  const x2 = tgt.x;
                  const y2 = tgt.y + NODE_HEIGHT / 2;
                  const arcOffset = Math.min(42, 18 + Math.abs(y2 - y1) * 0.14);
                  d = `M ${x1} ${y1} C ${x1 - arcOffset} ${y1}, ${x2 - arcOffset} ${y2}, ${x2} ${y2}`;
                } else {
                  const x1 = src.x + NODE_WIDTH;
                  const y1 = src.y + NODE_HEIGHT / 2;
                  const x2 = tgt.x;
                  const y2 = tgt.y + NODE_HEIGHT / 2;
                  const cx = (x1 + x2) / 2;
                  d = `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`;
                }

                const stroke = isHighlighted
                  ? edge.kind === "depends_on"
                    ? "#23945c"
                    : "#d75b55"
                  : "#bfb1a7";

                const markerEnd = isHighlighted
                  ? edge.kind === "depends_on"
                    ? "url(#br-arrow-dep)"
                    : "url(#br-arrow-active)"
                  : "url(#br-arrow-default)";

                return (
                  <path
                    key={edge.id}
                    d={d}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={isHighlighted ? 2.5 : 1.5}
                    strokeDasharray={edge.inferred ? "5 4" : undefined}
                    opacity={isDimmed ? 0.18 : isHighlighted ? 1 : 0.72}
                    markerEnd={markerEnd}
                  />
                );
              })}
            </svg>

            {/* Interactive Nodes */}
            {visibleGraph.nodes.map((node) => {
              const pos = layout.positions.get(node.id);
              if (!pos) return null;

              const isSelected = activeSelectedId === node.id;
              const isAffected = downstream?.affectedNodeIds.has(node.id) ?? false;
              const isUpstream =
                downstream?.upstreamRequirementIds.includes(node.id) ?? false;
              const isDimmed = Boolean(
                downstream && !isAffected && !isUpstream
              );
              const palette = CHANGE_COLORS[node.changeType];

              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() =>
                    setSelectedNodeId(isSelected ? null : node.id)
                  }
                  className={`br-dep-node ${isSelected ? "selected" : ""} ${
                    isAffected && !isSelected ? "affected" : ""
                  }`}
                  style={{
                    left: pos.x,
                    top: pos.y,
                    width: NODE_WIDTH,
                    height: NODE_HEIGHT,
                    background: palette.bg,
                    borderColor: isSelected
                      ? "#2b1014"
                      : isAffected
                        ? "#d75b55"
                        : palette.border,
                    opacity: isDimmed ? 0.3 : 1,
                  }}
                >
                  <div className="br-dep-node-top">
                    <span
                      className="br-dep-node-badge"
                      style={{ color: palette.text }}
                    >
                      {node.kind === "requirement"
                        ? palette.badge
                        : node.kind === "deliverable"
                          ? "DELIVERABLE"
                          : "COMPONENT"}
                    </span>
                    {isAffected && !isSelected && (
                      <span className="br-dep-impact-tag">IMPACTED</span>
                    )}
                    {isUpstream && (
                      <span className="br-dep-upstream-tag">UPSTREAM</span>
                    )}
                  </div>
                  <div className="br-dep-node-title" title={node.label}>
                    {node.label}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Downstream Impact Inspector */}
        <aside className="br-dep-inspector">
          {selectedNode && downstream ? (
            <>
              <div className="br-dep-inspector-head">
                <span className="br-dep-inspector-kind">
                  {selectedNode.kind.toUpperCase()}
                </span>
                <h4>{selectedNode.label}</h4>
                {selectedNode.description && (
                  <p className="br-dep-inspector-desc">
                    {selectedNode.description}
                  </p>
                )}
              </div>

              <div className="br-dep-inspector-group">
                <h5>
                  <GitBranch size={13} /> Depends On (Upstream)
                </h5>
                {downstream.upstreamRequirementIds.length === 0 ? (
                  <p className="br-dep-empty">No upstream requirement dependencies</p>
                ) : (
                  <ul>
                    {downstream.upstreamRequirementIds.map((id) => (
                      <li key={id}>
                        <button
                          type="button"
                          className="br-dep-link-btn"
                          onClick={() => setSelectedNodeId(id)}
                        >
                          {nodeById.get(id)?.label ?? id}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="br-dep-inspector-group">
                <h5>
                  <AlertTriangle size={13} /> Downstream Dependent Requirements (
                  {downstream.dependentRequirementIds.length})
                </h5>
                {downstream.dependentRequirementIds.length === 0 ? (
                  <p className="br-dep-empty">No downstream requirement dependencies</p>
                ) : (
                  <ul>
                    {downstream.dependentRequirementIds.map((id) => (
                      <li key={id}>
                        <button
                          type="button"
                          className="br-dep-link-btn"
                          onClick={() => setSelectedNodeId(id)}
                        >
                          {nodeById.get(id)?.label ?? id}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="br-dep-inspector-group">
                <h5>
                  <CheckCircle2 size={13} /> Related Deliverables (
                  {downstream.affectedDeliverableIds.length})
                </h5>
                {downstream.affectedDeliverableIds.length === 0 ? (
                  <p className="br-dep-empty">No linked deliverables</p>
                ) : (
                  <ul>
                    {downstream.affectedDeliverableIds.map((id) => (
                      <li key={id}>
                        <button
                          type="button"
                          className="br-dep-link-btn"
                          onClick={() => setSelectedNodeId(id)}
                        >
                          {nodeById.get(id)?.label ?? id}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="br-dep-inspector-group">
                <h5>
                  <Box size={13} /> Potentially Affected Components (
                  {downstream.affectedComponentIds.length})
                </h5>
                {downstream.affectedComponentIds.length === 0 ? (
                  <p className="br-dep-empty">No affected components identified</p>
                ) : (
                  <ul>
                    {downstream.affectedComponentIds.map((id) => (
                      <li key={id} className="br-dep-comp-item">
                        {nodeById.get(id)?.label ?? id}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          ) : (
            <div className="br-dep-inspector-empty">
              <GitBranch size={20} />
              <p>Select any node in the graph to inspect upstream dependencies and downstream impact.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
