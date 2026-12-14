# SkillSwap

**Learn. Teach. Earn. Evolve.**

SkillSwap is a peer-to-peer learning ecosystem where students teach skills they know and learn new skills from others using an internal time-credit economy (no real money).

## Highlights
- Skill marketplace with search, category/difficulty filters, sorting, and slot-based booking
- Credit wallet with full transaction ledger (balance reconciled from ledger)
- Session booking with validation (credits, slot availability, no self-booking, max 3 active, no overlap, future slots)
- Session management with cancellation/refund rules (100% if >=2h before start, 50% rounded down if <2h)
- Mentor desk for creating offers and completing sessions (credits transfer on completion only)
- AI Study Companion (Explain / Quiz / Study Plan / Doubt Solver) + Notes Studio
- Honest AI mode: uses Gemini via `/api/ai` when `GEMINI_API_KEY` is configured; otherwise runs local demo mode
- LocalStorage persistence (versioned) + demo reset
- Responsive dark premium UI

## Demo Members
- Hari Sharma (m_hari)
- Suraj Verma (m_suraj)
- Harsh Singh (m_harsh)
- Yash Gupta (m_yash)

Each starts with **10 credits**.

## Tech
- React + TypeScript + Vite
- Tailwind CSS v4
- Lucide React icons
- LocalStorage for persistence
- Vercel-ready serverless endpoint for Gemini (`/api/ai`)

## Run locally
```bash
npm install
npm run dev
```

## Build
```bash
npm run build
npm run preview
```

## Enable Live AI (optional)
1. Copy `.env.example` to `.env` (for local server environments that support it) or set the env var in Vercel.
2. Set `GEMINI_API_KEY`.
3. Deploy on Vercel (recommended) so `/api/ai` serverless function runs.

Without the key, the app still works fully and the AI companion uses a clearly labelled demo mode.

## Deployment
Deploy to Vercel. `vercel.json` includes SPA rewrites.

## Examination Roll Number
**2601070056** (displayed on the landing/dashboard and footer)
