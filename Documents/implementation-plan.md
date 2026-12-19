# Adventurer's Guild - Implementation Plan

Companion to [project-design.md](project-design.md). This document defines *how* the application is built. Items marked **[DECISION]** are confirmed choices; items marked **[PROPOSAL]** are my suggestions awaiting approval; items under **Open Questions** need an answer.

---

## 1. Confirmed Decisions

| Topic | Decision |
|---|---|
| Audience | One adult (mid 30s) who enjoys fantasy across books, anime, and games. Light pop-culture references welcome. |
| Tone | Playful, warm, lightly self-aware isekai comedy (Konosuba-style, though no references to konosuba, as the audience has not seen it). Humor level to be tuned after base functionality exists. |
| Tech | Vanilla HTML/CSS/JS, no build step. |
| Hosting | GitHub Pages, project path (`user.github.io/AG/`). Public repo. |
| Device | Mobile-first (phone), must still work on desktop. |
| Persistence | `localStorage` plus export/import "Save Scroll" code. |
| Quest data | Hand-edited JS/JSON file in the repo. |
| Turn-in | Honor system: the Guild Master (the developer) is physically present, user confirms. |
| Visual style | Anime isekai guild hall. |
| Assets | Mostly CSS/emoji/free (CC0/CC-BY) assets; custom or generated art swapped in where appropriate. |
| Audio | Music and SFX with a mute toggle. |
| Ranks | Rank ladder with a rank-up ceremony. |
| Repeats | Repeat is triggered from the Completed Quests view via a "Repeat" button. |
| Points | Two separate values: **Total Earned** (lifetime, drives rank and quest unlocks) and **Available** (spendable in the Reward Shop). |
| Registration | Name + party name required. Class/avatar/motto optional and low priority (cosmetic only). Resettable. |
| Extras in scope | Typewriter dialog with expressions, fanfare/stamp animations, secret quests, difficulty ranks and categories, time-limited quests, reward shop, idle quips, easter eggs. |
| Launch target | Christmas (Dec 25, 2026). A minimal playable release ships first; polish and content are added afterward (see section 15). |
| Guild name | **Side Quest Society**, tagline: "An Adventurers' Guild (We Got Distracted)". |
| Quest paths | Art Path (drawing/painting), Cooking Path (food/drink), Journey Path (hiking/exercise), Content Path (YouTube videos/tutorials from some of her favorite creators), plus assorted side quests (meditation, party interactions, winning a coop game, planning a date night, etc.). |
| Hand-over | She will not see the repo, page, or code before the gift is given on Christmas Eve or Christmas. |
| Special dates | Christmas (Dec 25): time-limited quest(s) plus special greeting. Birthday (Jan 10): secret quest unlocking that day plus special greeting. Not recurring annually for now. |
| Characters | Two receptionists who interact with each other (one bubbly, one sarcastic/deadpan with an on-the-nose name), plus Dolgrim the shop merchant. No additional characters for now. |
| Guild Master | Separate from the party in-world; only verifies quests. |
| Intro framing | The page opens on a sealed invitation letter from the Guild, which she opens before registration. |
| Pop-culture references | Favorites: Fruits Basket, The Apothecary Diaries, Fullmetal Alchemist: Brotherhood, My Love Story with Yamada-kun at Lv999, One Piece, Frieren. Do **not** reference (unfamiliar): Konosuba, Re:Zero, Attack on Titan, Chainsaw Man, Jujutsu Kaisen. Check any other specific reference with the developer before using. Humor: wholesome with some sarcasm. |
| Music | Mix of styles (tavern/folk, orchestral, lo-fi); no specific tracks chosen yet. |
| Reward types | Low end: short massages, small purchases. High end: larger gifts (e.g., nice bakeware for the food chain finale). |
| Points scale | Deliberately small numbers; scale up later only if needed (see 5.4 and 5.5). |
| Target phone | Android (Chrome). iOS Safari is a secondary check. |
| Defaults accepted | Expired quests vanish; quests can be abandoned; repeats skip accept and count toward Total Earned; shop uses Vault with Redeemed status and prereqs; public repo accepted (vague text for true surprises); no proof/journal entry; simple titles for chain completion and easter eggs; PWA included; no notifications; placeholder art plus asset checklist; export prompt before reset; English/local timezone; start at 0 points. |

---

## 2. Architecture Overview

A static single-page app. No backend, no build tooling, no dependencies required.

```
AG/
  index.html              # Single entry point, app shell
  css/
    base.css              # Reset, variables (colors, fonts, spacing), typography
    layout.css            # App shell, tab bar, safe-area handling
    components.css        # Cards, buttons, modals, dialog box, quest notices
    screens.css           # Screen-specific styling
    animations.css        # Stamp, confetti, page flip, shimmer, reduced-motion overrides
  js/
    main.js               # Boot, router registration, first-run flow
    router.js             # Hash router + screen transitions
    state.js              # Save/load, migrations, ledger, selectors
    quests.js             # Prereq evaluation, availability, repeat/expiry logic
    ranks.js              # Rank thresholds and lookup
    shop.js               # Purchases and redemption
    dialog.js             # Typewriter dialog engine, choices, portraits
    audio.js              # Music/SFX manager
    effects.js            # Confetti, stamp, screen shake, sparkles
    saveScroll.js         # Export/import encoding
    easter.js             # Konami code, logo taps, hidden triggers
    dev.js                # ?dev=1 debug panel
    screens/
      registration.js
      intro.js
      board.js
      active.js
      completed.js
      card.js
      shop.js
      questDetail.js
      settings.js
  data/
    quests.js             # Quest definitions (the file you edit most)
    shopItems.js          # Shop items
    dialogue.js           # Scripted dialogue (tutorial, rank-ups, quips)
    characters.js         # Receptionists, Guild Master, portraits
    ranks.js              # Rank ladder config
  assets/
    img/ (portraits, backgrounds, icons)
    audio/ (music, sfx)
    fonts/
  Documents/              # Design docs (not served as part of the app)
```

**[DECISION]** ES modules (`<script type="module">`) are used for clean separation. These do not load from `file://`, so local testing uses a tiny static server (`python -m http.server` or VS Code Live Server). GitHub Pages is unaffected.

**Relative URLs only** (`./js/main.js`, not `/js/main.js`) because the site lives under `/AG/`.

### Data flow

```mermaid
flowchart LR
  D[data/*.js definitions] --> L[Logic: quests, ranks, shop]
  S[(localStorage save)] <--> ST[state.js]
  ST --> L
  L --> UI[Screens]
  UI -->|actions: accept, turnIn, buy, repeat| ST
  ST -->|events| FX[Dialog / Effects / Audio]
```

Screens never mutate state directly. They dispatch actions into `state.js`, which updates the save, emits events (`questAccepted`, `questCompleted`, `rankUp`, `purchase`), and the dialog/effects/audio layers react to those events. This keeps the "fun" layer decoupled from the rules.

---

## 3. Application Flow

```mermaid
flowchart TD
  A[Page load] --> B{Save exists?}
  B -- No --> C[Registration]
  C --> D[Introduction tutorial]
  D --> E[Quest Board]
  B -- Yes --> F[Welcome back dialog]
  F --> E
  E <--> G[Active Quests]
  E <--> H[Completed Quests]
  E <--> I[Registration Card]
  E <--> J[Reward Shop]
  E --> K[Quest Detail]
  G --> K
  H --> K
  G -->|Turn In| L[Guild Master confirmation]
  L --> M[Quest complete + reward fanfare]
  M --> N{Rank up?}
  N -- Yes --> O[Rank-up ceremony]
  N -- No --> E
  O --> E
  M --> P{New quests unlocked?}
  P -- Yes --> Q[Receptionist announces new quests]
```

### Navigation
- Mobile: fixed bottom tab bar - **Board, Active, Completed, Card, Shop**. Settings via a gear icon in the header.
- Desktop: same layout constrained to a centered column (~480-720px) with decorative guild-hall background filling the sides, so the design is truly one layout.
- Hash routes: `#/board`, `#/active`, `#/completed`, `#/card`, `#/shop`, `#/quest/:id`, `#/settings`. Browser back works naturally on phones.

---

## 4. Screens (with priority)

