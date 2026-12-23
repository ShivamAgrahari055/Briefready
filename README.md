# BriefReady — Project Clarity Engine

> Turn vague client requests into clear, agreed project briefs before you build.

BriefReady helps freelancers and studios move from an ambiguous client message ("Build a modern e-commerce website… it should be ready quickly") to a structured, evidence-based project brief — complete with confirmed/unclear/missing requirements, vague-phrase detection, client-ready questions, and two alternative scope interpretations (ScopeTwin) you can review with the client.

Paste a client request → run AI analysis → review and approve requirements → compare ScopeTwin scenarios → export a shareable PDF brief.

[![Next.js](https://img.shields.io/badge/Next.js-16.5.3-black?style=flat-square&logo=nextdotjs)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19.3.1-61DAFB?style=flat-square&logo=react)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript)](https://www.typescriptlang.org)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-4.3.3-06B6D4?style=flat-square&logo=tailwindcss)](https://tailwindcss.com)
[![Google Gemini](https://img.shields.io/badge/AI-Gemini-4285F4?style=flat-square&logo=google)](https://ai.google.dev)
[![GSAP](https://img.shields.io/badge/Animation-GSAP-88CE02?style=flat-square&logo=greensock)](https://gsap.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [System Architecture](#system-architecture)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [How to Use](#how-to-use)
- [Available Scripts](#available-scripts)
- [Environment Variables](#environment-variables)
- [Deployment](#deployment)
- [Browser Support & Accessibility](#browser-support--accessibility)
- [Contributing](#contributing)
- [License](#license)
- [Acknowledgments](#acknowledgments)

---

## Overview

BriefReady is a client-intake and scope-clarification tool built with Next.js 16 (App Router). Instead of guessing what a client means, it runs their raw request through a structured AI analysis pipeline and surfaces:

1. **Requirements** classified as *Confirmed*, *Unclear*, or *Missing* — each backed by evidence quoted from the original request.
2. **Vague-phrase detection** with suggested clarifications (e.g., "quickly" → target date or milestone plan).
3. **Prioritized client questions** a freelancer can send directly to the client.
4. **ScopeTwin** — two genuine alternative interpretations of the same request (Lean MVP vs. Expanded Build) with included/excluded scope, dependencies, assumptions, and open decisions.
5. **An editable project brief** you can copy to clipboard or download as a PDF.

All AI output is validated with Zod and evidence is re-checked against the original request before it reaches the UI, so nothing is presented as client-approved fact.

---

## Features

- **Client-request intake** — paste a project request (30–12,000 characters) with optional project and client names.
- **AI-powered analysis** via Google Gemini (`gemini-3.5-flash-lite`) with structured JSON output.
- **Requirement triage** — Confirmed / Unclear / Missing status with evidence quotes and priority levels.
- **Vague-phrase detection** — flags subjective or incomplete wording with suggested clarifications.
- **Client-ready questions** — prioritized (High / Medium / Low) questions to resolve before kickoff.
- **ScopeTwin scenario lab** — two hypothetical scope interpretations (Lean vs. Expanded) you can toggle and compare.
- **Editable project brief** — project summary, deliverables, out-of-scope, open decisions, and assumptions.
- **Export** — copy brief to clipboard or download a formatted PDF brief (jsPDF).
- **5-stage workflow UI** — Intake → Analysis → ScopeTwin → Questions → Brief.
- **GSAP motion design** with `prefers-reduced-motion` support.
- **Responsive design** — works on desktop and mobile.

---

## Tech Stack

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| **Framework** | [Next.js](https://nextjs.org) | 16.5.3 | App Router, React Server Components, API routes, Turbopack |
| **UI Library** | [React](https://react.dev) | 19.3.1 | Component framework |
| **Language** | [TypeScript](https://www.typescriptlang.org) | 5 | Type safety |
| **Styling** | [Tailwind CSS](https://tailwindcss.com) | 4.3.3 | Utility-first CSS (`@tailwindcss/turbopack`) |
| **AI / LLM** | [Google GenAI](https://ai.google.dev) (`@google/genai`) | 3.12.0 | `gemini-3.5-flash-lite` structured generation |
| **Schema Validation** | [Zod](https://zod.dev) | 4.6.7 | Request/response validation |
| **Animation** | [GSAP](https://gsap.com) | 3.15.1 | Stage transitions, floating elements, pointer parallax |
| **Icons** | [lucide-react](https://lucide.dev) | 1.94.0 | UI icons |
| **PDF Export** | [jsPDF](https://github.com/MrRio/jsPDF) | 4.2.1 | Client-side PDF brief generation |
| **Fonts** | Geist, Archivo, DM Sans | — | Typography |
| **Deployment** | [Vercel](https://vercel.com) | — | Hosting & CI/CD |

---

## System Architecture

The diagram below shows the data flow from the user through the Next.js frontend, the server-side API route, and the Google Gemini analysis engine, then back into the BriefReady workspace stages.

```mermaid
flowchart TD
    %% Node style classes
    classDef user fill:#fff7ed,stroke:#2b1014,stroke-width:2px,color:#2b1014
    classDef client fill:#f5f3f3,stroke:#2b1014,stroke-width:2px,color:#2b1014
    classDef server fill:#e5efec,stroke:#23945c,stroke-width:2px,color:#2b1014
    classDef ai fill:#ffe0dd,stroke:#d75b55,stroke-width:2px,color:#2b1014

    %% External actor
    U((User / Freelancer)):::user

    %% Client side
    subgraph Client [BriefReady Client — Next.js 16 · App Router]
        direction TB
        A[Intake Workspace<br/>Paste client request]:::client
        B[Scope Review<br/>Confirmed · Unclear · Missing]:::client
        C[Project Brief Editor<br/>Deliverables · Scope · Questions]:::client
        D[Export<br/>PDF · Clipboard Copy]:::client
        A --> B
        B --> C
        C --> D
    end

    %% Server side
    subgraph Server [API Route — POST /api/analyze]
        direction TB
        E[Zod Validation<br/>30–12,000 chars]:::server
        F[Analysis Orchestration<br/>Evidence check · ScopeTwin cleanup]:::server
        E --> F
    end

    %% AI side
    subgraph AI [AI Engine — Google Gemini]
        direction TB
        G[System Prompt<br/>Senior business analyst persona]:::ai
        H[gemini-3.5-flash-lite<br/>JSON structured output]:::ai
        G --> H
    end

    %% Data flow
    U -->|1. Paste request<br/>(min 30 chars)| A
    A -->|2. POST JSON body| E
    E -->|3. Structured prompt| G
    G -->|4. generateContent| H
    H -->|5. Validated JSON analysis| F
    F -->|6. 200 OK {analysis}| A
    A -->|7. Render stages 01–05| B
    B -->|8. Approve & edit| C
    C -->|9. Export brief| D
```

### How the analysis pipeline works

1. **Intake** — The frontend validates the request length (30–12,000 chars) and POSTs it to `/api/analyze`.
2. **Validation** — The API route validates the body with Zod and checks that `GEMINI_API_KEY` is present.
3. **Generation** — Google GenAI calls `gemini-3.5-flash-lite` with a detailed system prompt and a strict JSON response schema.
4. **Orchestration** — The server parses and validates the JSON with Zod, ensures exactly two ScopeTwin scenarios exist, re-verifies requirement evidence against the original client request, and deduplicates/cleans scope categories.
5. **Delivery** — The validated `{ analysis }` object is returned to the frontend, which renders it across the 5 workspace stages.

---

## Project Structure

```
briefready/
├── next.config.ts              # Next.js config (Turbopack + Tailwind CSS rules)
├── tsconfig.json               # TypeScript config with path alias @/* → ./src/*
├── package.json                # Scripts and dependencies
├── eslint.config.mjs           # ESLint config (Next.js core-web-vitals + typescript)
├── globals1.css                # Legacy/global stylesheet
├── src/
│   ├── app/
│   │   ├── layout.tsx          # Root layout, metadata, Geist fonts
│   │   ├── page.tsx            # Main client page — full BriefReady workspace (5 stages)
│   │   ├── globals.css         # Custom BriefReady design system (Tailwind + CSS vars)
│   │   ├── favicon.ico
│   │   └── api/
│   │       └── analyze/
│   │           └── route.ts    # POST /api/analyze — Gemini orchestration + Zod validation
│   ├── componemts/             # Component directories (brief, dashboard, ui)
│   ├── lib/
│   │   ├── utils.ts
│   │   └── validations/        # Validation helpers
│   └── types/                  # TypeScript type definitions
├── public/                     # Static assets (SVG icons)
├── .env.local                  # Local environment variables (gitignored)
├── .gitignore                  # Git ignore rules
├── page1.tsx … page4.tsx       # Legacy/experimental pages (gitignored)
├── route1.ts                   # Legacy API route (gitignored)
└── README.md
```

> Note: `src/componemts` is spelled with a transposition in the codebase (`componemts` instead of `components`). It is retained as-is to match the existing project.

---

## Getting Started

### Prerequisites

- **Node.js** 20 or later
- **npm** (or yarn / pnpm / bun)
- A **Google Gemini API key** — obtain one from [Google AI Studio](https://aistudio.google.com/app/apikey)

### Installation

```bash
# Clone the repository
git clone https://github.com/ShivamAgrahari055/Briefready.git
cd Briefready

# Install dependencies
npm install
```

### Environment setup

Create a `.env.local` file in the project root:

```env
GEMINI_API_KEY=your_google_gemini_api_key_here
```

> `.env.local` is gitignored and must not be committed. On Vercel, add `GEMINI_API_KEY` in Project Settings → Environment Variables.

### Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. The page auto-updates as you edit files.

### Production build & start

```bash
npm run build
npm run start
```

### Lint

```bash
npm run lint
```

---

## How to Use

BriefReady follows a 5-stage clarity workflow:

### Stage 01 — Intake
Enter the project name (optional), client name (optional), and paste the client's complete project request into the textarea (minimum 30 characters).

### Stage 02 — Analyze
Click **Analyze request**. BriefReady sends the request to Google Gemini and returns:
- A project summary
- Requirements tagged **Confirmed**, **Unclear**, or **Missing** with evidence quotes
- Detected vague phrases with suggested clarifications
- Prioritized questions to ask the client

### Stage 03 — ScopeTwin
Review two alternative interpretations of the same request (**Scenario A** — Lean MVP, **Scenario B** — Expanded Build). Toggle between them to compare included/excluded scope, dependencies, assumptions, and scope impact. These are hypothetical until the client signs off.

### Stage 04 — Questions
Review the prioritized client-ready questions. Use them to resolve open decisions before work begins.

### Stage 05 — Brief
Edit the draft project brief (objective, deliverables, out-of-scope, open decisions, assumptions). Then either:
- **Copy brief** to clipboard, or
- **Download PDF** — generates a formatted A4 project brief PDF via jsPDF.

---

## Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start the Next.js development server with Turbopack |
| `npm run build` | Build the application for production |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint |

---

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `GEMINI_API_KEY` | Yes | Google Gemini API key used by `/api/analyze` |

Set it locally in `.env.local`, and on your deployment platform (e.g., Vercel environment variables) for production.

---

## Deployment

The easiest way to deploy BriefReady is on [Vercel](https://vercel.com):

1. Push the repository to GitHub.
2. Import the project in [Vercel](https://vercel.com/new).
3. Add the `GEMINI_API_KEY` environment variable.
4. Deploy.

See the [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

---

## Browser Support & Accessibility

- Modern evergreen browsers (Chrome, Edge, Firefox, Safari).
- Responsive layout for desktop and mobile.
- `prefers-reduced-motion` is respected — GSAP animations are disabled when the user has requested reduced motion.
- Keyboard-navigable stage buttons and form controls with `aria-label` attributes.

---

## Contributing

Contributions are welcome! Please:

1. Fork the repository.
2. Create a feature branch (`git checkout -b feature/your-feature`).
3. Commit your changes (`git commit -m "feat: add your feature"`).
4. Push to the branch (`git push origin feature/your-feature`).
5. Open a Pull Request.

Please run `npm run lint` before submitting, and keep TypeScript strict mode clean.

---

## License

This project is licensed under the [MIT License](LICENSE).

---

## Acknowledgments

- [Next.js](https://nextjs.org) — React framework
- [Google Gemini](https://ai.google.dev) — generative AI model
- [Tailwind CSS](https://tailwindcss.com) — styling
- [GSAP](https://gsap.com) — animation
- [Zod](https://zod.dev) — schema validation
- [jsPDF](https://github.com/MrRio/jsPDF) — PDF generation
- [lucide-react](https://lucide.dev) — icons
- [Vercel](https://vercel.com) — deployment platform