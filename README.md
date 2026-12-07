# ReplyTime.

**The Science of When to Reply.**

A minimal, dark-mode timing utility with two focused modes:

1. **Quick Wait**: Answer *"How long did she take to reply?"* using `d* = m × ln(1 + τ / m)` with configurable `τ = 60 minutes` (`src/engine/replyTimeEngine.ts`).
2. **Smart Tracker**: Track `My Message Sent Time` and `Her Reply Received Time` (in `AM/PM` or `24h` format, with midnight-crossing support) to compute `Her Response Time`, `Your Next Message Time = Her Reply Time + Her Response Time`, live countdown, manual override, and persistent browser-local history & analytics (`average`, `fastest`, `slowest`, `by day`, and `trends`).

## Commands

```bash
npm run dev        # Start local Vite dev server
npm run test       # Run Vitest unit & integration test suite
npm run typecheck  # TypeScript check
npm run build      # Typecheck + production bundle
```
