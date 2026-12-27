export type GraphNodeKind = "requirement" | "deliverable" | "component";

export type ChangeStatusKind =
  | "added"
  | "removed"
  | "modified"
  | "unchanged"
  | "not_mentioned"
  | "unclear"
  | "baseline";

export interface GraphNode {
  id: string;
  kind: GraphNodeKind;
  label: string;
  description?: string;
  changeType: ChangeStatusKind;
  reviewStatus?: string;
  priority?: string;
  sourceId?: string;
}

export type GraphEdgeKind = "depends_on" | "delivers" | "impacts";

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  kind: GraphEdgeKind;
  inferred?: boolean;
}

export interface DependencyGraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface DownstreamImpact {
  selectedNodeId: string;
  affectedNodeIds: Set<string>;
  affectedEdgeIds: Set<string>;
  upstreamRequirementIds: string[];
  dependentRequirementIds: string[];
  affectedDeliverableIds: string[];
  affectedComponentIds: string[];
}

export interface GraphRequirementInput {
  id: string;
  title?: string | null;
  description?: string | null;
  priority?: string | null;
  status?: string | null;
}

export interface GraphChangeInput {
  changeId: string;
  changeType: string;
  baselineRequirementId?: string | null;
  oldWording?: string | null;
  newWording?: string | null;
  explanation?: string;
  relatedRequirements: string[];
  affectedDeliverables: string[];
  potentialImpacts: string[];
  reviewStatus: string;
}

const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "into",
  "will",
  "must",
  "should",
  "need",
  "build",
  "create",
  "system",
  "project",
  "feature",
  "support",
  "user",
  "users",
]);

function tokenize(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
  return new Set(words);
}

