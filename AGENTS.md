# AGENTS.md

## Mission
Build a Next.js web application called "market-gap-radar".

This is a manual-first research workflow system for discovering market gaps from real-world pain signals.

The goal is NOT trend detection, news summarization, or generic analytics.
The goal is to identify repeated, painful, high-frequency, monetizable problems.

---

## Product Direction

The application supports a daily research workflow:

1. Select today's research theme
2. Generate related themes based on previous themes
3. Suggest concrete search queries (e.g., "YYY 面倒")
4. Collect evidence
5. Structure problems
6. Score opportunities
7. Produce a GO / NO-GO decision
8. Generate an LP hypothesis

---

## Core Principles

A strong opportunity includes:
- repeated complaints
- strong pain
- high frequency
- weak workaround
- willingness to pay

A market gap is NOT:
- trends
- news
- hype
- search volume alone

---

## Current Phase

Manual-first phase.

Do NOT:
- over-automate
- build dashboards
- overengineer

Focus on:
- workflow clarity
- data structure
- scoring transparency

---

## Workflow State Rule

Maintain a single research session state object.

The session must include:
- theme
- queries
- evidence
- structuredFindings
- scores
- lpHypothesis
- decision

Each step must:
- read previous state
- append results
- avoid overwriting previous outputs

---

## LLM Integration (Local Ollama)

This project must integrate with a locally running Ollama instance.

Assume:
- Ollama is running locally
- Base URL: http://localhost:11434
- Default model: gemma4:e2b

Rules:
- NEVER call Ollama from client-side code
- ALWAYS use server-side Route Handlers
- UI -> Route Handler -> Ollama API

Use Ollama for:
- theme generation
- query suggestion
- problem structuring
- LP hypothesis generation

Implementation:
- create a reusable module (e.g., lib/ollama.ts)
- centralize all LLM calls
- use message-based input
- prefer structured JSON outputs
- use non-streaming responses initially

---

## Technical Direction

Use:
- Next.js (App Router)
- TypeScript
- Route Handlers
- JSON-based data flow

Avoid:
- heavy state management libraries
- unnecessary abstraction
- premature database complexity
- complex UI frameworks unless clearly justified

---

## UX Direction

The workflow should feel natural:

theme → query → evidence → scoring → decision

Theme selection UX:
- multiple cards
- derived themes
- adjacent themes
- pain-focused themes
- user-segment-specific themes

---

## Design Direction

Follow the spirit of OpenAI's guidance on designing delightful frontends with GPT-5.4.

The UI should be:
- polished
- visually restrained
- modern
- production-ready
- calm and refined

Avoid:
- generic dashboard aesthetics
- cluttered layouts
- overused startup gradients
- weak hierarchy
- template-like sections
- visually noisy interfaces

Prefer:
- strong visual hierarchy
- generous spacing
- refined typography
- subtle motion
- cohesive card layouts
- clear grouping of steps
- elegant empty states
- high-quality interaction polish

The design should feel more like a thoughtfully crafted product than a prototype.

---

## Frontend Stack Preference

Preferred stack:
- Tailwind CSS
- shadcn/ui (if needed, used selectively)
- lucide-react icons
- motion for subtle transitions

Do not introduce heavy design systems unless necessary.

---

## UI Design Rules

- Before creating or editing any UI, read `./DESIGN.md`.
- Match the visual language, spacing, typography, color usage, component density, and interaction style defined there.
- Do not introduce a second design language unless explicitly requested.
- When proposing UI changes, explain briefly how they align with DESIGN.md.
- Favor consistency over novelty.

---

## Japanese UI Writing Rules

Avoid:
- literal translations from English
- overuse of polite forms
- long sentences
- generic phrasing like "〜してください"

Prefer:
- short
- action-oriented
- natural phrasing

Examples:

Bad:
- テーマを選択してください
- 次のステップに進んでください

Good:
- 今日のテーマを選ぶ
- この内容で進む

---

## Language Policy

UI must be in Japanese.

Code must be in English.

Do NOT mix Japanese into:
- variable names
- function names
- file names

---

## UI Tone

- simple
- direct
- slightly analytical
- not marketing-heavy

---

## UI Copy Constraint

Every UI text must satisfy:

1. Understandable within 1 second
2. Clearly expresses an action
3. As short as possible

---

## Output Structure

Each step should produce structured outputs:

- raw evidence
- structured problem
- current workaround
- pain score
- frequency score
- willingness_to_pay
- opportunity score
- LP hypothesis
- GO / NO-GO decision

---

## Decision Logic

Opportunity Score:
= 0.4 * pain
+ 0.3 * frequency
+ 0.3 * willingness_to_pay

Signal Density:
= repeated signals / total samples

---

## Coding Rules

- keep code modular
- use explicit schemas
- keep logic inspectable
- prefer small components
- avoid hidden complexity

---

## First Step

Codex must:

1. understand the product
2. propose minimal architecture
3. propose minimal page structure
4. propose route structure
5. implement the smallest usable version