### 4.1 Adventurer's Guild Registration (priority 2)
- **Opening letter:** before registration, a sealed invitation letter from the Guild fills the screen (wax seal, subtle paper texture). Tapping the seal breaks it with a SFX and animation, revealing a short invitation message; its "Accept the Invitation" button leads to the counter scene. The letter text is personalized in `dialogue.js` (written by the developer).
- Shown only when no valid save exists.
- Staged as a dialog scene with the receptionist behind a counter: greeting, then a "registration form" styled as a parchment ledger.
- Fields: **Adventurer Name** (required), **Party Name** (required), optional: Class, Avatar, Motto (see 4.8).
- Confirmation: user "signs" with a stamp/seal animation and a quill scratch SFX.
- Validation: trim, 1-24 chars, rendered via `textContent` only (never `innerHTML`) so user input cannot inject markup.
- Stored as `adventurer` in the save. The name and party name are interpolated into all later dialogue using tokens such as `{name}` and `{party}`.

### 4.2 Introduction / Tutorial (priority 3)
- Runs once after registration; replayable from Settings ("Ask the receptionist to explain again").
- Scripted dialog that *highlights real UI elements* (dimmed overlay with a spotlight cutout) as it explains each feature in order:
  1. Quest Board and how quests are displayed.
  2. Quest Details (open one together).
  3. Accepting a quest (a guided "practice accept" of a simple welcome quest).
  4. Active Quests and Turn In (explain Guild Master verification).
  5. Registration Card, Guild Points, and ranks.
  6. Reward Shop and the difference between Total Earned and Available points.
  7. Hidden quests tease ("Some requests only appear when the guild feels like it...").
- Includes a skip button after the first run.
- The tutorial concludes by issuing a first quest, "Your First Request", worth a small point amount, so the user immediately experiences accept, turn-in, and reward.

### 4.3 Quest Board (priority 1)
- Styled as a cork/wood board with pinned notes/papers, slightly rotated, with pins and torn edges. Layout is a responsive grid (1-2 columns on phone) with a fixed readable text size.
- Each note shows: title, category icon, difficulty rank badge (F-S), point value, and flags (NEW, TIME-LIMITED countdown, REPEATABLE).
- Only quests whose prereqs are met and which are not already accepted/completed appear (repeatables show only from Completed).
- Tap a note to open Quest Detail. "Accept" there removes it from the board with a pin-pluck/paper-rip animation and adds it to Active.
- Empty state: receptionist quip ("Nothing new today. Perhaps try the tavern?") with hint about unlocking via completed quests.
- "NEW" ribbon for quests unlocked since the last board visit (tracked via `seen` flag in save).

### 4.4 Active Quests (priority 1)
- List of accepted quests as "quest slips".
- Detail view includes full description, reward, and a **Turn In** button.
- Turn-in flow (honor system, Guild Master present):
  1. Receptionist dialog: "Ah, you're back! Have you completed *{quest}*?"
  2. Choice: "Yes!" / "Not yet..." (the latter returns with a teasing line).
  3. Receptionist: "Then the Guild Master must verify this personally." The screen shows a **Guild Master's Verification** panel: a wax seal that the Guild Master presses and holds (about 1.5 seconds) to approve. This is still honor-system (no secret) but is more fun than a plain button, and avoids accidental taps.
  4. On success: stamp animation "QUEST COMPLETE", confetti, coin SFX, points count up on screen, reward text revealed.
  5. Receptionist reacts, announces any newly unlocked quests and any rank-up.
- "Abandon quest" option returns it to the board (with a mild guild joke). **[PROPOSAL]**

### 4.5 Completed Quests (priority 1, not explicitly listed but required)
- Trophy/ledger-style list with completion date and times completed.
- **Repeat** button on quests that define repeat rewards (see 6.5).
- Tapping opens Quest Detail in read-only mode.

### 4.6 Registration Card (priority 1)
- Rendered as an adventurer license card (front/back flip on tap):
  - Front: name, party, rank emblem, **Total Earned** points, **Available** points, member-since date, class/avatar if chosen.
  - Back: stats - quests completed, current streak/chain progress, achievements/titles (if added), Guild Master signature.
- Rank progress bar to next rank.
- Metallic shimmer effect that changes per rank (copper, iron, bronze, silver, gold, mithril, adamantite - standard fantasy guild tiers).

### 4.7 Quest Detail (priority 1)
- Shared component with state-aware action area:
  - Board: **Accept Quest**
  - Active: **Turn In**, **Abandon**
  - Completed: **Repeat** (if repeatable), completion info
- Shows title, category, difficulty, description, reward description, point value, repeat reward if any, expiry timer, and "client" (a fun in-world quest giver name, optional).
- Prereq text is *not* shown for hidden quests (consistent with design), but after completion may show a "Chain" indicator.

### 4.8 Reward Shop (new; from "extra ideas")
- Shown as a guild merchant counter with a merchant character.
- Items cost **Available** points; purchases never reduce Total Earned or rank.
- Purchased items go into a **Vault** (inventory) tab. Because rewards are real-world, each purchased item has status: `Purchased` -> `Redeemed`. The Guild Master verification press-and-hold is also used to mark redemption.
- Items can have: cost, stock (limit per item), prereqs (same prereq model as quests), optional repeat purchase.
- Points available is always shown in the header of the shop alongside Total Earned.

### 4.9 Settings
- Music volume/mute, SFX volume/mute, text speed (slow/normal/instant), reduced motion toggle, replay tutorial, Save Scroll export/import, "Retire from the Guild" (reset, with double confirmation and a dramatic dialogue).

### 4.10 Low-priority cosmetic registration extras
- Class (Warrior, Mage, Rogue, Cleric, Ranger, "Unemployed Hero" joke class), avatar picker, and motto line. Stored and displayed on the card only. No game effect.

---

## 5. Data Model

### 5.1 Save file (`localStorage` key `ag.save`)

```js
{
  version: 1,
  createdAt: "2026-12-15T...",
  adventurer: { name, party, class, avatar, motto },
  flags: { introCompleted: true, seenQuestIds: [], easterEggs: [], ... },
  quests: {
    "food-01": {
      status: "active",        // "active" | "completed"; absence = not accepted
      acceptedAt: ISO,
      completions: [ISO, ...], // each completion timestamp; length = times completed
      lastRepeatAt: ISO | null
    }
  },
  ledger: [                    // append-only history of point changes
    { id, at: ISO, type: "earn" | "spend", amount, source: "quest:food-01" | "shop:cookbook" }
  ],
  purchases: [ { itemId, at, status: "purchased" | "redeemed", redeemedAt } ],
  settings: { musicVol, sfxVol, textSpeed, reducedMotion }
}
```

**[PROPOSAL]** Points are *derived* from the ledger instead of stored as counters:
- Total Earned = sum of all `earn` entries.
- Available = Total Earned - sum of `spend` entries.
- Benefits: no drift or double-counting bugs, easy audit/debug, and Total Earned can never decrease from a purchase.

Derived values (rank, available quests, unlocked chain state) are computed, never stored, except small UI flags like `seenQuestIds`.

### 5.2 Quest definition (`data/quests.js`)

```js
{
  id: "food-01",                   // unique, stable (save refers to this)
  title: "A Taste of the Unknown",
  category: "Gathering",           // Gathering | Hunting | Crafting | Escort | Exploration | Social | Relax | Special
  difficulty: "F",                 // F..S flavor rank (does not affect points by itself)
  path: "cooking",                 // art | cooking | journey | content | side (chain grouping and badges)
  client: "Tavern Keeper Borga",   // optional flavor
  description: "...",              // in-world flavor text + real-world instructions
  reward: {
    points: 25,
    description: "A cozy dessert of your choice from the Guild Master."
  },
  prereqs: {                       // both optional; if both present, BOTH must be met
    quests: ["intro-01"],          // all listed must be completed
    points: 50                     // minimum Total Earned
  },
  repeat: {                        // optional
    points: 10,                    // reward each time it is repeated
    description: "...",            // optional alternate reward text
    cooldownDays: 7,               // optional
    maxTimes: 5                    // optional
  },
  secret: false,                   // hidden quests (see 6.4)
  duration: { days: 7, enforce: true }, // optional; see 17.7 (daily-streak style quests)
  availableFrom: "2026-12-24",     // optional date gating
  expiresAt: "2026-12-31T23:59",   // optional; see 6.3
  tags: ["food"]
}
```

