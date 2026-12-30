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
- Game tests: `npm run smoke:game`, `smoke:potato`, `smoke:run`, `smoke:where`, `smoke:bluff`, `smoke:much`, and `smoke:match` for coins, teams and the podium and `smoke:slap` (each starts its own server)
- Typecheck: `npm run typecheck`
- Lint: `npm run lint`
- Build: `npm run build`

## Core Architecture & Game Flow
1. **Room State Machine:**
   One game: `LOBBY` -> `MODE_SELECT` -> `MODE_ACTIVE` -> `PODIUM`.
   Team Match: `LOBBY` -> `MODE_SELECT` -> `TEAMS` -> (`INTERMISSION` -> `MODE_ACTIVE`, once per game) -> `PODIUM`.
2. **Lobby (`LOBBY`):**
   - 2.5D orthographic lounge where 3D low-poly avatars move on a 2D `(x, y)` plane via a mobile virtual thumbstick.
   - Interactive lobby zones: **Wardrobe** (swap colors & equip hats attached to `HeadSocket`) and **Ready Pad**.
   - **Slap** (`src/shared/slap.ts`): tap a player next to you to knock them back. The server decides whether it lands and where they end up; the pushed player's own phone does the moving. Lounge only. The user turned down a fart emote.
   - Once players are ready, the **Room Leader / Host** advances to `MODE_SELECT`.
3. **Leader Mode Selection (`MODE_SELECT`) & Pluggable Mode Engine:**
   - The room leader picks the active **Game Mode** (e.g., *Seen Jeem Category Board*, *Fastest Answer / Quick Draw*, *Correct / Survival*, and future custom modes) plus mode options (Solo vs. Teams, categories).
   - Never hardcode the server or client around a single trivia format. Implement a pluggable `GameModeHandler` interface (`init`, `handleAction`, `tick`, `isComplete`, `getResults`) registered in `src/server/modes/registry.ts` so new modes with distinct turn, timer, and scoring rules can be added later without touching the lobby, cosmetics, or room lifecycle.
4. **Unified Question Schema (for Trivia-based Modes):**
   - Support `type: "text" | "audio" | "palette" | "unique"` inside a single `Question` interface.
   - `unique` mode normalizes text (lowercase, trim, strip punctuation, Levenshtein `<= 1` for length `>= 5`) and awards `0` points to duplicate answers across players.
5. **Progression (`PODIUM`):**
   - Coins (`src/server/payout.ts`): 5 for finishing, up to 20 for performance, 10 for winning a game (alone there is nobody to beat). Winning a Team Match is 20 more for each teammate and 5 for the MVP. New players start with 100. The user wants items to be hard to get, so do not raise these. Ending a game early pays nothing.
   - Nashmi (`characters/Nashmi.tsx`, 700 coins, rarity `jordan`) is the Jordan special and the most expensive item on purpose. The chosen color paints his shoes, prayer beads and floor glow; the dishdasha stays white and the shemagh red and white. His check pattern is generated in code (no image files).
   - Petra Crown (500) and Nashama Shades (350) in `JordanItems.tsx` are the most expensive hat and face. Hats and faces get `motion`, so they can react to a win. The flag's star has seven points. The shemagh stays Nashmi's own.
   - Performance is the score divided by the mode's `fullScore`, because raw scores of different games cannot be compared.
   - Payouts have an id and are sent with every room state. The browser adds each id to its coins once (`claimPayouts`), so refreshing never pays twice and a locked phone misses nothing. Do not raise the profile `VERSION` without adding the old one to `KEPT_VERSIONS`: that would wipe everyone's coins.
   - The podium (`src/components/podium/`) is the only end screen. Modes do not have their own.
   - XP and levels exist in the profile but are not awarded or shown yet.

## Game Modes
**Built (6):** *No Duplicates* (`no-duplicates`), *Hot Potato* (`hot-potato`), *Run For It!* (`run-for-it`), *Where in Jordan?* (`where-in-jordan`), *Bluff* (`bluff`), *How Much?* (`how-much`).
*Hot Potato* replaced *30 Second Challenge*. The user does not want an Imposter mode.

Reveals are short: about 5 seconds once the answer is out, or less when everyone presses Next (`mode:next`). The user found longer ones boring.

Every mode with questions uses `currentQuestion` and `freshestFirst` (`src/server/questionHistory.ts`), so players do not see the same question again until they have seen the rest. Test servers must set `HISTORY_FILE=""`, or they write into the real history.

*Hot Potato*: name something from a list to pass the potato on, before a hidden fuse runs out.
- The fuse never leaves the server, not even as a hint. Lists are in `src/server/data/listPrompts.ts`. Nobody can overrule them, so only use lists that are nearly complete.

*Bluff*: a strange fact with a gap, everyone writes a lie, then everyone looks for the truth.
- Questions are in `src/server/data/bluffQuestions.ts`. Check facts on the web. Prepared lies fill the list for small groups, so they must really be false (Finland does have a boot throwing championship).
- The server sends the truth only after all lies are opened, and the author of a line only at the reveal. All lines get the same look (`tidy`), so style gives nothing away.

*How Much?*: guess the number, the closest one wins.
- Questions are in `src/server/data/howMuchQuestions.ts`, each with the page that states the number. The user wants accurate prices: only fixed or documented ones, with the year in the question, never a shop price from memory.

*Where in Jordan?*: guess where a photo was taken on a real street map of Jordan or Amman; closer is more points.
- Map: MapLibre with OpenFreeMap tiles (free, no key, needs internet). Look and labels are in `src/components/modes/streetStyle.ts`. Never show names of shops, sights, schools or hospitals on it: they give the answers away.
- One map stays alive for the whole match (`StreetMap.tsx`). Do not give it a key per round.
- Pins are latitude and longitude. The map can only be moved inside `MAPS[...].limits`, and the server refuses pins outside it.
- Places live in `src/server/data/places.ts`, photos in `public/places` under random names so links give nothing away. Only use photos with a free license (keep the credit) or the user's own, hide signs that name the city, and check positions on OpenStreetMap: photo GPS is often wrong.

### Team Match
Two teams, best of 3, a different game every time. Rules in `src/server/teamMatch.ts`, shared types in `src/shared/teamMatch.ts`, screens in `src/components/match/`.
- The leader makes the teams before the first game (tap to move, or Shuffle), and they stay for the whole match.
- The server picks every game at random, and never the same one twice in a match. The user dropped the older idea of teams picking modes: no picks, bans, votes or wheel.
- The team with the higher average points per player gets the game, so uneven teams stay fair. A level game goes to nobody, and another one is played. The first team with 2 games wins the match.
- Games are shorter in a match (`options.short`). `options.teams` tells a mode who plays together: in Bluff, fooling a teammate earns nothing.
- Single games stay playable on their own from the picker.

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
- **Milestone 5 — Three More Modes:** *Where in Jordan?*, *Bluff*, *How Much?* and *Hot Potato*. Each is a `GameModeHandler` with its own poster and icon in `ModeArt.tsx`. Every mode must be able to produce a team winner.
- **Milestone 6 — Team Match:** Team setup, random games, and best-of-3 scoring across modes (see Game Modes).
