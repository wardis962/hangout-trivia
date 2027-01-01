# CLAUDE.md

## Project Overview
The game is called **Tasheh (طشة)**, a night out with friends. The logo is `src/components/ui/Logo.tsx`: the dots of the ش are three buddies and the ة laughs. The app icon is `src/app/icon.svg` (`favicon.ico` is made from it). Storage keys still say `hangout-trivia` on purpose: renaming them would wipe everyone's coins.

Mobile-first real-time multiplayer hangout trivia web app. Players join rooms as guests on their phones via a 4-letter code, move 3D avatars on a 2.5D orthographic waiting room floor, equip cosmetics bought with earned coins/XP, and play distinct game modes chosen by the room leader/host once the lobby is ready.

## Tech Stack
- **Frontend:** Next.js (App Router, TypeScript), Tailwind CSS, React Three Fiber (`@react-three/fiber`, `@react-three/drei`, `three`).
- **Backend:** Node.js + Express/Fastify + `socket.io` authoritative server.
- **Shared Contracts:** `src/shared/types.ts` (imported by both client and server).
- **Persistence:** PostgreSQL (`src/server/db.ts`). With `DATABASE_URL` it is a real server, without it a small one in `.data/db` (PGlite, no setup). The browser keeps only a copy and its secret. Rooms are in server memory.

## Commands
- Install: `npm install`
- Dev (Client + Socket Server): `npm run dev`
- Game tests: `npm run smoke:game`, `smoke:potato`, `smoke:run`, `smoke:where`, `smoke:bluff`, `smoke:much`, `smoke:roof`, `smoke:ball`, `check:rare` for the answer lists, and `smoke:match` for coins, teams and the podium and `smoke:slap`, and `smoke:board` for the one-screen Team Match, and `smoke:ar` for every game in Arabic, and `smoke:tower` for the side game, and `smoke:join` for coming late and cheating, and `smoke:account` for coins, shop and logins on both kinds of database (each starts its own server). `check:ar` finds texts, questions and answers without Arabic
- Typecheck: `npm run typecheck`
- Lint: `npm run lint`
- Build: `npm run build`

## Core Architecture & Game Flow
1. **Room State Machine:**
   One game: `LOBBY` -> `MODE_SELECT` -> `MODE_ACTIVE` -> `PODIUM`.
   Team Match: `LOBBY` -> `MODE_SELECT` -> `TEAMS` -> (`INTERMISSION` -> `MODE_ACTIVE`, once per game) -> `PODIUM`.
2. **Lobby (`LOBBY`):**
   - 2.5D orthographic lounge where 3D low-poly avatars move on a 2D `(x, y)` plane via a mobile virtual thumbstick.
   - The layout is uneven on purpose (the user did not want it mirrored): `FURNITURE` in `src/shared/lobby.ts` holds every solid piece, with `facing` for its direction. Boxes cannot be rotated, so swap the half sizes. Rugs, pictures, glows and clutter in `room/shell.ts` and `Room.tsx` follow their furniture through `spotOf`. Keep the middle front free (games line everyone up there) and tall pieces at the back. The Jordanian pieces are in `room/jordan.ts`, the cat and the fish in `room/pets.tsx`.
   - Interactive lobby zones: **Wardrobe** (swap colors & equip hats attached to `HeadSocket`) and the **coffee table** (`room/ReadyTray.tsx`): one cup per player, and the dallah fills one each time somebody is ready. The button next to it is `UseButton.tsx`. The user did not like the old red dome and round button.
   - **Slap** (`src/shared/slap.ts`): tap a player next to you to knock them back. The server decides whether it lands and where they end up; the pushed player's own phone does the moving. Lounge only. The user turned down a fart emote.
   - **Football** (`src/shared/ball.ts`, `components/lobby/Football.tsx`): run into it to kick it. Only kicks are sent; every screen and the server roll it with the same `roll()`. It cannot go where no player can reach it. Just for fun: no goals and no coins.
   - Once players are ready, the **Room Leader / Host** advances to `MODE_SELECT`.
   - **Invites** (`InvitePanel.tsx`, opened from the room code): tap the code to copy just the code, WhatsApp, copy the link, and the phone's own share list (https only). The user took Telegram out. The link is `/room/CODE`; somebody new lands on `/?join=CODE` to type a name first.
   - **Coming late:** friends can join in every phase. In the middle of a game they watch and play the next one, so every mode needs a screen for somebody who is not in `scores`. Only a running Team Match on phones is closed.
   - **Offline, away, cheating** (`PlayerPublic.attention`, `src/lib/away.ts`, words in `ui/attention.ts`): phones report when the game goes off the screen. Away for 2 seconds (`PEEK_MS`) from a question they had not answered (`isThinking` of the mode) shows "Cheating? 👀" to everybody until the next question. It costs no points: it could also be a phone call. Closing or reloading the page is only offline.
