# Contributing to IEEE-HKN Beta Epsilon Website

Welcome! This codebase is designed so both human officers and AI coding agents can contribute cleanly across semesters and officer transitions.

## Before Writing Code
1. Read [`AGENTS.md`](./AGENTS.md) and [`docs/DESIGN_SYSTEM.md`](./docs/DESIGN_SYSTEM.md).
2. Review the latest handoff doc in `docs/phases/` to see what shipped and where to start.
3. Inspect the Figma reference: [IEEE-HKN Beta Epsilon — Website Design Concept](https://www.figma.com/design/Y2dfhxR99uO0SrDXtOxJoo).

## Local Development Setup
```bash
cp .env.example .env.local
# Fill in NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
npm install
npm run dev
```
Open `http://localhost:3000` (and `http://localhost:3000/dev/ui` to inspect all reusable Architectural IEEE UI primitives).

## Branch & PR Workflow
- Create one branch per phase or scoped feature (e.g., `phase-1-public-cms`, `fix/event-capacity-label`).
- Never push directly to `main`.
- Every PR triggers GitHub Actions CI (`typecheck`, `lint`, `test`, `build`) and a Vercel Preview URL for officer review.
- Never commit `.env.local` or secrets.
- Always enforce permissions with Supabase Row-Level Security (RLS) in PostgreSQL—never rely on UI hiding alone.