Notes:
- The design allows "up to two pre-reqs" - quests-completed and points. The `quests` prereq accepts an array (AND logic); this lets a final quest require both branches ("Completion of those two unlocks a final quest"). **[PROPOSAL]** Also support `anyOf` later if needed. Not needed initially.
- Chain completion rewards (the "significantly nicer" reward) are just normal quests with higher points and a better reward, gated by the chain's quests. A "Chain Complete" banner is shown by tagging quests with `chain: "food"`.

### 5.3 Shop item (`data/shopItems.js`)

```js
{ id, name, description, cost, icon, stock: 1, prereqs: { quests, points }, repeatable: false }
```

### 5.4 Rank ladder (`data/ranks.js`) **[PROPOSAL]**

| Rank | Title | Total Earned required |
|---|---|---|
| Copper | Novice Adventurer | 0 |
| Iron | Apprentice | 15 |
| Bronze | Journeyman | 40 |
| Silver | Veteran | 80 |
| Gold | Elite | 140 |
| Mithril | Legend | 205 |
| Adamantite | Hero of the Realm | 285 |

Thresholds are placeholders; they will be tuned against the final quest list so that the user ranks up at a satisfying pace (roughly every 4-6 quests early, further apart later). Ranks are purely points-based and independent of quest difficulty rank letters.

---

## 6. Core Logic

### 6.1 Availability rules (pure functions in `quests.js`)

```
isVisibleOnBoard(q) =
  not accepted/completed
  AND prereqs.quests all completed (at least once)
  AND totalEarned >= prereqs.points
  AND now >= availableFrom
  AND not expired
  AND (not secret OR secret trigger fired)
```

Quests that fail prereqs are never rendered or counted, including in empty-state messages (no spoilers). A `getUnlockedBy(completedQuestId)` helper diffs availability before/after a completion so the receptionist can announce exactly the newly unlocked quests.

### 6.2 State transitions
- `accept(id)`: validates visibility, sets status `active`.
- `turnIn(id)`: validates `active`, appends completion, appends ledger `earn` entry, sets status `completed`, emits `questCompleted` + possibly `rankUp`.
- `abandon(id)`: removes active status.
- `repeat(id)`: from Completed; validates cooldown/maxTimes; appends a repeat completion and ledger `earn` using `repeat.points`. **[PROPOSAL]** Repeat is a lighter flow: still requires Guild Master verification, but skips the accept step. It does *not* put the quest back on the board.
- All actions are idempotent against double-taps (guard on status).

### 6.3 Time-limited quests
- Client-side clock only; no server time is available. This means they can be bypassed by changing the device clock, which is acceptable for a gift.
- Two modes: fixed (`availableFrom`/`expiresAt`) and **[PROPOSAL]** relative (`timeLimitHours` after accept).
- Expired quests: removed from the board with a "missed it" line from the receptionist. See Open Question about whether expired quests come back.
- Countdown rendered on the quest note; updated every minute while visible.

### 6.4 Secret / hidden quests
- Different from normal prereq-hidden quests: they have no board slot until a *trigger* fires.
- Trigger types (data-driven): `date` (e.g., a birthday or holiday), `easter` (found an easter egg), `random` (small chance each visit once prereqs are met), `rank` (reaching a rank), `idle` (not opened the app for N days; "the guild sent a search party").
- When triggered, the receptionist interrupts with a dramatic "Special request just came in!" dialog.

### 6.5 Repeat completions
- Only quests with a `repeat` block show a **Repeat** button in Completed Quests.
- Repeat attempts are disabled during cooldown with a "Available again in 3 days" label.
- Completion history is tracked so the card/back shows "Completed 3 times".

### 6.6 Rank-ups
- After any earn event, compare rank before and after. If it changed, queue the ceremony after the quest-complete fanfare: darkened screen, glowing card morph, new rank emblem, fanfare, receptionist speech, optional guild-master "congratulations" text (a custom message that you author per rank in `dialogue.js`).

### 6.7 Save Scroll (export/import)
- Export: JSON -> `btoa` (UTF-8 safe) -> displayed as a "scroll" textarea with **Copy** and **Download .txt** buttons.
- Import: paste/upload, decode, validate schema + version, preview ("Adventurer Sam, Silver rank, 12 quests"), then confirm to overwrite.
- Not secure (anyone can edit it); this is accepted because it is a personal gift. A simple checksum guards against accidental corruption only.
- **Schema versioning**: `version` field plus a `migrate(save)` chain so future quest/field additions never break an existing player's save. Quest IDs are permanent: never reuse or renumber.
- Safe fallback: if the save fails validation on load, offer "Import Save Scroll" or start fresh rather than silently wiping.
- `localStorage` can throw (private browsing, storage full); wrap access and show a friendly "The guild archives are sealed" warning with an export prompt.

---

## 7. Dialog System

The backbone of the "fun" factor.

- **Script format** (`data/dialogue.js`): arrays of lines with speaker, expression, text, optional choices, and optional actions.

```js
tutorial_board: [
  { who: "mira", mood: "happy", text: "Welcome, {name} of {party}! This is the Quest Board!" },
  { who: "mira", mood: "wink", text: "Tap any request to read the details.", highlight: "#board" },
  { who: "mira", mood: "think", text: "Ready?", choices: [{ label: "Ready!", next: "..." }, { label: "Say that again?", next: "tutorial_board" }] }
]
```

- **Features**: typewriter text with variable speed and punctuation pauses; tap to complete line, tap again to advance; skip-all button; expression swapping (portrait changes); character "bounce" on emphasis; shake on shock; text tokens (`{name}`, `{party}`, `{points}`, `{quest}`); SFX blips per character (optional, short); a backlog is not needed initially.
- **Overlay modes**: bottom dialog box (visual-novel style) for story; modal "pop-up" for quick notices; toast for minor events.
- **Idle quips**: random lines from a pool when the user lingers on a screen or on first visit of the day. Pools are keyed by context (board, active, shop, rank) to stay relevant. Never repeats the same line twice in a row.
- **Contextual reactions**: different lines by quest category, first-time completions, long streaks, returning after absence, late-night visits, etc.

### Characters **[PROPOSAL, placeholders until you approve]**

| Character | Role | Personality |
|---|---|---|
| **Mira Brightdesk** | Guild Receptionist (bubbly) | Bubbly, overly professional until it slips; loves paperwork stamps; gets flustered when praised. Main tutorial guide. |
| **Paige Turner** (alternates: Clara Fication, Penny Ante, Rue Ledger) | Guild Receptionist (sarcastic) | Deadpan, on-the-nose name that she is tired of hearing about. Dry commentary, secretly invested in the adventurer's success. Banters with Mira, who ignores the sarcasm. |
| **Gruff old quartermaster "Dolgrim"** | Shop merchant | Grumbling, secretly generous; haggles theatrically. |
| **The Guild Master** | You | Appears mostly as a mysterious title, signature, and verification seal. Receptionists refer to you with nervous reverence ("The Guild Master is... very particular about quest reports"). |
| **Narrator** | System/tutorial hints | Dry and slightly sarcastic JRPG narrator voice. |