3. **Leader Mode Selection (`MODE_SELECT`) & Pluggable Mode Engine:**
   - The room leader picks the active **Game Mode** (e.g., *Seen Jeem Category Board*, *Fastest Answer / Quick Draw*, *Correct / Survival*, and future custom modes) plus mode options (Solo vs. Teams, categories).
   - Never hardcode the server or client around a single trivia format. Implement a pluggable `GameModeHandler` interface (`init`, `handleAction`, `tick`, `isComplete`, `getResults`, `isThinking`) registered in `src/server/modes/registry.ts` so new modes with distinct turn, timer, and scoring rules can be added later without touching the lobby, cosmetics, or room lifecycle.
4. **Unified Question Schema (for Trivia-based Modes):**
   - Support `type: "text" | "audio" | "palette" | "unique"` inside a single `Question` interface.
   - `unique` mode normalizes text (lowercase, trim, strip punctuation, Levenshtein `<= 1` for length `>= 5`) and awards `0` points to duplicate answers across players.
5. **Progression (`PODIUM`):**
   - Coins (`src/server/payout.ts`): 5 for finishing, up to 20 for performance, 10 for winning a game (alone there is nobody to beat). Winning a Team Match is 20 more for each teammate and 5 for the MVP. New players start with 100. The user wants items to be hard to get, so do not raise these. Ending a game early pays nothing.
   - Nashmi (`characters/Nashmi.tsx`, 700 coins) is the Jordan special and the most expensive item on purpose. The chosen color paints his shoes, prayer beads and floor glow; the dishdasha stays white and the shemagh red and white. His check pattern is generated in code (no image files).
   - His shemagh and the skirt of his dishdasha are real cloth (`characters/cloth.tsx`): rows of springs that follow how the model moves in the world. Push it with a `flick`; do not rotate it by hand.
   - Buddies are things from a Jordanian home. Their ids are older than the models and stay, because players own them by id: `ember` is Falafel, `mugsy` Finjan (coffee cup), `puff` Majlis (cushion), `sprout` Zaytouna (olive tree), `glim` Fanous (lantern), `rollo` Zahar (die).
   - Every item has a level from 1 (Basic) to 5 (Legend), worked out by `levelOf` from its price or reward. Free ones must stay simple; paid and won ones get more effects with each level. Levels are not upgrades: nothing is leveled up.
   - Rewards (`goal` in `cosmetics.ts`, models in `RewardItems.tsx`) cannot be bought: Golden Dallah for 10 wins, Jamal the camel for 25, Mansaf Tray for 3 times MVP. Each payout names its `winners` and `mvp`, and the account counts them in `feats`. A Team Match is one win, not one per game, and a game played alone is none.
   - Petra Crown (500) and Nashama Shades (350) in `JordanItems.tsx` are the most expensive hat and face. Hats and faces get `motion`, so they can react to a win. The flag's star has seven points. The shemagh stays Nashmi's own.
   - Performance is the score divided by the mode's `fullScore`, because raw scores of different games cannot be compared.
   - Coins, items and wins are on the server (`src/server/accounts.ts`), never counted in the browser. Each payout has an id and is written down once per player, so nobody is paid twice, and a phone that is off misses nothing. `broadcast` pays before it sends the room, so the podium counts up to the right number. Do not raise the profile `VERSION` in the browser without adding the old one to `KEPT_VERSIONS`.
   - The podium (`src/components/podium/`) is the only end screen. Modes do not have their own.
   - XP and levels exist in the profile but are not awarded or shown yet.

## Accounts
Nobody ever has to log in to play. The user wants joining to stay as easy as it is.
- The first name somebody types makes an account by itself. The browser holds a random secret (`hangout-trivia:token`), the server only its hash. `src/server/accountHandlers.ts` says who is connecting (`account:hello`) before anything else happens, and `whenKnown` in `src/lib/account.ts` waits for it.
- Saving it with a username and a PIN is optional (`components/account/AccountPanel.tsx`: home page, wardrobe, and the podium after a win). Without that, a cleared browser means the coins are gone, and the screen says so. A forgotten PIN cannot be brought back. Logging in is only on the home page, and what the guest had stays behind.
- Five wrong PINs lock the login for 15 minutes, then 1 hour, then a day. Easy PINs like 1234 are refused. A lock never throws out somebody who is already in.
- Player ids are public (everybody in the room gets them), so an id alone proves nothing: `socket.data.accountId` is who somebody is. A `verified` seat can only be taken by its account, and only verified seats are paid.
- Without a database (tests, or it is down) everybody can still play, with the free items and without being paid.
- Change amounts only with `coins = coins + n`, in line per player (`inLine`, `later`). What is loaded in memory changes at once.
- Test servers set `HISTORY_FILE` or `DB_DIR`, so they never open the real `.data/db`. `DB_DIR=memory` is a real database that is gone afterwards. Only one server may have `.data/db` open.
- Coins from before accounts are taken over once, and only on the laptop database. Online everybody starts with 100: the browser could say anything. The laptop database is meant to be copied online before the launch.
- Screens without a name (Team Match on a laptop) have no account, but their questions are remembered by their id.
- Keys belong to the character only when nobody is typing: `isTyping` in `src/lib/typing.ts`.
- Before going online: set `TRUST_PROXY=1` behind a host's proxy, or the limits per address (`limiter`) see everybody as one. 200 new accounts per address and hour may be too few when a phone company puts many people behind one address. And when the database is down, the podium still shows coins that nobody gets.
- Later, maybe: Google as a second way to log in.

