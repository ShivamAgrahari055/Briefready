import { describe, it, expect } from "vitest";
import {
  buildDependencyGraph,
  getDownstreamImpact,
} from "@/lib/scopeguard/dependency-graph";

describe("buildDependencyGraph", () => {
  it("connects requirements to related deliverables, dependent requirements, and affected components", () => {
    const graph = buildDependencyGraph({
      requirements: [
        {
          id: "req-1",
          title: "Payment integration",
          description: "Integrate Stripe checkout",
          priority: "High",
        },
        {
          id: "req-2",
          title: "Order confirmation email",
          description: "Send receipt after payment",
          priority: "Medium",
        },
      ],
      deliverables: ["Checkout flow", "Notification service"],
      changes: [
        {
          changeId: "change-1",
          changeType: "modified",
          baselineRequirementId: "req-1",
          newWording: "Support Stripe and Apple Pay checkout",
          explanation: "Adds Apple Pay to payment integration",
          relatedRequirements: ["req-2"],
          affectedDeliverables: ["Checkout flow"],
          potentialImpacts: ["Payment gateway module", "Checkout UI"],
          reviewStatus: "pending",
        },
      ],
    });

    const nodeIds = graph.nodes.map((n) => n.id);
    expect(nodeIds).toContain("req:req-1");
    expect(nodeIds).toContain("req:req-2");
    expect(nodeIds).toContain("deliv:checkout flow");
    expect(nodeIds).toContain("comp:payment gateway module");
    expect(nodeIds).toContain("comp:checkout ui");

    const impact = getDownstreamImpact(graph, "req:req-1");
    expect(impact.dependentRequirementIds).toContain("req:req-2");
    expect(impact.affectedDeliverableIds).toContain("deliv:checkout flow");
    expect(impact.affectedComponentIds).toContain("comp:payment gateway module");
    expect(impact.affectedComponentIds).toContain("comp:checkout ui");
  });

  it("handles added requirements without a baselineRequirementId", () => {
    const graph = buildDependencyGraph({
      requirements: [
        {
          id: "req-1",
          title: "Admin dashboard",
          description: "Manage products",
        },
      ],
      deliverables: ["Admin portal"],
      changes: [
        {
          changeId: "change-2",
          changeType: "added",
          baselineRequirementId: null,
          newWording: "Role-based access control for admins",
          explanation: "New security requirement",
          relatedRequirements: ["req-1"],
          affectedDeliverables: ["Admin portal"],
          potentialImpacts: ["Auth middleware"],
          reviewStatus: "pending",
        },
      ],
    });

    expect(graph.nodes.some((n) => n.id === "req:change-2" && n.changeType === "added")).toBe(
      true
    );

    const impact = getDownstreamImpact(graph, "req:change-2");
    expect(impact.dependentRequirementIds).toContain("req:req-1");
    expect(impact.affectedDeliverableIds).toContain("deliv:admin portal");
    expect(impact.affectedComponentIds).toContain("comp:auth middleware");
  });

  it("identifies upstream dependencies when inspecting a downstream requirement", () => {
    const graph = buildDependencyGraph({
      requirements: [
        { id: "req-1", title: "User authentication" },
        { id: "req-2", title: "User profile page" },
      ],
      deliverables: [],
      changes: [
        {
          changeId: "change-1",
          changeType: "modified",
          baselineRequirementId: "req-1",
          relatedRequirements: ["req-2"],
          affectedDeliverables: [],
          potentialImpacts: ["Session store"],
          reviewStatus: "pending",
        },
      ],
    });

    const impact = getDownstreamImpact(graph, "req:req-2");
    expect(impact.upstreamRequirementIds).toContain("req:req-1");
  });
});