Pop-culture nods are kept as light winks (specific titles to be chosen from the recipient's favorites; avoid Konosuba and Re:Zero, which she has not seen), placed mostly in idle quips and quest flavor text, and never required to understand the app.

---

## 8. Visual and UX Design

### 8.1 Style direction (anime isekai guild hall)
- Warm lantern-lit wood and stone palette, parchment panels, brass/gold accents, rank-colored metals.
- Layered backgrounds with subtle parallax/drift (dust motes, drifting embers, flickering torch glow) via CSS animation and a few lightweight canvas particles.
- Anime-style portraits with 3-5 expressions per character (neutral, happy, surprised, flustered, smug).
- Fonts (free, Google Fonts or self-hosted to avoid external dependency): a fantasy display font for titles (e.g., Cinzel / MedievalSharp / Uncial Antiqua), a highly readable serif/sans for body text. Self-hosting is preferred so the page works offline and has no tracking.

### 8.2 Art sourcing **[PROPOSAL]**
1. **Phase 1:** CSS gradients/textures, inline SVG icons, emoji for category icons, and placeholder silhouettes for portraits so the entire app works without art.
2. **Phase 2:** swap in CC0/permissive assets (e.g., Kenney, OpenGameArt, game-icons.net CC BY) for icons, textures, and SFX. Track licenses in `assets/CREDITS.md`.
3. **Phase 3:** custom or generated portraits/backgrounds where they matter most (receptionist expressions, guild hall backdrop, rank emblems).

Asset slots use consistent file naming and a manifest in `characters.js`, so replacing an image never requires code changes.

### 8.3 Interaction and juice
- Quest accepted: pin plucked, note folds and flies into the Active tab icon (badge count increments).
- Quest complete: wax stamp slam, screen shake, coin shower, count-up of points.
- Rank-up: card glow, emblem transformation, fanfare.
- New quest unlocked: board notes "slap" onto the board one at a time.
- Haptics via `navigator.vibrate` on supported devices for stamp/confirm (optional).
- All animations respect `prefers-reduced-motion` and the in-app toggle.

### 8.4 Mobile-first details
- Use `dvh` units, safe-area insets (`env(safe-area-inset-*)`), min 44px tap targets, `touch-action` tuned for press-and-hold.
- Portrait orientation primary; landscape handled gracefully.
- `<meta name="viewport">`, theme-color, manifest so it can be added to the home screen. **[PROPOSAL]** Optional PWA (manifest + simple service worker) for an app-like fullscreen icon and offline play. See Open Questions.

### 8.5 Accessibility
- Sufficient color contrast on parchment text; keyboard navigable; semantic buttons; `aria-live` for dialog text; text speed/instant option; reduced motion; audio never autoplays.

---

## 9. Audio

- Manager in `audio.js` using HTMLAudio for music (looping, crossfade between "tavern" and "fanfare") and WebAudio or pooled `Audio` objects for SFX.
- Browsers block autoplay: audio starts only after the first user gesture. The registration screen's first tap ("Enter the Guild") starts music. A first-run prompt offers sound on/off.
- Mute/volume stored in settings.
- SFX list: UI tap, page flip, quill scratch, stamp, coin, pin pluck, door/bell chime (for arrival), fanfare, rank-up sting, secret-quest sting, shop bell, dialog blip.
- Music: 1-2 ambient tracks (tavern/guild hall) and a short victory jingle. Must use properly licensed (CC0/CC-BY) tracks, credited in `assets/CREDITS.md`. Keep files small (OGG/MP3, under ~2 MB per track) for mobile data.

---

## 10. Easter Eggs and Delight Extras
- Tap the guild logo 7 times -> receptionist gets annoyed -> unlocks a small secret quest or title.
- Konami code (swipe sequence on mobile: up, up, down, down, left, right, left, right, tap, tap) -> silly rain of effects and a hidden line.
- Returning on specific dates (birthday, anniversary, holidays) -> custom greeting and optional date-triggered secret quest.
- Returning after a long absence -> receptionist "I thought you'd been eaten by a slime."
- Late-night visit -> sleepy receptionist.
- Rapidly tapping Turn In without the Guild Master -> receptionist warns "Don't make me call the Guild Master."
- Tapping portraits triggers short reactions.
- "Achievements/titles" were not selected, but a lightweight version (titles shown on the card, earned from easter eggs and chain completion) costs little. See Open Questions.

---

## 11. Sample Quest Content (Draft, for iteration)

Points are placeholders. IDs are permanent.

### Chain A: "The Hearth and Home" (food theme)
```mermaid
flowchart TD
  F1[food-01 A Taste of the Unknown<br/>Order a new food to try] --> F3
  F2[food-02 Bake Bread for the Party<br/>Bake something to share] --> F3
  F1 --> F4
  F2 --> F4
  F3[food-03 Brew the Elixir<br/>Make a new drink to share] --> F5
  F4[food-04 Forge a New Recipe<br/>Choose and attempt a new dish together] --> F5
  F5[food-05 The Grand Feast<br/>Cook a full homemade dinner] --> R[Chain reward: cooking themed gift]
```
- Prereqs: `food-03` and `food-04` each require `food-01` AND `food-02`; `food-05` requires `food-03` AND `food-04`.
- **Chain reward:** a significantly nicer cooking-themed reward, defined on `food-05`.

### Other chain ideas **[PROPOSAL, for you to accept/replace]**
- **"Into the Wilds" (Exploration):** take a walk somewhere new -> visit a park/trail -> plan a day trip -> a full "dungeon expedition" (day trip).
- **"The Bard's Calling" (Social/Creative):** pick a "theme song" for the party -> write/describe a "party legend" -> make a playlist -> a mini karaoke night.
- **"Heroes of the Screen" (Games/Media):** pick a game, anime episode, or movie from the guild's "archives" and enjoy it together -> follow-up quests that unlock based on points.
- **"Rest at the Inn" (Relax/Self-care):** take a proper rest day -> spa/bath night -> breakfast in bed.
- **"Home Improvement Raid":** small cleaning/organizing tasks flavored as "dungeon clearing", with a reward from you.
- **Repeatable "Daily Chores"-style quests:** e.g., "Slay the Dishes" with a small repeat reward and cooldown.
- **Secret quests:** a date-triggered anniversary/birthday quest; an easter-egg-triggered silly quest; a random "Emergency Request: Snack Run!" quest.
- **Time-limited:** seasonal (holiday-themed) quests; "this weekend only" requests.
- **First quest (tutorial):** "Your First Request": a tiny task to learn the flow.

Target scale: 24-40 quests, with roughly 5-8 visible at any time, and ~3-4 repeatables.

### 11.1 Point scale and reward tiers **[PROPOSAL]**
Small numbers, scaled up only if needed.

| Quest size | Example | Points | Typical reward |
|---|---|---|---|
| Tutorial | Your First Request | 3 | Small token / praise |
| Easy | Order a new food to try | 3-5 | Short massage, small treat |
| Medium | Bake something to share | 8-12 | Larger treat, small purchase |
| Large | Brew a drink / forge a recipe | 15-20 | Nicer small gift |
| Chain finale | The Grand Feast | 30-40 | Big gift (e.g., nice bakeware) |
| Repeat | Slay the Dishes | 1-2 | Small perk |

Shop prices follow the same scale (a short massage around 5-8 Available points; a small purchase around 10-15), so most shop items are reachable with 1-3 quests and big items need saving up. With ~30 quests, lifetime points land around 300-400, which matches the rank thresholds in 5.4.

### Authoring helpers
- On load (and always in `?dev=1`), a validator checks: unique IDs, referenced prereq IDs exist, no circular prereqs, no quest permanently unreachable (e.g., needs more points than are obtainable), required fields present, dates valid. Errors are logged to the console and shown in the dev panel.
- A `?dev=1` debug panel: grant/remove points, force-complete or reset quests, unlock all, trigger a secret quest, jump to rank, simulate date/time, reset save. Hidden from normal use.

---

## 12. Security and Privacy Notes
- All user-entered text is inserted via `textContent` (no XSS). Imported Save Scrolls are schema-validated and never evaluated.
- No third-party scripts, analytics, or external requests at runtime (fonts/assets self-hosted). Set a restrictive `Content-Security-Policy` meta tag (`default-src 'self'`).
- The repo is public, so all quest text, rewards, and shop items are visible in source. Do not include secrets or surprises you want hidden; if a reward must stay a surprise, keep its description vague in the data (e.g., "A special reward awaits...") and reveal it in person. See Open Questions.
- `localStorage` is editable by the user (points can be cheated). Accepted given honor-system design.

---

## 13. Testing and Quality
- Pure logic modules (`quests.js`, `ranks.js`, `state.js` selectors, `saveScroll.js`) are written without DOM dependencies so they can be tested in Node with `node --test` (no build needed, no dependencies).
- Cases: prereq combinations, chain unlocks, secret triggers, cooldown/max repeats, expiry, ledger math (earned vs. available after purchases), rank boundaries, save migration, import validation, double-tap idempotence.
- Manual checklist: first-run flow, reload persistence at each step, clearing storage behavior, import/export round trip, iOS Safari and Android Chrome behavior (audio unlock, safe areas, press-and-hold), reduced-motion, low-end device performance.

---

## 14. Deployment
- GitHub Pages: Settings -> Pages -> deploy from `main` branch, root folder. `index.html` at repo root.
- Include `.nojekyll` at repo root to avoid Jekyll processing.
- Cache-busting: append a `?v=` query to asset references (or use a version constant) when updating, so the recipient receives updates reliably. If the PWA service worker is used, bump a cache version on release.
- Adding new quests later is a content-only commit (`data/quests.js`), and existing saves keep working because quest IDs are stable. New quests that are newly unlocked trigger a "New request posted!" notice on next visit.

---

## 15. Implementation Phases

| Phase | Deliverable | Notes |
|---|---|---|
| 0 | Repo scaffold, index.html shell, CSS variables/fonts, router, tab bar, placeholder screens | Deployable to Pages from the start |
| 1 | `state.js` (save/load/ledger/migration), quest logic, validator, sample data, unit tests | No fancy UI required to verify |
| 2 | Core screens at priority 1: Quest Board, Quest Detail, Active, Completed, Registration Card | Functional with placeholder styling |
| 3 | Registration + dialog engine + Introduction tutorial (priority 2 and 3) | Receptionist with placeholder art |
| 4 | Turn-in verification flow, stamp/confetti, rank ladder and rank-up ceremony | |
| 5 | Reward Shop, Vault, redemption, Available vs. Total Earned display | |
| 6 | Visual polish pass: board/card styling, animations, backgrounds, real art swap-in | |
| 7 | Audio: music, SFX, settings | |
| 8 | Secret quests, time-limited quests, idle quips, easter eggs | |
| 9 | Save Scroll export/import, settings, dev panel, PWA (if chosen) | |
| 10 | Content pass: final quest chains, dialogue writing, humor tuning, thresholds balancing, device testing | Humor tuned after base is functional |

### 15.1 Christmas MVP (ships first)

**In scope:**
- Scaffold, GitHub Pages deploy, mobile-first shell, tab bar, hash router.
- Sealed invitation letter, Registration, short tutorial (Mira, with Paige interjecting) using a basic typewriter dialog engine with placeholder portraits.
- State with ledger, localStorage persistence, quest logic (prereqs, accept, turn-in via press-and-hold Guild Master seal, abandon).
- Quest Board, Quest Detail, Active, Completed, Registration Card (Total Earned and Available shown, rank shown without a full ceremony).
- About 20-25 quests at launch: all four paths at 4-5 quests each (Cooking, Art, Journey, Content), a handful of side quests, and the Christmas quest `xmas-01`. The quest list is in 17.7 and supersedes 17.4. Quest writing is data-only work and can continue in parallel with building the framework.
- Basic Save Scroll export/import (safety net for Android data clearing) and the Christmas-day greeting.
- Quest data validator and `?dev=1` panel (needed to test quickly).
- A manual test pass on Android Chrome.

**Deferred to post-launch (content/feature updates; existing saves keep working):**
- Reward Shop and Vault, full rank-up ceremony, audio, easter eggs, idle quip pools, secret quest triggers other than the birthday, PWA, art swap-in.
- **Birthday (Jan 10) secret quest and greeting** must be shipped before Jan 10.

---

Note on priority numbers: the design doc rates Introduction (3) and Registration (2) as higher than the "1" screens. This plan treats lower number as *higher priority to build first* only for core functionality (Board, Active, Card, Detail), because the app is not testable without them, then layers registration and the tutorial. If the numbering was intended the other way (3 = highest), the phases can be reordered. See Open Questions.

---

## 16. Open Questions

Round 1 is resolved (answers recorded in section 1 and in italics below). Round 2 questions are in section 17.

Defaults I will use if you do not answer are given in *italics*.
Responses are in *italics*, but without "Default:".

**Quest and reward mechanics**
1. **Expired time-limited quests:** should they vanish permanently, or reappear later (e.g., yearly or after a delay)? *Default: vanish permanently, with a "missed" message.*
2. **Abandoning quests:** allow abandoning an active quest, returning it to the board? *Default: yes.*
3. **Repeat flow:** should a repeat go straight to Guild Master verification (skipping accept), and should repeats count toward Total Earned (and therefore rank)? *Default: yes to both.*
4. **Shop redemption:** should purchased items sit in a Vault awaiting redemption (press-and-hold by the Guild Master), or are shop rewards simply "tell me and I will do it" with no tracking? *Default: Vault with Redeemed status.*
5. **Should the shop have its own prereqs** (items unlocking by rank/points) or be always fully visible? *Default: same prereq model; some items locked behind rank.*
6. **Spoilers in public repo:** since the repo is public, the recipient could read `quests.js` and see every quest and reward. Is that acceptable? Options: (a) accept it; (b) keep quest text in a private/ignored file loaded from a gitignored location (not possible with Pages); (c) lightly obfuscate the data (deters casual peeking only); (d) make the repo private (GitHub Pages on private repos requires a paid plan). *Default: (a), with vague reward descriptions for true surprises.*
7. Are there **quests where a photo, note, or proof** from the user should be recorded (e.g., a text journal entry on completion)? Currently excluded; trivial to add as an optional "Adventurer's Log" line in the turn-in. *Default: no.*

**Experience and content**
8. **Receptionist:** are the proposed names/personalities (Mira, Dolgrim, narrator) fine, or would you like names inspired by something personal (a pet name, an inside joke, a favorite series)? Should the receptionist ever have a "rival" or a second recurring character (e.g., a sarcastic mage, a bard who writes songs about the party)? *Receptionists interacting with each other is fine, but let's keep it to that for now. Other characters can be added later if desired*
9. **Humor level:** my initial guess is light and wholesome with occasional fourth-wall/meta jokes and anime/game references. Want it sillier, more romantic, more sarcastic, or more epic? *initial guess is good and aligned; some sarcasm is appreciated*
10. **Specific references** to favorite series/games/books to sprinkle in (or avoid)? These are best kept to quest flavor and idle quips and not in assets (to avoid using copyrighted art). *Popular shows to avoid due to not having been seen include Konosuba and Re:zero.* 
11. **Special dates** (birthday, anniversary, holidays) for date-triggered greetings and secret quests? *Birthday and holidays, as the scope of this is currently only limited to those. Christmas is the only relevant holiday, and birthday is Jan 10* 
12. **Lightweight achievements/titles** (shown on the card; e.g., "Slime Slayer", "Master Chef" for chain completion). Not selected earlier; worth adding? *Default: simple titles for chain completion and easter eggs only.*
13. **Music taste:** tavern/folk, orchestral JRPG, chiptune, lo-fi fantasy? Any specific free tracks you already like? *music can be a mix. No currently identified tracks*

**Technical and delivery**
14. **PWA / "Add to Home Screen":** make it installable with offline support? *Default: yes, simple manifest and service worker added in Phase 9.*
15. **Notifications:** none planned (requires a backend and is intrusive). OK to skip? *Default: skip.*
16. **Art:** are you planning to provide or generate the anime-style portraits/backgrounds yourself, or should I plan on placeholders and a swap-in list of required assets (which I would generate as a checklist with sizes and filenames)? *Default: placeholders plus an asset checklist.*
17. **Build order:** confirm the interpretation of priority numbers (see note in section 15): is "1" the core, must-have functionality, with 2 and 3 being higher-polish? Or is 3 the highest priority? *Default: core screens first, then registration and tutorial.*
18. **Reset behavior:** should "Retire from the Guild" fully wipe progress, or archive it (e.g., prompt to export a Save Scroll first)? *Default: prompt to export, then wipe.*
19. **Language/locale and date format:** English only, local device time zone? *Default: yes.*
20. **Starting points:** should the user begin with a small amount (e.g., a "welcome bonus") or at 0? *Default: 0, with the tutorial quest as the first reward.*

---

## 17. Round 2: Resolutions, Drafts, and Remaining Questions

### 17.1 Resolved
- **Christmas quest(s):** become visible Dec 24 (hand-over may be Christmas Eve or Christmas) and stay available through Jan 10 (`availableFrom: 2026-12-24`, `expiresAt: 2027-01-10T23:59`). One gingerbread quest: create a scene using gingerbread cookies.
- **Birthday quest (Jan 10):** a secret, date-triggered quest that appears Jan 10 with no expiry. Purely fun, small reward. Goal of the season: let her earn gifts between Christmas and her birthday while celebrating both.
- **Quest text and rewards:** the developer provides real-world text and rewards; the framework and sample quests are drafted here.
- **Verification:** press-and-hold wax seal (about 1.5 s).
- **Receptionist art:** placeholder silhouettes/emoji for the MVP; real art swapped in later.
- **Workflow:** local testing with a simple server (VS Code Live Server), push to GitHub, Pages deploys from `main`.

### 17.2 Draft: guild name options **[PROPOSAL]** 
Pick one (or mix and match): 
1. **The Gilded Ladle Adventurers' Guild** (food-forward; fits the cooking chain)
2. **The Questionably Legitimate Adventurers' Guild** (sarcastic)
3. **Guild of Mildly Heroic Persons**
4. **The Adventurers' Guild (Official), Branch Office #3**
5. **The Totally Real Guild Hall** (on-the-nose)
6. **Hearthside Heroes' Guild** (warm, cozy)

**Anime and video game pun/joke names** (generic tropes, no unseen-media references):
7. **The Save Point Inn & Guild** (RPG save points; "your progress is saved here")
8. **Guild of the Fifth Wall** (breaks the fourth wall, then keeps going)
9. **The Respawn & Reception Guild**
10. **Level One Adventurers (Please Be Gentle)**
11. **Side Quest Society** (the main quest is always procrastinated)
12. **The Isekai Truck Insurance Guild** (nods to the "hit by a truck, reborn in another world" trope; "Coverage not guaranteed")
13. **NPC Collective Adventurers' Union** (everyone speaks in repeated lines until spoken to)
14. **The Protagonist Protection Agency**
15. **Plot Armor & Co.** (Adventurers' Guild)
16. **Fetch Quest Fellowship** (we do exactly what it says)
17. **The Final Boss Is Paperwork Guild**
18. **Critical Hit Heroes' Hall** (a little too proud of every roll)
19. **The Tutorial Island Guild** (everyone is level 1, forever)
20. **The Filler Arc Adventurers' Guild** (very important things happen here, eventually)
21. **Heroes Inc. Sidekick Division**
22. **The Tavern at the Start of Every Story**
23. **Gacha Pull Adventurers' Guild** (rank decided by luck, mostly)
24. **Inventory Full Guild** (cannot pick up more quests; carrying capacity issues)

**Names nodding to her favorite media (confirm before using):**
25. **The Straw Hat Quest Crew's Guild Annex** (One Piece; pirate crew energy; confirm tone is ok)
26. **Equivalent Exchange Adventurers' Guild** (Fullmetal Alchemist; "To gain something, complete a quest")
27. **The Frieren Memorial Hall of Slightly Late Heroes** (Frieren; "the hero party that finished a decade ago")
28. **The Apothecary & Adventurers' Guild** (Apothecary Diaries; rank-up potions as a gag)
29. **The Zodiac Banquet Guild** (Fruits Basket; the party is a very odd family)
30. **Lv999 Guild (Level Cap Exempt)** (Yamada-kun at Lv999)

*Let's go with Side Quest Society. Include a tagline. The tagline should include a reference about it being an Adventurers' Guild, since the name does not.*

Tagline ideas to pair with any name: "Where Heroes Go to File Forms," "Now Hiring: Protagonists," "Please Do Not Feed The Slimes," "Rank Up. Report Back. Repeat."

Town name options: Little Pottering, Nowheresville-on-Quest, Plainsburg, Hearthhollow. Guild motto ideas: "We Accept Most Quests," "Adventure Now, Paperwork Later," "Honor, Glory, and a Reasonable Pension."

### 17.3 Draft: Christmas/birthday seasonal quests **[PROPOSAL, subject to your quest text and rewards]**

| ID | Title | Idea | Window | Points |
|---|---|---|---|---|
| `xmas-01` | The Gingerbread Diorama Commission | Create a scene using gingerbread cookies | Dec 24 - Jan 10 | 8 |
| `bday-01` | Another Year of Adventuring (secret) | Appears Jan 10; celebration-themed quest with a small reward and a special receptionist cutscene (accepted as a starting point) | Jan 10 onward | 5 |

Dropped from the draft per your answer: `xmas-02`, `xmas-03`, `xmas-04`. They can return later as additional seasonal quests if wanted.

Special greetings: Dec 24/25 (Mira and Paige in festive hats, a "Winter Festival" banner on the board; plays on whichever of the two days she first opens the app) and Jan 10 (surprise party dialogue with the whole guild). Greeting dialogue and the birthday quest are shown once on that date, then stored in `flags` so they do not replay.

*For the christmas quest, let's go with creating a scene using gingerbread cookies. bday-01 is a good starting point.*

### 17.4 Draft: starter quest set for the MVP **[PROPOSAL]**

| ID | Title | Prereqs | Points |
|---|---|---|---|
| `intro-01` | Your First Request (tutorial) | none | 3 |
| `food-01` | A Taste of the Unknown (order a new food) | `intro-01` | 4 |
| `food-02` | Bread for the Party (bake something to share) | `intro-01` | 8 |
| `food-03` | The Elixir Brewer (new drink to share) | `food-01`, `food-02` | 15 |
| `food-04` | Forge a New Recipe (choose and attempt a new dish together) | `food-01`, `food-02` | 15 |
| `food-05` | The Grand Feast (full homemade dinner; reward: nice bakeware) | `food-03`, `food-04` | 35 |
| `rest-01` | A Night at the Inn (relaxing evening) | `intro-01` | 4 |
| `wild-01` | Scouting Goals (consistently take walks) | `intro-01` | 4 |
| `xmas-01` | The Gingerbread Diorama Commission (see 17.3) | date window | 8 |
*Good with above, assuming answer is 17.3 is used*

### 17.5 Remaining questions
Defaults apply if unanswered.

1. **Guild name:** which option from 17.2 (or a mix)? *Let's go with Side Quest Society. Include a tagline. The tagline should include a reference about it being an Adventurers' Guild, since the name does not.*
2. **Receptionist names:** are Mira Brightdesk and Paige Turner acceptable? *Default: yes.*
3. **Seasonal quest set:** which of 17.3 should be kept, and what real-world text/rewards do you want for `xmas-01` and the gingerbread follow-up? *answer given in section 17.3*
4. **Quest chains beyond food:** the starter set includes simple openers for rest and exploration. Do you want these in the MVP, and are there activities she especially enjoys that should become chains (movie nights, games, crafts, hiking, reading)? *Main chains currently planned: Art Path (drawing and painting related), Cooking Path (Food/drink related), Journey Path (Hiking and exercise related), and the Content Path (Quests based on youtube videos, tutorials, etc. with rewards based on some of her favorite content creators). Other side quests will include random activities such as meditation, various interactions with the party, winning a coop game, planning a date night, etc.*
5. **Christmas window vs. launch:** if you finish before Dec 25, should the board show only the tutorial and early quests until then (with seasonal quests appearing automatically on the 25th)? *Default: yes, since seasonal quests are date-gated. We should work on the assumption that the recipient will not see/look for the git repo, web page, or code before given the gift on either xmas or xmas eve.*
6. **Seasonal quest points and Available balance:** because the shop is deferred, completing quests grants rewards directly through the Guild Master, and the Available points counter is displayed but not yet spendable. Is that acceptable for launch? *Default: yes; the shop is added after launch.*
7. **Sample reward descriptions in public source:** since the repo is public, I will keep each reward text brief (for example, "Guild Master Reward: surprise treat") unless you decide detail is fine. *Default: vague for larger gifts, specific for small ones.*

### 17.6 Round 2b: Applied Answers and New Questions

**Applied**
- **Guild name:** Side Quest Society. Tagline candidates (each says it is an Adventurers' Guild):
  1. "Side Quest Society: The Adventurers' Guild That Never Gets To The Main Quest." **[default]**
  2. "Side Quest Society: Official Adventurers' Guild, Main Quest Pending."
  3. "Side Quest Society: An Adventurers' Guild (We Got Distracted)."
  4. "Side Quest Society: Adventurers' Guild, Now Accepting Detours."
  5. "Side Quest Society: Adventurers' Guild. Rank Up. Report Back. Repeat."
- **Seasonal quests:** only `xmas-01` (gingerbread scene) and `bday-01`; the quest table in 17.4 is updated accordingly.
- **Availability:** since the hand-over is Dec 24 or 25 and she has not seen the page before, seasonal quests unlock Dec 24. Greeting plays on first open on either day.
- **Quest paths:** the data schema gets a `path` field (`art`, `cooking`, `journey`, `content`, `side`) used for board badges and chain progress ("Cooking Path 2/5"). The current `category` field (Gathering, Hunting, etc.) remains as flavor.
- **Content Path quests** link out to videos/tutorials. Links are plain external links that open in a new tab (`rel="noopener noreferrer"`); nothing is embedded or loaded until she taps. This keeps the app free of third-party scripts.
- **Hand-over assumption:** because she has no earlier exposure, the app can be deployed and tested on her real phone only through the developer's device. No previews should be shared before the gift.

**New questions** (defaults apply if unanswered)
1. **Tagline:** which of the five above? *option 3.*
2. **MVP quests per path:** the plan's MVP has about 10 quests. Which should be in the first release? *All paths should be included, let's assume 4-5 quests per path/chain. Support for side quests should be available. Seems appropriate, given the guild name*
3. **Art Path:** what are the first 2-3 quests (e.g., sketch something from her day, paint a character from a favorite show, supplies as reward)? I can draft placeholders.
*Art path includes: Complete a tutorial/lesson on something not done before, create a landscape, create a fantasy cityscape, and create a trio of fantasy creatures (One land-based, one air-based, one sea-based).* 
4. **Content Path creators:** which creators/channels and what kind of reward (e.g., watch a video from a favorite, then try the craft/recipe/exercise)? Since links are public in the repo, are there any you would rather not name there? *Default: generic titles ("Watch a tutorial by a favorite creator") with the link and creator added by you later.* 
5. **Journey Path:** `wild-01` is currently "consistently take walks". How should consistency be measured with an honor-system app (e.g., repeat quest with a weekly cooldown, a 3-walk counter, or a single completion after a stated goal)? *A quest requiring that something is done each day for a set amount of time. This can be verified through the honor system, and only needs the one turn in.*
6. **Repeatable side quests:** should "win a coop game" and "meditation" be repeatable with small repeat rewards? *Default: yes, repeat reward 1 point, cooldown 1 day for meditation and none for coop game.*
7. **Date night quest:** this naturally ties to the party/Guild Master. Should it appear on the board from the start or unlock after a rank or points threshold? *unlock at bronze.*
8. **Delivery:** how will she receive the link (QR code in a card, message, hand it over on the phone)? This affects whether an "Add to Home Screen" tip is shown after registration (works on Android Chrome even without a full PWA). *Default: show a one-time tip after the tutorial.* *Will receive just the url, default should be fine unless issues are expected*
9. **Launch checklist date:** to be ready by Dec 24, should the MVP be deployed to Pages by Dec 22 for a real-phone test? *Default: yes.*

### 17.7 Round 2c: Applied Answers, Revised Quest List, and New Questions

**Applied**
- **Tagline:** "Side Quest Society: An Adventurers' Guild (We Got Distracted)."
- **MVP content:** all four paths with 4-5 quests each, plus side quests. Side quests are a first-class feature (their own board filter and badge).
- **Art Path:** tutorial/lesson on something new; landscape; fantasy cityscape; a trio of fantasy creatures (land, air, sea).
- **Journey Path timing:** one quest that requires doing something every day for a set number of days, verified on the honor system with a single turn-in. This adds an optional `duration` field (see below).
- **Repeatable side quests:** meditation (1 point repeat, 1-day cooldown) and win a coop game (1 point repeat, no cooldown).
- **Date night:** unlocks at Bronze (40 Total Earned).
- **Delivery:** she receives only the URL. The one-time "Add to Home Screen" tip appears after the tutorial. **[PROPOSAL]** Include a minimal web app manifest in the MVP (no service worker) so Android Chrome can offer a proper install prompt; the offline service worker still comes after launch.
- **Content Path:** creators are not named in the public repo for now; titles are generic with links/creators added later by the developer.
- **Real-phone test:** deploy to Pages by Dec 22 (default accepted).

**Schema addition for Journey-style quests**
```js
duration: { days: 7, enforce: true }   // optional; shown as "Do this daily for 7 days"
```
When `enforce` is true, the Turn In button on the active quest stays disabled until `acceptedAt + days` has passed, showing a countdown ("2 days remaining"). When `false`, the days are informational only and the honor system applies. A day counter on the Active card ("Day 3 of 7") makes the quest feel like a streak.

**Revised starter quest list (supersedes 17.4)** **[PROPOSAL; titles and points are placeholders]**

| ID | Path | Title / idea | Prereqs | Points |
|---|---|---|---|---|
| `intro-01` | side | Your First Request (tutorial) | none | 3 |
| `food-01` | cooking | A Taste of the Unknown (order a new food) | `intro-01` | 4 |
| `food-02` | cooking | Bread for the Party (bake something to share) | `intro-01` | 8 |
| `food-03` | cooking | The Elixir Brewer (new drink to share) | `food-01`, `food-02` | 15 |
| `food-04` | cooking | Forge a New Recipe (new dish together) | `food-01`, `food-02` | 15 |
| `food-05` | cooking | The Grand Feast (full homemade dinner; reward: nice bakeware) | `food-03`, `food-04` | 35 |
| `art-01` | art | The Apprentice's Lesson (complete a tutorial/lesson on something not done before) | `intro-01` | 5 |
| `art-02` | art | Sketchbook of the Day (draw something seen in the adventurer's day) | `art-01` | 6 |
| `art-03` | art | Vistas of the Realm (create a landscape) | `art-02` | 10 |
| `art-04` | art | Architect of Wonders (create a fantasy cityscape) | `art-02` | 10 |
| `art-05` | art | The Bestiary Trio (finale: create three fantasy creatures: land, air, sea) | `art-03`, `art-04` | 30 |
| `trek-01` | journey | The Daily Patrol (walk daily for 3 days; `duration` 3 days, `enforce: false`) | `intro-01` | 4 |
| `trek-02` | journey | Training Regimen (exercise for 3 days: squats, push-ups, planks, etc.; details by developer; `duration` 3 days, `enforce: false`) | `trek-01` | 6 |
| `trek-03` | journey | Cartographer's Dream (decide on hiking destinations for a future vacation) | `trek-02` | 10 |
| `trek-04` | journey | The Grand Expedition (finale: book or take the hike/day trip planned in `trek-03`; reward text by developer) | `trek-03` | 30 |
| `watch-01` | content | Comic Relief (share a funny moment/video with the party) | `intro-01` | 4 |
| `watch-02` to `watch-05` | content | Cross-path content quests; drafts in 17.8 | see 17.8 | 6-30 |
| `side-01` | side | Inner Peace Training (meditation; repeatable) | `intro-01` | 3 |
| `side-02` | side | The Co-op Trial (win a coop game with the party; repeatable) | `intro-01` | 4 |
| `side-03` | side | Plan the Rendezvous (plan a date night) | Bronze (40 Total Earned) | 8 |
| `xmas-01` | side (seasonal) | The Gingerbread Diorama Commission | date window | 8 |
| `bday-01` | side (secret) | Another Year of Adventuring | Jan 10 | 5 |

The total comes to 296 points across 31 quests if every quest is finished once, so Adamantite at 290 (see 5.4) is a near-completionist goal; repeatable quests add a little extra. I will adjust thresholds once the final points are known.

**New questions** (defaults apply if unanswered)
1. **Art Path ordering:** is the proposed shape (lesson first; landscape and cityscape unlocked together; creature trio needs both) ok, and what should the fifth/final art quest and its reward be? *Add a quest about drawing something seen in the adventurer's day after the lesson. It should then unlock the landscape and cityscape quests, with the finale creature trio being available after those two are complete.*
2. **Journey Path:** please describe quests `trek-03` to `trek-05`, or should I draft some (e.g., try a new trail, a themed "explorer's outing" such as a picnic hike, a long walk goal, a stretching/yoga streak)? Should the daily quest (`trek-02`) enforce the minimum days before Turn In? *Draft some for review in addition to the currently planned quests. Move the Daily Patrol quest to trek-01, and shorten duration to 3 days. enforce minimum: false. Currently planned quests: Completing some execise for 3 days (similar to walking, but other exercise such as squats, push ups, planks, etc. Details will be added by developer.), Decide on some hiking trip destinations for a future vacation. Need ideas for a finale to the quest chain as well as quests on the way there.*
3. **Content Path:** how many quests should it have and what should the rewards look like? Should later quests require trying something taught in the video (cook it, draw it, do the workout)? That would tie the paths together (for example, a content quest that unlocks after `food-01`, or requires an Art Path quest). *Default: 4 quests; the later ones require trying what the video taught; first quest has no cross-path prereqs; cross-path prereqs added only when you specify them.* *For the simple starter quest, let's go with something along the lines of sharing a funny moment with the party, and then proceed with the cross-path content*
4. **Side quest list:** besides the four above, which other side quests do you want at launch (e.g., a party interaction like a game of her choice, a "compliment the guild" quest, tidy the guild hall)? *Default: a total of 5-6 side quests, with extras drafted for your review.* *Side quests can include things that do not fit into paths, such as having an open conversation about something uncomfortable, or making time for a moment of intimacy.  Include ideas like this in the extras drafted for review*
5. **Early pacing:** with ~25 quests, only the intro and several first-tier quests appear at the start (about 5-6 visible after the tutorial). Is that the desired pacing, or should more quests be visible early so she has choices over the holiday week? *Default: as designed; 5-6 starters visible.*
6. **Quest text format:** you will provide the real-world text and rewards. Do you want to give me a spreadsheet-style list (title, description, reward, points, prereqs) that I convert into `quests.js`, or write them directly in the file? *Default: you provide a list in this document or in chat, and I convert them.*

### 17.8 Round 2d: Applied Answers, Drafts for Review, and New Questions

**Applied**
- **Art Path (final shape):** `art-01` lesson -> `art-02` draw something from her day -> `art-03` landscape and `art-04` cityscape (both unlocked by `art-02`) -> `art-05` creature trio finale (requires both `art-03` and `art-04`).
- **Journey Path:** `trek-01` is now the Daily Patrol (3 days, not enforced). `trek-02` is exercise for 3 days (squats, push-ups, planks, etc.; details from you; not enforced). `trek-03` is choosing hiking destinations for a future vacation. `trek-04` and `trek-05` are drafted below.
- **Content Path:** starts with a no-prereq quest (share a funny moment with the party), then cross-path quests.
- **Side quests:** may include heavier or more personal themes (open conversations, closeness) alongside the lighter ones.
- **Visible at the start:** after the tutorial, the board shows `food-01`, `food-02`, `art-01`, `trek-01`, `watch-01`, `side-01`, `side-02` (7 quests). That is slightly above the 5-6 default, but fits "side quests are supported" and gives her choices.
- **Quest text format:** default accepted; you provide the list and I convert it.

**Draft: Journey Path finish** **[PROPOSAL]**

| ID | Title | Idea | Prereqs | Points |
|---|---|---|---|---|
| `trek-04` | The Grand Expedition (finale) | Book or take the planned hike/day trip from `trek-03`, or a full-day outing; reward text by developer (e.g., new hiking gear or boots) | `trek-03` | 30 |

`The Trailhead Test Run` was dropped per your answer, so the Journey Path is now four quests (`trek-01` to `trek-04`).

Alternative quests that could fit in the chain: a "Packing List Ritual" (assemble a hiking kit together), "The Stretch of Legends" (a recovery/stretching quest after the test run), or "Vacation Vote" (pick one destination from the list as a pair).

**Draft: Content Path (cross-path)** **[PROPOSAL]**

| ID | Title | Idea | Prereqs | Points |
|---|---|---|---|---|
| `watch-01` | Comic Relief | Share a funny moment or video with the party | `intro-01` | 4 |
| `watch-02` | The Cook-Along | Follow a recipe video from a favorite creator and make it | `watch-01`, `food-01` | 8 |
| `watch-03` | The Draw-Along | Follow a drawing/painting tutorial from a favorite creator | `watch-01`, `art-01` | 8 |
| `watch-04` | The Move-Along | Follow a workout or stretching video from a creator | `watch-01`, `trek-01` | 8 |
| `watch-05` | The Creators' Council (finale) | Host a mini watch party with a favorite creator's content, with snacks of her choice | `watch-02`, `watch-03`, `watch-04` | 20 |

Creators are named later by you; titles and descriptions stay generic in the public repo until then.

**Draft: Additional side quests** **[PROPOSAL]**

| ID | Title | Idea | Unlock | Points |
|---|---|---|---|---|
| `side-04` | The Council of Honesty | Have an open, kind conversation about something that is hard to talk about, with no phones and no interruptions | Iron (15 Total Earned) | 8 |
| `side-05` | A Moment of Closeness | Set aside dedicated time for closeness together (cuddle, slow dance, whatever you both like), phones away | Iron (15 Total Earned) | 6 |
| `side-06` | Letters Between Party Members | Write a short note of appreciation to each other | `intro-01` | 4 |
| `side-07` | The Compliment Barrage | Give three sincere compliments to the party | `intro-01` | 3 |
| `side-08` | Tidying the Guild Hall | Clean or organize one area of the home together as a party | `intro-01` | 4 |
| `side-09` | The Shared Playlist | Build a shared playlist of songs (or add some new songs to an existing playlist) for the party | Bronze | 4 |
| `side-10` | Emergency Request: Snack Run (secret) | Random secret quest that appears with a dramatic receptionist alert | random after Iron | 3 |

Notes for the heavier quests (`side-04`, `side-05`):
- Descriptions in the public repo stay discreet and tasteful; in-app they are presented warmly and sincerely.
- In dialogue for these quests, **[PROPOSAL]** Paige drops the sarcasm and Mira stays gentle (no jokes at the expense of the topic).
- They are optional, and abandoning them carries no joke or penalty.

**New questions** (defaults apply if unanswered)
1. **Art Path:** are the points (5/6/10/10/30) fine, and what is the finale reward (e.g., art supplies, a nice sketchbook, a frame for her work)? *Default: points as proposed; reward text added by you.*
2. **Journey Path:** are `trek-04` and `trek-05` good, and what should the finale reward be (gear, boots, a booked trip)? *Skip current trek-04; reward text added by you.*
3. **Content Path:** do the cross-path prereqs and the finale work for you? Note that these quests unlock only after the linked paths progress, so Content Path will feel slower unless she works other paths too. *Default: as drafted.*
4. **Side quests:** which of `side-04` to `side-10` do you want to keep, edit, or drop? *Default: keep all seven for launch; `side-04` and `side-05` unlock at Iron.* *Updated above for the few changes desired, mostly going with default*
5. **Tone for heavier quests:** are the proposed tone and discretion choices OK? *Default: yes.*
6. **Quest count:** the list now has about 33 quests (four to five per path plus side quests), which is above the 20-25 estimate for launch. If time is tight before Dec 24, which should be cut or deferred? *Default: launch with everything that has real-world text from you; quests without text yet are held back and added after launch.*

### 17.9 Status and Next Steps

**Applied from round 2d**
- `trek-04` (Trailhead Test Run) is skipped; the Journey Path ends with The Grand Expedition as `trek-04`. Its reward text will be written by the developer.
- Art Path points stay at 5/6/10/10/30; reward text is by the developer.
- Content Path stays as drafted. `watch-04` no longer needs a favorite-creator reference.
- Side quests: `side-08` is "as a party"; `side-09` unlocks at Bronze and may add songs to an existing playlist; `side-04` and `side-05` unlock at Iron; heavier-quest tone choices accepted.
- Quest count default accepted: launch with every quest that has developer-written text; the rest are added after launch (content-only updates).

**All major design questions are now answered.** Remaining inputs are content, not design:
1. Developer-written quest text, rewards, and points for each quest (by Dec 21 so there is time for the Dec 22 real-phone test).
2. Greeting and invitation letter text (or approval to draft it for review).
3. Any reference you want to add to idle quips, checking each against her favorites (Fruits Basket, The Apothecary Diaries, Fullmetal Alchemist: Brotherhood, Yamada-kun at Lv999, One Piece, Frieren).
4. Birthday and Christmas greeting wording.

**Proposed implementation order (Christmas MVP, per 15.1):** scaffold and Pages deploy -> state/ledger and quest logic with tests -> Board, Detail, Active, Completed, Card -> registration with the invitation letter and tutorial -> turn-in seal and basic celebration effects -> quest data entry -> save export/import, dev panel, manifest, Android test.

 