## Arabic and English
The leader picks one language for the whole room (`Room.lang`), because everyone answers the same question. Before a room, each device has its own. Rules, scores and timers are the same in both.
- **Screens:** the English text is the key: `t("Create a room")` from `useT()` in `src/lib/i18n.ts`, Arabic in `src/i18n/ar/`. Every new text on screen needs both. `LangRoot.tsx` sets `lang` and `dir`, so use `ps-`/`pe-`/`start-`/`end-`, not left and right. No letter spacing in Arabic: it pulls the letters apart.
- **Questions:** Arabic is laid over the English lists from `src/server/data/ar/`, with the exact English prompt as the key (places use the photo code). Changing an English prompt drops its translation until the key is changed too. `inLang.ts` puts them together. Questions that only work in English are left out of Arabic rooms on purpose. `key` keeps the question history shared between both languages.
- **Answers:** `src/server/modes/arabic.ts` gives hamzas, ة, ى, ال and Arabic digits one form for all games. Arabic rooms still accept English answers.
- Buttons and jokes are in Jordanian dialect, questions in simple standard Arabic. The user named شلف (Run For It!), للسطح (Through the Roof!) and عريط (Bluff).

## Game Modes
**Built (7):** *No Duplicates* (`no-duplicates`), *Hot Potato* (`hot-potato`), *Run For It!* (`run-for-it`), *Where in Jordan?* (`where-in-jordan`), *Bluff* (`bluff`), *How Much?* (`how-much`), *Through the Roof!* (`through-the-roof`).
*Hot Potato* replaced *30 Second Challenge*. The user does not want an Imposter mode.

Reveals are short: about 5 seconds once the answer is out, or less when everyone presses Next (`mode:next`). The user found longer ones boring.

Every mode with questions uses `currentQuestion` and `freshestFirst` (`src/server/questionHistory.ts`), so players do not see the same question again until they have seen the rest. It is kept in the database with the account. Test servers must set `HISTORY_FILE=""`, or they write into the real one.

The same fact can be in two games. `src/server/data/sameTopic.ts` links such questions by their history keys: whoever has seen one has seen them all. Run `npm run check:fresh` after adding questions: it plays real matches until the first repeat, prints how many that took for each game, and lists look-alikes to read and link. Never reword an English prompt: it is the key in everybody's history, so the question would come back as a new one.

*Hot Potato*: name something from a list to pass the potato on, before a hidden fuse runs out.
- The fuse never leaves the server, not even as a hint. Lists are in `src/server/data/listPrompts.ts`. Nobody can overrule them, so only use lists that are nearly complete.

*Bluff*: a strange fact with a gap, everyone writes a lie, then everyone looks for the truth.
- Questions are in `src/server/data/bluffQuestions.ts`. Check facts on the web. Prepared lies fill the list for small groups, so they must really be false (Finland does have a boot throwing championship).
- The server sends the truth only after all lies are opened, and the author of a line only at the reveal. All lines get the same look (`tidy`), so style gives nothing away.

*How Much?*: guess the number, the closest one wins.
- Questions are in `src/server/data/howMuchQuestions.ts`, each with the page that states the number. The user wants accurate prices: only fixed or documented ones, with the year in the question, never a shop price from memory.

