# Abyssal Slime: read this first

A painted 2D roguelite about Vex, a ball of slime who dives into a mine and dies a lot. TypeScript, Vite, PixiJS + Canvas 2D, no backend. **The whole handover is in `docs/OVERLAMNING.md`.** The plan is in `docs/masterplan/`, in Swedish: `09-byggordning.md` is the build order and `01-handlingen.md` the story.

## Commands

- `npm ci`, then `npx vite --port 5199` to play. `npx tsc --noEmit` for types.
- Tests, in parallel: `npx vitest run --shard=1/3`, `2/3`, `3/3`. All of them must be green before anything is published.
- `npm run build` (whole game), `build:demo`, `build:desktop`, `build:android`.

## Rules

- Speak Swedish with the owner, in short and simple words. They want AAA quality, black humour and a lot of juice, and every change looked at in a browser on a phone-sized screen, upright and lying.
- **Nothing may cost money.** No paid services, films or pictures without a yes.
- Every text exists in Swedish and English: write tr`Svensk text` in the code and add the English in `src/i18n/en.ts`. A test fails for missing and for unused lines.
- 120 steps a second, object pools, nothing allocated in a frame. The simulation (`src/game`) never touches the DOM.
- Pictures are painted, never emoji or code-drawn placeholders. Ask the owner to have ChatGPT make them, one self-explaining zip at a time (`tools/bildjobb/chatgpt/`).
- Work on a branch. `main` is only changed when the owner asks for that merge.
- Never commit, print or ask for keys. Never skip a test to get green.
