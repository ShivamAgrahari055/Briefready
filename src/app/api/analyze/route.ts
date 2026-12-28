
import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import { withGeminiRetry } from "@/lib/scopeguard/gemini-retry";

const AnalysisSchema = z.object({
  projectSummary: z.string(),
  requirements: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      description: z.string(),
      status: z.enum(["Confirmed", "Unclear", "Missing"]),
      evidence: z.string(),
      reason: z.string(),
      priority: z.enum(["High", "Medium", "Low"]),
    })
  ),
  vaguePhrases: z.array(
    z.object({
      phrase: z.string(),
      whyItIsVague: z.string(),
      clarification: z.string(),
    })
  ),
  questions: z.array(
    z.object({
      id: z.string(),
      question: z.string(),
      reason: z.string(),
      priority: z.enum(["High", "Medium", "Low"]),
    })
  ),
  scenarios: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      interpretation: z.string(),
      includedFeatures: z.array(z.string()),
      excludedFeatures: z.array(z.string()),
      dependencies: z.array(z.string()),
      scopeImpact: z.string(),
      assumptions: z.array(z.string()),
      openDecisions: z.array(z.string()),
    })
  ),
  brief: z.object({
    objective: z.string(),
    deliverables: z.array(z.string()),
    outOfScope: z.array(z.string()),
    openDecisions: z.array(z.string()),
    assumptions: z.array(z.string()),
  }),
});

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    projectSummary: { type: Type.STRING },
    requirements: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          status: {
            type: Type.STRING,
            enum: ["Confirmed", "Unclear", "Missing"],
          },
          evidence: { type: Type.STRING },
          reason: { type: Type.STRING },
          priority: {
            type: Type.STRING,
            enum: ["High", "Medium", "Low"],
          },
        },
        required: [
          "id", "title", "description", "status",
          "evidence", "reason", "priority",
        ],
      },
    },
    vaguePhrases: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          phrase: { type: Type.STRING },
          whyItIsVague: { type: Type.STRING },
          clarification: { type: Type.STRING },
        },
        required: ["phrase", "whyItIsVague", "clarification"],
      },
    },
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          question: { type: Type.STRING },
          reason: { type: Type.STRING },
          priority: {
            type: Type.STRING,
            enum: ["High", "Medium", "Low"],
          },
        },
        required: ["id", "question", "reason", "priority"],
      },
    },
    scenarios: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          name: { type: Type.STRING },
          interpretation: { type: Type.STRING },
          includedFeatures: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          excludedFeatures: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          dependencies: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          scopeImpact: { type: Type.STRING },
          assumptions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          openDecisions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          "id", "name", "interpretation", "includedFeatures",
          "excludedFeatures", "dependencies", "scopeImpact",
          "assumptions", "openDecisions",
        ],
      },
    },
    brief: {
      type: Type.OBJECT,
      properties: {
        objective: { type: Type.STRING },
        deliverables: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        outOfScope: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        openDecisions: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        assumptions: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: [
        "objective", "deliverables", "outOfScope",
        "openDecisions", "assumptions",
      ],
    },
  },
  required: [
    "projectSummary", "requirements", "vaguePhrases",
    "questions", "scenarios", "brief",
  ],
};