*Through the Roof!*: everyone answers the same question, and the rarer the answer, the higher the springy sofa launches you (ceiling, the neighbor's flat, an Amman rooftop, clouds, space). The idea is like the web game Krillion, but names, tiers and art are our own. The user turned down an ocean theme.
- Lists are in `src/server/data/rare/`, one file per topic. Tiers are set by hand: what would friends in Jordan say first? Popularity numbers from Wikidata were tried and are misleading. Exactly one golden answer per question. Run `npm run check:rare` after every change.
- Nobody can overrule a rejection, so a list has to be nearly complete. Unknown answers are counted in `.data/missed-answers.json` (words only, no names): look there for what to add.
- `answerIndex.ts` reads the answers: plurals, spacing, Arabic, sound-alike spellings and typos. When in doubt it asks "did you mean", also for a listed name with extra words ("Burger King Jordan") and for weak sound-alikes. If nobody picks, the most common option counts, but never an ultra or golden one, so a typo never pays extra. It is separate from `answerMatching.ts` on purpose.
- The best answers nobody gave are never shown or sent, not even at the reveal: the user wants them to stay secret. The fact about the golden answer only comes up when somebody found it.
- No client learns a tier before the launch, and rejections only go to their owner.
- The launch is one 3D scene (`src/components/modes/roof/`) with everyone's own character. Its timing is `flightOf` in `src/shared/throughTheRoof.ts`, which the server uses too; the longest launch has to stay under 8 seconds. Rare, ultra and golden launches have their own effects in `roof/special.tsx`. The building has water tanks and satellite dishes on its roof because the user asked for them.

*Where in Jordan?*: guess where a photo was taken on a real street map of Jordan or Amman; closer is more points.
- Map: MapLibre with OpenFreeMap tiles (free, no key, needs internet). Look and labels are in `src/components/modes/streetStyle.ts`. Never show names of shops, sights, schools or hospitals on it: they give the answers away.
- One map stays alive for the whole match (`StreetMap.tsx`). Do not give it a key per round.
- Pins are latitude and longitude. The map can only be moved inside `MAPS[...].limits`, and the server refuses pins outside it.
- Places live in `src/server/data/places.ts`, photos in `public/places` under random names so links give nothing away. Only use photos with a free license (keep the credit) or the user's own, hide signs that name the city, and check positions on OpenStreetMap: photo GPS is often wrong.

### Tower (side game in the lounge)
Not a game mode: no leader, no coins, no trivia. Up to 6 players sit down at the low table in the majlis (`TOWER_ZONE`) while the room stays in `LOBBY`, and it closes when the leader opens the game picker.
- Rules: `src/shared/tower.ts` (pure, used by the server and by the rider's phone, which shows its own drop at once and rolls back if the server says no). Turns and seats: `src/server/tower.ts`. State is `Room.tower`, sent as `tower:state`; the room's record is `Room.towerRecord`.
- Screen: `src/components/tower/`. `timing.ts` says where everything is at any second of a stage, so a phone that was asleep catches up by itself. `TowerScene.tsx` is the tower and the characters, `Backdrop.tsx` the sky, city and clouds by height, `storey.ts` the floors, `Tower.tsx` the buttons, `useTower.ts` the connection.
- It replaces the lounge scene while seated, so it has its own Ready button. Others see `lobby/room/TowerTable.tsx`. Seated players keep their real position in the lounge; the cushions (`TOWER_SPOTS`) are only for show.
- The user wants it elegant, not goofy.

### Team Match (one screen, `/teams`)
Seen Jeem style: everybody around one laptop or TV, two teams, no phones and no room. The user wants Team Match to be this. Rules in `src/server/board/` (`game.ts` is pure, `draw.ts` picks questions), types in `src/shared/board.ts`, screens in `src/components/board/`, test `npm run smoke:board` (`BD_SPEED` plays it faster).
- The board: one column per game, tiles for 200, 400 and 600. Teams take turns picking, and a tile is one round. Short is 3 random games, full is all of them.
- Only games that work without secret phones: *Run For It!* (wrong answer: the others may steal), *Where in Jordan?*, *How Much?*, *Through the Roof!*, *Hot Potato*. Never *Bluff* or *No Duplicates*.
- The first team's pin or number never leaves the server before the reveal, and neither do the answer or the fuse. In *Through the Roof!* answers are said openly, and the second team may not repeat the first.
- A tie is half for each. Helpers, once per team, chosen before the tile: Double (it counts twice for them) and The Pit (win it, and the others lose its value). Scores can go below zero.
- What makes a 600 hard is in `draw.ts`: everyday corners in *Where in Jordan?* (`places.ts` starts with the sights, keep it that way), numbers in the thousands, short lists and short fuses. *Run For It!* uses facts from 400 up, and less time for 600.
- Skipping a tile gives nobody points and returns the helper. The last tile can be taken back. A pause hides the question, and a refresh pauses by itself.
- No coins are paid: there are no players here, only teams.
- The page sets the size of `html` itself (`motion.ts`), so every rem grows with the screen.

### Team Match on phones (not linked any more)
The version before, where everyone has a phone. The code is still there, but no button leads to it.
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