function tokenOverlap(a: string, b: string): number {
  const setA = tokenize(a);
  const setB = tokenize(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let shared = 0;
  for (const token of setA) {
    if (setB.has(token)) shared++;
  }
  return shared / Math.min(setA.size, setB.size);
}

function reqNodeId(rawId: string): string {
  return `req:${rawId}`;
}

function delivNodeId(name: string): string {
  return `deliv:${name.trim().toLowerCase()}`;
}

function compNodeId(name: string): string {
  return `comp:${name.trim().toLowerCase()}`;
}

function addEdge(
  edgeMap: Map<string, GraphEdge>,
  source: string,
  target: string,
  kind: GraphEdgeKind,
  inferred = false
) {
  if (source === target) return;
  const id = `${source}->${target}:${kind}`;
  const existing = edgeMap.get(id);
  if (existing) {
    if (!inferred) existing.inferred = false;
    return;
  }
  edgeMap.set(id, { id, source, target, kind, inferred });
}

/**
 * Build a Requirement Dependency and Impact Graph from baseline brief data
 * and optional ScopeGuard change analysis results.
 */
export function buildDependencyGraph(params: {
  requirements: GraphRequirementInput[];
  deliverables: string[];
  changes?: GraphChangeInput[];
}): DependencyGraphData {
  const { requirements, deliverables, changes = [] } = params;
  const nodeMap = new Map<string, GraphNode>();
  const edgeMap = new Map<string, GraphEdge>();

  // Index changes by baselineRequirementId for quick lookup
  const changeByBaselineId = new Map<string, GraphChangeInput>();
  for (const c of changes) {
    if (c.baselineRequirementId) {
      changeByBaselineId.set(c.baselineRequirementId, c);
    }
  }

  // 1. Add baseline requirement nodes
  for (const req of requirements) {
    const matchingChange = changeByBaselineId.get(req.id);
    const id = reqNodeId(req.id);
    nodeMap.set(id, {
      id,
      kind: "requirement",
      label: req.title?.trim() || `Requirement ${req.id}`,
      description:
        matchingChange?.newWording ||
        matchingChange?.explanation ||
        req.description ||
        undefined,
      changeType: (matchingChange?.changeType as ChangeStatusKind) || "baseline",
      reviewStatus: matchingChange?.reviewStatus,
      priority: req.priority ?? undefined,
      sourceId: req.id,
    });
  }

  // 2. Add newly added requirements from changes (that have no baselineRequirementId)
  for (const change of changes) {
    if (!change.baselineRequirementId || !nodeMap.has(reqNodeId(change.baselineRequirementId))) {
      const id = reqNodeId(change.changeId);
      const labelSource = change.newWording || change.explanation || change.changeId;
      const shortLabel =
        labelSource.length > 48 ? `${labelSource.slice(0, 45)}...` : labelSource;
      nodeMap.set(id, {
        id,
        kind: "requirement",
        label: shortLabel,
        description: change.explanation || change.newWording || undefined,
        changeType: (change.changeType as ChangeStatusKind) || "added",
        reviewStatus: change.reviewStatus,
        sourceId: change.changeId,
      });
    }
  }

  // 3. Add deliverable nodes from baseline deliverables
  for (const deliv of deliverables) {
    const trimmed = deliv.trim();
    if (!trimmed) continue;
    const id = delivNodeId(trimmed);
    if (!nodeMap.has(id)) {
      nodeMap.set(id, {
        id,
        kind: "deliverable",
        label: trimmed,
        changeType: "baseline",
      });
    }
  }

  // 4. Connect requirements to deliverables (baseline semantic links + explicit change links)
  for (const req of requirements) {
    const rId = reqNodeId(req.id);
    const reqText = `${req.title ?? ""} ${req.description ?? ""}`;
    for (const deliv of deliverables) {
      const trimmed = deliv.trim();
      if (!trimmed) continue;
      if (tokenOverlap(reqText, trimmed) >= 0.35) {
        addEdge(edgeMap, rId, delivNodeId(trimmed), "delivers", true);
      }
    }
  }

  // 5. Process explicit relationships & impacts from ScopeGuard changes
  for (const change of changes) {
    const sourceReqRawId =
      change.baselineRequirementId && nodeMap.has(reqNodeId(change.baselineRequirementId))
        ? change.baselineRequirementId
        : change.changeId;
    const sourceReqId = reqNodeId(sourceReqRawId);

    // Requirement -> Requirement dependencies from relatedRequirements
    for (const relId of change.relatedRequirements) {
      const targetReqId = reqNodeId(relId);
      if (nodeMap.has(targetReqId) && targetReqId !== sourceReqId) {
        // When sourceReq changes, targetReq is a related/dependent requirement
        addEdge(edgeMap, sourceReqId, targetReqId, "depends_on", false);
      }
    }

    // Requirement -> Affected Deliverables
    const touchedDeliverableIds: string[] = [];
    for (const deliv of change.affectedDeliverables) {
      const trimmed = deliv.trim();
      if (!trimmed) continue;
      const dId = delivNodeId(trimmed);
      if (!nodeMap.has(dId)) {
        nodeMap.set(dId, {
          id: dId,
          kind: "deliverable",
          label: trimmed,
          changeType: (change.changeType as ChangeStatusKind) || "modified",
          reviewStatus: change.reviewStatus,
        });
      } else {
        // Escalate deliverable changeType if a non-unchanged change touches it
        const existingDeliv = nodeMap.get(dId)!;
        if (
          change.changeType !== "unchanged" &&
          change.changeType !== "not_mentioned" &&
          existingDeliv.changeType === "baseline"
        ) {
          existingDeliv.changeType = change.changeType as ChangeStatusKind;
          existingDeliv.reviewStatus = change.reviewStatus;
        }
      }
      addEdge(edgeMap, sourceReqId, dId, "delivers", false);
      touchedDeliverableIds.push(dId);
    }

    // Potentially affected project components (from potentialImpacts)
    for (const impact of change.potentialImpacts) {
      const trimmed = impact.trim();
      if (!trimmed) continue;
      const cId = compNodeId(trimmed);
      if (!nodeMap.has(cId)) {
        nodeMap.set(cId, {
          id: cId,
          kind: "component",
          label: trimmed,
          changeType: (change.changeType as ChangeStatusKind) || "modified",
          reviewStatus: change.reviewStatus,
        });
      }
      if (touchedDeliverableIds.length > 0) {
        for (const dId of touchedDeliverableIds) {
          addEdge(edgeMap, dId, cId, "impacts", false);
        }
      } else {
        addEdge(edgeMap, sourceReqId, cId, "impacts", false);
      }
    }
  }

  // 6. Infer requirement-to-requirement dependencies when two requirements share a deliverable
  //    and no explicit dependency already connects them.
  const deliverableToReqs = new Map<string, string[]>();
  for (const edge of edgeMap.values()) {
    if (edge.kind === "delivers") {
      const list = deliverableToReqs.get(edge.target) ?? [];
      list.push(edge.source);
      deliverableToReqs.set(edge.target, list);
    }
  }

  for (const reqIds of deliverableToReqs.values()) {
    if (reqIds.length < 2) continue;
    for (let i = 0; i < reqIds.length - 1; i++) {
      const a = reqIds[i];
      const b = reqIds[i + 1];
      const forwardExists = edgeMap.has(`${a}->${b}:depends_on`);
      const reverseExists = edgeMap.has(`${b}->${a}:depends_on`);
      if (!forwardExists && !reverseExists) {
        addEdge(edgeMap, a, b, "depends_on", true);
      }
    }
  }

  return {
    nodes: Array.from(nodeMap.values()),
    edges: Array.from(edgeMap.values()),
  };
}

/**
 * Traverse downstream (and immediate upstream) relationships from a selected node.
 */
export function getDownstreamImpact(
  graph: DependencyGraphData,
  selectedNodeId: string
): DownstreamImpact {
  const affectedNodeIds = new Set<string>([selectedNodeId]);
  const affectedEdgeIds = new Set<string>();
  const upstreamRequirementIds: string[] = [];
  const dependentRequirementIds: string[] = [];
  const affectedDeliverableIds: string[] = [];
  const affectedComponentIds: string[] = [];

  const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));

  // Find direct upstream requirements that point to selectedNodeId
  for (const edge of graph.edges) {
    if (edge.target === selectedNodeId && edge.kind === "depends_on") {
      const srcNode = nodeById.get(edge.source);
      if (srcNode?.kind === "requirement") {
        upstreamRequirementIds.push(edge.source);
      }
    }
  }

  // BFS downstream along all outgoing edges
  const queue: string[] = [selectedNodeId];
  const visited = new Set<string>([selectedNodeId]);

  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const edge of graph.edges) {
      if (edge.source !== current) continue;
      affectedEdgeIds.add(edge.id);

      if (!visited.has(edge.target)) {
        visited.add(edge.target);
        affectedNodeIds.add(edge.target);
        queue.push(edge.target);

        const targetNode = nodeById.get(edge.target);
        if (targetNode) {
          if (targetNode.kind === "requirement" && edge.target !== selectedNodeId) {
            dependentRequirementIds.push(edge.target);
          } else if (targetNode.kind === "deliverable") {
            affectedDeliverableIds.push(edge.target);
          } else if (targetNode.kind === "component") {
            affectedComponentIds.push(edge.target);
          }
        }
      }
    }
  }

  return {
    selectedNodeId,
    affectedNodeIds,
    affectedEdgeIds,
    upstreamRequirementIds,
    dependentRequirementIds,
    affectedDeliverableIds,
    affectedComponentIds,
  };
}