// Normalize text to detect duplicate entries.
function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function uniqueItems(items: string[]): string[] {
  const seen = new Set<string>();

  return items.filter((item) => {
    const key = normalizeText(item);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Detect client inputs and prerequisites. These are dependencies,
// not features excluded from the proposed product scope.
function isDependency(value: string): boolean {
  const text = value.toLowerCase();

  const patterns = [
    /\b(client|customer|vendor)\s+(will\s+)?(provide|supply|deliver|share)\b/,
    /\b(provided|supplied|available)\s+(by|from)\s+(the\s+)?client\b/,
    /\b(credentials|api keys|access tokens|login details)\b/,
    /\b(hosting access|domain access|server access|platform access)\b/,
    /\b(payment provider account|merchant account)\b/,
    /\b(product data|product catalogue data|product images|product content)\b/,
    /\b(brand assets|brand guidelines|logos|design assets)\b/,
    /\b(hosting provider|external service|third.party service)\b/,
    /\b(client|customer|vendor)\s+(will\s+)?(provide|provides|supply|supplies|deliver|delivers|share|shares)\b/i,
    /\b(client|customer|vendor)\s+(must|needs to)\s+(provide|supply|share)\b/i,
  ];

  return patterns.some((pattern) => pattern.test(text));
}

// Convert a statement into a question without changing its meaning.
function toClientQuestion(value: string): string {
  const clean = value.trim().replace(/[.!?]+$/, "");

  if (/^(which|what|who|when|where|should|would|does|is|are|can)\b/i.test(clean)) {
    return `${clean}?`;
  }

  if (/^(the client|client)\s+(will|should|must|can)\s+/i.test(clean)) {
    return `Can the client confirm whether ${clean.replace(/^(the client|client)\s+(will|should|must|can)\s+/i, "")}?`;
  }

  return `Can the client confirm: ${clean}?`;
}

// Clean category boundaries while preserving the model's original content.
// Ambiguous entries are kept for human review rather than silently discarded.
function validateScopeTwin(analysis: z.infer<typeof AnalysisSchema>) {
  for (const scenario of analysis.scenarios) {
    const dependencies = [...scenario.dependencies];
    const openDecisions = [...scenario.openDecisions];
    const excludedFeatures: string[] = [];

    for (const item of scenario.excludedFeatures) {
      if (isDependency(item)) {
        dependencies.push(item);
      } else {
        excludedFeatures.push(item);
      }
    }

    scenario.includedFeatures = uniqueItems(scenario.includedFeatures);
    scenario.excludedFeatures = uniqueItems(excludedFeatures);
    scenario.dependencies = uniqueItems(dependencies);
    scenario.assumptions = uniqueItems(scenario.assumptions);
    scenario.openDecisions = uniqueItems(openDecisions.map(toClientQuestion));

    // Remove exact duplicates and obvious included/excluded contradictions.
    scenario.excludedFeatures = scenario.excludedFeatures.filter((excluded) => {
      const excludedText = normalizeText(excluded);
      return !scenario.includedFeatures.some((included) => {
        const includedText = normalizeText(included);
        return includedText === excludedText;
      });
    });
  }

  analysis.brief.deliverables = uniqueItems(analysis.brief.deliverables);
  analysis.brief.outOfScope = uniqueItems(analysis.brief.outOfScope);
  analysis.brief.openDecisions = uniqueItems(analysis.brief.openDecisions);
  analysis.brief.assumptions = uniqueItems(analysis.brief.assumptions);

  // Bring scenario-specific decisions into the overall brief.
  analysis.brief.openDecisions = uniqueItems([
    ...analysis.brief.openDecisions,
    ...analysis.scenarios.flatMap((scenario) => scenario.openDecisions),
  ]);

  return analysis;
}

export async function POST(request: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return Response.json(
        { error: "GEMINI_API_KEY is missing from .env.local." },
        { status: 500 }
      );
    }

    const body: unknown = await request.json();

    const parsedBody = z
      .object({
        request: z.string().trim().min(30).max(12000),
      })
      .safeParse(body);

    if (!parsedBody.success) {
      return Response.json(
        {
          error:
            "Please provide a project request between 30 and 12,000 characters.",
        },
        { status: 400 }
      );
    }

    const clientRequest = parsedBody.data.request;
    const ai = new GoogleGenAI({ apiKey });

    const result = await withGeminiRetry(() =>
      ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: `
You are BriefReady, a senior business analyst and software
requirements engineer.

Your task is to transform the client's raw project request into
a structured, evidence-based project analysis.

IMPORTANT REQUIREMENT RULES:

1. Confirmed: explicitly requested by the client.
2. Unclear: mentioned but vague, subjective, or incomplete.
3. Missing: important information not supplied by the client.
4. Never invent client facts, requirements, budgets, deadlines,
   technical decisions, or approvals.
5. For Confirmed and Unclear requirements, evidence must be an
   exact quote copied from the original request.
6. For Missing requirements, evidence must be an empty string.
7. Give each requirement a unique ID.
8. Prioritize requirements based on project importance and risk.
9. Identify actual vague phrases from the request.
10. Generate practical questions that a freelancer can send
    directly to the client.
11. Keep facts, assumptions and suggestions clearly separated.

SCOPETWIN: CRITICAL INSTRUCTIONS

Generate exactly TWO genuinely different interpretations
of the same client request.

Scenario A:
- Name it "Lean MVP" or another suitable lean alternative.
- Represent the smallest practical interpretation that could
  satisfy the explicitly stated core objective.
- Prefer standard components, simpler workflows and limited
  customization where reasonable.
- Identify what is included and what is deliberately excluded.
- Explain the trade-off: reduced complexity, cost or delivery effort.

Scenario B:
- Name it "Expanded Build" or another suitable expanded alternative.
- Represent a more comprehensive or customized interpretation
  that could also satisfy the client's objective.
- Include plausible advanced features only when they are relevant
  to the type of project.
- Identify the additional work, dependencies and decisions.
- Explain the trade-off: greater flexibility or capability,
  but potentially greater cost, complexity or delivery time.

SCENARIO DIFFERENTIATION:

// 12. Scenario A and B must NOT be copies of each other.
// 13. Their includedFeatures lists must describe meaningfully
//     different levels or interpretations of scope.
// 14. Their excludedFeatures lists must state what is outside
//     each particular scenario. Do not simply repeat included items.
// 15. Their dependencies must identify resources, integrations,
//     approvals or information needed to deliver that scenario.
// 16. Their scopeImpact must explain the practical consequences
//     of choosing that scenario.
// 17. Their assumptions must be labelled as assumptions, not facts.
// 18. Do not invent specific prices, delivery dates or budgets.
// 19. Do not present either scenario as client-approved.
// 20. If the request is simple, keep both alternatives appropriately
//     simple. Do not add irrelevant enterprise features just to
//     make Scenario B look bigger.
// 21. Open decisions should identify unresolved choices that affect
//     the scope, cost, implementation or acceptance of the project.
// 22. Do not place the same generic list of decisions into both
//     scenarios. Make the decisions relevant to each interpretation.

SCENARIO DIFFERENTIATION:

Generate exactly TWO distinct hypothetical interpretations
of the client's project request.

SCENARIO A — LEAN MVP:
Propose the smallest practical implementation that satisfies
the client's core objective.

SCENARIO B — EXPANDED BUILD:
Propose a more customized or comprehensive implementation
that is relevant to the same project objective.

Both scenarios must be realistic and grounded in the request.

STRICT SEPARATION OF SCENARIO CATEGORIES:

CATEGORY 1: includedFeatures

This contains only features or work packages that the proposed
scenario will actually deliver.

Examples:
- Standard product catalogue
- Single payment gateway integration
- Basic admin dashboard

CATEGORY 2: excludedFeatures

This contains only actual product features or development
work that will NOT be delivered in this scenario.

Examples:
- Native mobile application
- Multi-vendor marketplace
- Advanced analytics dashboard
- Multilingual storefront

Never put client responsibilities, credentials, hosting access,
product data, assets, approvals or unanswered questions here.

If no meaningful feature exclusions exist, return [].

CATEGORY 3: dependencies

This contains resources, information, services or access needed
to deliver the proposed scenario.

Examples:
- Client supplies product descriptions and images.
- Payment provider account and API credentials are available.
- Hosting and domain access are provided.
- Brand logo and visual assets are supplied.

Dependencies are NOT excluded features.

CATEGORY 4: openDecisions

This contains unresolved choices that require a client answer.

Every item must be written as a genuine question. The scenario
JSON must include an openDecisions array, even when it is empty.

Examples:
- Which payment provider should be integrated?
- Should customers be able to create accounts?
- Is a standard storefront theme acceptable?
- Which hosting provider should be used?

Do not copy dependency statements into this category.

CATEGORY 5: assumptions

This contains temporary planning assumptions that have not
been confirmed by the client.

Examples:
- The first release is intended for a single vendor.
- Product information will be available before implementation.

Do not present assumptions as confirmed facts.

CATEGORY 6: scopeImpact

Explain the consequences of choosing this scenario, including
development complexity, customization, flexibility, effort
and likely relative cost.

Do not invent numerical prices or delivery dates.

FINAL VALIDATION BEFORE RETURNING JSON:

For each scenario:

1. Review every excludedFeatures item.
2. If it describes something the client must provide,
   move it to dependencies.
3. If it describes a choice the client must make,
   rewrite it as a question in openDecisions.
4. If it describes an unconfirmed planning belief,
   move it to assumptions.
5. Keep only actual omitted product features in excludedFeatures.
6. Remove duplicate items across all five categories.
7. Make openDecisions genuinely different from dependencies.
8. Do not copy the same generic list into Scenario A and B.
9. If a category has no valid items, return an empty array.
10. Never invent client approvals, resources or requirements.

The categories must have distinct meanings. Do not fill an array
just to make the response look complete.


BRIEF RULES:

25. The objective should summarize the client's actual goal.
26. Deliverables should contain supported project outputs.
27. Out-of-scope items should identify work not included or
    not established by the request.
28. Open decisions should capture unresolved matters requiring
    client confirmation.
29. Keep assumptions separate from confirmed requirements.

OUTPUT QUALITY:

- Be specific, concise and useful to a freelancer.
- Avoid generic filler such as "ensure quality" or
  "provide a good user experience".
- Use the client's actual project context throughout.
- Do not treat hypothetical ScopeTwin features as confirmed.
- Exactly two scenarios are required.

CLIENT REQUEST:
${clientRequest}
`,
      config: {
        responseMimeType: "application/json",
        responseSchema,
        temperature: 0.3,
      },
    })
    );

    const rawText = result.text;

    if (!rawText) {
      return Response.json(
        { error: "Gemini returned an empty response." },
        { status: 502 }
      );
    }

    const analysis = AnalysisSchema.parse(JSON.parse(rawText));

    // Ensure ScopeTwin always contains exactly two alternatives.
    if (analysis.scenarios.length !== 2) {
      return Response.json(
        {
          error:
            "The analysis did not produce exactly two ScopeTwin scenarios. Please try again.",
        },
        { status: 502 }
      );
    }

    validateScopeTwin(analysis);

    // Verify evidence against the original client request.
    for (const item of analysis.requirements) {
      if (item.status === "Missing") {
        item.evidence = "";
        continue;
      }

      if (
        !item.evidence ||
        !clientRequest.includes(item.evidence)
      ) {
        item.status = "Unclear";
        item.evidence = "";
        item.reason =
          "Evidence could not be verified as an exact client quote. Human review required.";
      }
    }

    return Response.json({ analysis });
  } catch (error) {
    console.error("BriefReady Gemini error:", error);

    return Response.json(
      { error: "Analysis failed. Check the Next.js terminal for details." },
      { status: 500 }
    );
  }
}
