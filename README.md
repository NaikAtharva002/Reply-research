# ReplyTime.

**The Science of When to Reply.**

An extremely minimal, dark-mode timing utility answering one question:

> *"She took this long to reply. When should I reply?"*

## Formula

ReplyTime runs on an entertainment adaptation of the optimal timing formula:

```
d* = m × ln(1 + τ / m)
```

- **`m`**: the reply duration entered by the user (`Hours`, `Minutes`, `Seconds`), normalized to seconds
- **`τ`**: fixed internal default of `60 minutes` (`DEFAULT_CONVERSATION_TAU` in `src/engine/replyTimeEngine.ts`)
- **`d*`**: calculated optimal waiting duration, converted back into hours, minutes, and seconds and added to the current clock time

*Disclaimer: Entertainment adaptation only — not a scientifically validated prediction.*

## Commands

```bash
npm run dev        # Start local Vite dev server
npm run test       # Run Vitest unit & live-countdown tests
npm run typecheck  # TypeScript check
npm run build      # Typecheck + production bundle
```
