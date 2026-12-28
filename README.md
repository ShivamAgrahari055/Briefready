# BriefReady & ScopeGuard — Project Clarity and Scope Governance Engine

> Turn vague client requests into clear, evidence-backed project briefs—and protect approved scope from creep across revisions.

BriefReady helps freelancers and small teams move from an ambiguous client message (`"Build a modern e-commerce website… it should be ready quickly"`) to a structured, evidence-verified project brief, and then track scope changes, requirement dependencies, and project assumptions over time through **ScopeGuard**.

**Core Workflow:** Paste a client request → Run AI analysis → Review evidence-backed requirements → Compare **ScopeTwin** scenarios → Export/save brief → Track revisions, dependency blast radius, and assumptions in **ScopeGuard**.

[![Next.js](https://img.shields.io/badge/Next.js-16.5.3-black?style=flat-square&logo=nextdotjs)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19.3.1-61DAFB?style=flat-square&logo=react)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4.3.3-06B6D4?style=flat-square&logo=tailwindcss)](https://tailwindcss.com)
[![Prisma](https://img.shields.io/badge/Prisma-6.0.0-2D3748?style=flat-square&logo=prisma)](https://www.prisma.io)
[![Google Gemini](https://img.shields.io/badge/AI-Gemini-4285F4?style=flat-square&logo=google)](https://ai.google.dev)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Round 3 Improvements Delivered](#round-3-improvements-delivered)
- [Tech Stack](#tech-stack)
- [System Architecture](#system-architecture)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Available Scripts](#available-scripts)
- [Environment Variables](#environment-variables)
- [API Reference](#api-reference)
- [Testing](#testing)
- [Roadmap & Future Development](#roadmap--future-development)
- [License](#license)

---

## Overview

BriefReady + ScopeGuard combines two connected workspaces in one Next.js 16 (App Router) + PostgreSQL application:

1. **BriefReady (`/`) — 5-Stage Client Intake & Brief Builder**
   - Classifies requirements as **Confirmed**, **Unclear**, or **Missing**, with exact substring evidence verified against the original request.
   - Flags vague phrases with suggested clarifications and generates prioritized client questions.
   - Produces **ScopeTwin** (two alternative scope interpretations: Lean MVP vs. Expanded Build) and an editable brief exportable to clipboard or A4 PDF.
   - Automatically persists generated projects and approved baseline versions to PostgreSQL, and allows reopening saved briefs across page refreshes.

2. **ScopeGuard (`/scopeguard`) — Scope Governance, Dependency Graph & Change Monitoring**
   - Compares new or revised client requests against any approved baseline `BriefVersion`.
   - Detects `added`, `removed`, `modified`, `unchanged`, `not_mentioned`, and `unclear` requirements with supporting evidence and confidence scores.
   - Renders an interactive **Requirement Dependency & Impact Graph** mapping requirements, dependent requirements, deliverables, and potentially affected project components.
   - Maintains an **Assumption Register** with full audit history (`AssumptionHistory`) and human-in-the-loop change review (`accepted`, `rejected`, `needs_clarification`).

---

## Features

### BriefReady (`/`)
- **Client-request intake** (`30–12,000` characters) for new or existing projects.
- **Reopen Saved Brief** — reload previously generated briefs from PostgreSQL into the 5-stage workspace.
- **AI-powered analysis** via Google Gemini (`gemini-3.5-flash-lite`) with strict JSON schema + Zod validation.
- **Evidence verification** — re-checks `Confirmed` and `Unclear` evidence quotes as exact substrings of the original request.
- **Vague-phrase detection** and prioritized (`High` / `Medium` / `Low`) client-ready questions.
- **ScopeTwin** — compare two hypothetical scope readings (Lean vs. Expanded) before committing.
- **Editable brief, export & sign-off** — copy to clipboard, download an A4 PDF via `jsPDF`, and share a read-only `/brief/[versionId]` client sign-off link.
- **Resilient AI calls** — exponential-backoff retry wrapper (`withGeminiRetry`) for transient Gemini rate limits and timeouts.

### ScopeGuard (`/scopeguard`)
- **Project & Baseline Management** — create projects via modal, expand approved baselines, preview any version brief (`Eye` button), delete versions (`DELETE /api/projects/[id]/versions/[versionId]`), or delete projects.
- **Version History & Diffing** — inspect all versions, copy shareable `/brief/[versionId]` sign-off links, approve draft baselines, or one-click **Compare Latest vs Previous** with tracked `+ Added` / `- Removed` diffs across requirements, deliverables, and assumptions.
- **Interactive Requirement Dependency & Impact Graph** — 3-column layered graph (**Requirements → Deliverables → Affected Components**) with downstream blast-radius highlighting and an Impact Inspector.
- **Scope Change Detection & Review** — submit a revised client request against a baseline, review categorized change cards (`Accept` / `Reject` / `Needs Clarification`), and generate a new `BriefVersion` from accepted changes.
- **Assumption Register & Audit History** — add, edit, confirm, reject, or supersede assumptions, filter by status, and view field-level `AssumptionHistory` timelines.
- **In-App Navigation** — guarded **Back** and **Forward** screen history navigation.

---

## Round 3 Improvements Delivered

1. **Persistent Brief Storage & Version History**
   - PostgreSQL + Prisma schema (`Project`, `BriefVersion`, `VersionChange`) persists projects and brief versions across refreshes.
   - Users can reopen saved briefs on `/` and browse, preview, or compare versions (including **Latest vs Previous** diffing) in `/scopeguard`.
2. **Requirement Dependency & Impact Graph**
   - Interactive SVG + inspector graph (`src/lib/scopeguard/dependency-graph.ts`, `src/app/scopeguard/components/DependencyGraph.tsx`) connecting requirements, dependent requirements, deliverables, and potentially affected project components.
   - Selecting any requirement highlights its downstream blast radius before accepting scope changes.
3. **Scope Change Detection & Assumption Tracking**
   - Compares revised client requests against approved baselines (`src/lib/scopeguard/gemini.ts`, `src/lib/scopeguard/comparison.ts`), recalculates summary counts deterministically, flags deliverable/scope impacts, and tracks assumptions with full `AssumptionHistory`.

---

## Tech Stack

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| **Framework** | Next.js (App Router + Turbopack) | 16.5.3 | Pages, React Server Components, API routes |
| **UI Library** | React | 19.3.1 | Interactive client workspaces |
| **Language** | TypeScript | 5 | Strict type safety |
| **Styling** | Tailwind CSS | 4.3.3 | Utility & custom CSS variables |
| **Database & ORM** | PostgreSQL + Prisma | 6.0.0 | Persistent projects, versions, changes, assumptions |
| **AI / LLM** | `@google/genai` | 3.12.0 | `gemini-3.5-flash-lite` structured JSON generation |
| **Validation** | Zod | 4.6.7 | Request, response, and AI-output schema validation |
| **Animation** | GSAP | 3.15.1 | Motion design with `prefers-reduced-motion` support |
| **Icons & PDF** | `lucide-react`, `jspdf` | 1.94.0 / 4.2.1 | UI icons and client-side A4 PDF export |
| **Testing** | Vitest, Playwright | 2.1.0 / 1.49.0 | Unit tests and E2E test runner |

---

## System Architecture

```mermaid
flowchart TD
    U((User / Freelancer))

    subgraph Client["Next.js 16 Client"]
        BR["BriefReady (/)<br/>5-Stage Intake & Brief Editor"]
        SG["ScopeGuard (/scopeguard)<br/>Projects · Graph · Change Review · Assumptions"]
    end

    subgraph API["Next.js API Routes"]
        A1["POST /api/analyze<br/>Zod + Evidence Check + ScopeTwin"]
        A2["/api/projects & /versions<br/>Project & Baseline Persistence"]
        A3["/api/projects/[id]/scope/compare<br/>AI Diff + Deterministic Validation"]
        A4["/api/assumptions & /scope/changes<br/>Human Decisions & Audit History"]
    end

    subgraph Data["External Services"]
        GEM["Google Gemini<br/>gemini-3.5-flash-lite"]
        DB[("PostgreSQL<br/>via Prisma")]
    end

    U --> BR
    U --> SG
    BR --> A1
    BR --> A2
    SG --> A2
    SG --> A3
    SG --> A4
    A1 --> GEM
    A3 --> GEM
    A2 --> DB
    A3 --> DB
    A4 --> DB
```

---

## Project Structure

```text
BriefReady/
├── prisma/
│   ├── schema.prisma                   # PostgreSQL models (Project, BriefVersion, ScopeChangeAnalysis, ScopeChange, Assumption, AssumptionHistory, ChangeDecision, VersionChange)
│   └── migrations/                     # Prisma migration history
├── src/
│   ├── app/
│   │   ├── page.tsx                    # BriefReady 5-stage intake, analysis, ScopeTwin, brief editor & PDF export
│   │   ├── layout.tsx                  # Root layout & fonts
│   │   ├── globals.css                 # Core BriefReady design system
│   │   ├── scopeguard/
│   │   │   ├── page.tsx                # ScopeGuard workspace (projects, graph, comparison, review, versions, assumptions)
│   │   │   └── components/             # BaselineSelector, DependencyGraph, RequestInput, ChangeSummary, ChangeReviewPanel, ChangeCard, ImpactPanel, AssumptionRegister, VersionHistory
│   │   └── api/
│   │       ├── analyze/route.ts        # POST /api/analyze
│   │       ├── projects/               # Project, version, assumption & scope compare endpoints
│   │       ├── scope/                  # Analysis & change review endpoints
│   │       └── assumptions/            # Assumption update & history endpoints
│   └── lib/
│       ├── db.ts                       # Prisma client singleton
│       ├── utils.ts                    # Shared utilities
│       └── scopeguard/
│           ├── db.ts                   # Database query & transaction helpers
│           ├── gemini.ts               # ScopeGuard Gemini comparison engine
│           ├── comparison.ts           # Deterministic matching & summary recalculation
│           ├── dependency-graph.ts     # Graph builder & BFS downstream impact traversal
│           ├── validation.ts           # Zod schemas & API response helpers
│           └── *.test.ts               # Vitest unit test suites (50 tests)
├── package.json
├── next.config.ts
├── vitest.config.ts
└── README.md
```

---

## Getting Started

### Prerequisites
- **Node.js** 20 or later
- **PostgreSQL** database (local or hosted, e.g. Neon / Supabase / Railway)
- A **Google Gemini API key** from [Google AI Studio](https://aistudio.google.com/app/apikey)

### Installation

```bash
git clone https://github.com/ShivamAgrahari055/Briefready.git
cd Briefready
npm install
```

### Environment Setup

Create a `.env.local` file in the project root:

```env
GEMINI_API_KEY=your_google_gemini_api_key_here
DATABASE_URL=postgresql://USER:PASSWORD@HOST:5432/DATABASE?schema=public
```

> `.env.local` is gitignored and must not be committed. For production (e.g. Vercel), configure both `GEMINI_API_KEY` and `DATABASE_URL` in your hosting environment variables.

### Database Setup

```bash
npx prisma generate
npx prisma db push
```

### Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) for BriefReady, and [http://localhost:3000/scopeguard](http://localhost:3000/scopeguard) for ScopeGuard.

---

## Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start Next.js development server |
| `npm run build` | Build production bundle |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm test` | Run Vitest unit tests (`vitest run`) |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run e2e` | Run Playwright end-to-end tests |
| `npm run db:generate` | Generate Prisma client |
| `npm run db:push` | Push Prisma schema to PostgreSQL |
| `npm run db:migrate` | Run Prisma dev migrations |
| `npm run db:studio` | Open Prisma Studio |

---

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `GEMINI_API_KEY` | Yes | Google Gemini API key used by `/api/analyze` and `/api/projects/[id]/scope/compare` |
| `DATABASE_URL` | Yes | PostgreSQL connection string used by Prisma |

---

## API Reference

- `POST /api/analyze` — Analyze raw client request (`30–12,000` chars) and return structured requirements, vague phrases, questions, ScopeTwin scenarios, and draft brief.
- `GET / POST /api/projects` — List projects or create a new project.
- `GET / DELETE /api/projects/[id]` — Fetch full project (versions, analyses, assumptions) or delete project.
- `GET / POST /api/brief/[versionId]` — Fetch a shareable read-only brief version and record client sign-off.
- `GET / POST /api/projects/[id]/versions` & `DELETE /api/projects/[id]/versions/[versionId]` — List, create, or delete a `BriefVersion`.
- `POST /api/projects/[id]/versions/[versionId]/approve` — Approve a `BriefVersion` as a baseline.
- `POST /api/projects/[id]/scope/compare` — Compare a new client request against an approved baseline version.
- `GET /api/projects/[id]/scope/analyses` & `GET /api/scope/analyses/[analysisId]` — Retrieve scope change analyses.
- `PATCH /api/scope/changes/[changeId]` — Record human review decision (`accepted`, `rejected`, `needs_clarification`).
- `GET / POST /api/projects/[id]/assumptions` — List or create project assumptions.
- `PATCH /api/assumptions/[id]` & `GET /api/assumptions/[id]/history` — Update assumption and retrieve audit history.

---

## Testing

Unit tests (**52/52 passing** across 5 suites) cover Zod validation, deterministic scope comparison & summary recalculation, assumption audit history, Gemini retry logic, and requirement dependency & downstream impact graph traversal:

```bash
npm test
```

Test suites in `src/lib/scopeguard/`:
- `dependency-graph.test.ts` (3 tests)
- `comparison.test.ts` (18 tests)
- `validation.test.ts` (20 tests)
- `assumption-history.test.ts` (9 tests)
- `gemini-retry.test.ts` (2 tests)

Playwright E2E smoke tests are configured in `playwright.config.ts` and `e2e/smoke.spec.ts` (`npm run e2e`; run `npx playwright install` first if Chromium is not yet installed).

---

## Roadmap & Future Development

- **Authentication & Multi-User Workspaces**: User accounts, team roles, and shared project permissions.
- **Background AI Job Queue**: Persistent queue workers for long-running or batch scope analyses.
- **PM & Chat Integrations**: Sync approved deliverables and change requests with Linear, Jira, Notion, and Slack.

---

## License

This project is licensed under the [MIT License](LICENSE).
