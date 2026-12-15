# CLAUDE.md

## Project Overview
Mobile-first real-time multiplayer hangout trivia web app. Players join rooms as guests on their phones via a 4-letter code, move 3D avatars on a 2.5D orthographic waiting room floor, equip cosmetics bought with earned coins/XP, and play distinct game modes chosen by the room leader/host once the lobby is ready.

## Tech Stack
- **Frontend:** Next.js (App Router, TypeScript), Tailwind CSS, React Three Fiber (`@react-three/fiber`, `@react-three/drei`, `three`).
- **Backend:** Node.js + Express/Fastify + `socket.io` authoritative server.
- **Shared Contracts:** `src/shared/types.ts` (imported by both client and server).
- **Persistence (v1):** Guest profiles (`playerId`, `nickname`, `xp`, `level`, `coins`, `unlockedCosmetics`, `equippedCosmetics`) in browser `localStorage`; room state in server memory.

## Commands
- Install: `npm install`
- Dev (Client + Socket Server): `npm run dev`
- Typecheck: `npm run typecheck`
- Lint: `npm run lint`
- Build: `npm run build`

## Core Architecture & Game Flow
1. **Room State Machine:**
   `LOBBY` -> `MODE_SELECT` -> `MODE_ACTIVE` -> `PODIUM`
2. **Lobby (`LOBBY`):**
   - 2.5D orthographic lounge where 3D low-poly avatars move on a 2D `(x, y)` plane via a mobile virtual thumbstick.
   - Interactive lobby zones: **Wardrobe** (swap colors & equip hats attached to `HeadSocket`) and **Ready Pad**.
   - Once players are ready, the **Room Leader / Host** advances to `MODE_SELECT`.
3. **Leader Mode Selection (`MODE_SELECT`) & Pluggable Mode Engine:**
   - The room leader picks the active **Game Mode** (e.g., *Seen Jeem Category Board*, *Fastest Answer / Quick Draw*, *Correct / Survival*, and future custom modes) plus mode options (Solo vs. Teams, categories).
   - Never hardcode the server or client around a single trivia format. Implement a pluggable `GameModeHandler` interface (`init`, `handleAction`, `tick`, `isComplete`, `getResults`) registered in `src/server/modes/registry.ts` so new modes with distinct turn, timer, and scoring rules can be added later without touching the lobby, cosmetics, or room lifecycle.
4. **Unified Question Schema (for Trivia-based Modes):**
   - Support `type: "text" | "audio" | "palette" | "unique"` inside a single `Question` interface.
   - `unique` mode normalizes text (lowercase, trim, strip punctuation, Levenshtein `<= 1` for length `>= 5`) and awards `0` points to duplicate answers across players.
5. **Progression (`PODIUM`):**
   - Completed modes return `{ playerId, score }[]` to the room manager, which awards XP (`score / 10 + 100` win bonus) and Coins (`50 + 100` win bonus) and renders the 3D podium.

## Engineering Rules
- **Plan First:** Before creating or editing files for any milestone, output a concise file-by-file plan and wait for user approval.
- **Simplest Possible Implementation:** Avoid premature abstractions outside the `GameModeHandler` plugin boundary. Build one milestone at a time.
- **Strict TypeScript:** Zero `any`. All Socket.io events and payloads must be strictly typed in `src/shared/types.ts`.
- **Server Authority & Anti-Cheat:** Never send `correctIndex` or `validAnswers` to clients during active questions—only during answer reveal. All timers, duplicate checks, and scores run on the server.
- **R3F Mobile Performance:** Never call React `setState` inside `useFrame` (mutate refs directly). Cap `dpr={[1, 2]}` and keep avatar geometry procedural/low-poly so mobile browsers load fast.
- **Verification:** Run `npm run typecheck` and `npm run lint` after completing every milestone before finishing.

## Phased Build Roadmap
- **Milestone 1 — Scaffold & Real-Time Room Core:** Next.js + Socket.io setup, guest profile (`localStorage`), Create/Join 4-letter room, `LOBBY` -> `MODE_SELECT` leader flow, and `GameModeHandler` registry skeleton.
- **Milestone 2 — 2.5D Orthographic Lobby & Wardrobe:** R3F orthographic room, procedural 3D character with `HeadSocket`, mobile virtual joystick, 2D boundary collision, throttled (~12 Hz) position sync with client lerp, and coin-based cosmetic shop/equip drawer.
- **Milestone 3 — Starter Game Modes & Question Engine:** Implement Mode 1 (*Seen Jeem* grid supporting `text`, `audio`, `palette`, `unique` tiles) and Mode 2 (*Fastest Answer* speed round), plus seed JSON questions and mobile-safe audio playback.
- **Milestone 4 — 3D Podium, XP/Coin Payouts & Polish:** End-of-match 3D podium, XP/level calculation, disconnect handling, and mobile viewport polish.
