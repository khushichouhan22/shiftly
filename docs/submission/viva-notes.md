# Viva Questions & Notes — Shiftly

Short, plain-English answers based directly on the Shiftly codebase (`prisma/schema.prisma`, `src/`, `package.json`, `PROJECT_OVERVIEW.md`, and `HANDOFF.md`).

---

### 1. What is Shiftly, and what problem does it solve?
Shiftly is a gamified Progressive Web App (PWA) for customer-service employee training and workplace habit building. Traditional training relies on passive lectures and documents without practice or follow-through. Shiftly combines interactive customer-service scenarios (including an AI live-call simulation), short arcade mini-games, and automatic habit tracking under one shared XP, badge, and leaderboard system.

### 2. Why did you choose Next.js App Router and TypeScript?
Next.js (`16.4.6`) lets us write both the frontend React UI (`React 19.3.0`) and the backend (Server Components, Server Actions, and API Route Handlers) in one TypeScript codebase. Strict TypeScript catches data contract mismatches between the UI and backend at compile time.

### 3. How does the `DATA_SOURCE=mock` vs `DATA_SOURCE=real` switch work?
In `src/data/index.ts`, repository interfaces (`src/data/repositories.ts`) are bound to either in-memory mock implementations (`src/data/mock/`) or real Prisma/PostgreSQL repositories (`src/server/`). This lets the app run, be tested, and be demonstrated without needing a live database connection (`DATA_SOURCE=mock AI_MODE=mock`). In production on Vercel, `VERCEL_ENV === "production"` blocks mock credential login in `src/server/auth/config.ts`.

### 4. Why do `src/features/` components never import `next/navigation`, `@/server/`, or `@/data/`?
This separation keeps screens pure and easy to test. Screens in `src/features/` receive data via props and trigger actions via callbacks passed down from App Router pages in `src/app/`. Only `src/app/` and `src/server/` talk to routing, auth, and databases.

### 5. What are the three user roles and how are routes protected?
The three roles in `prisma/schema.prisma` (`enum Role`) are `EMPLOYEE`, `MANAGER`, and `ADMIN`.
- Edge protection in `src/proxy.ts` checks the Auth.js JWT session, redirects unauthenticated visitors to `/welcome` or `/login`, blocks `/admin/*` for non-admins, blocks `/manager/*` for employees, and routes managers/admins visiting `/` to `/manager` or `/admin`.
- Server-side `getViewer()` (`src/server/auth/session.ts`) re-verifies the user's role and team in PostgreSQL in real mode on each request and redirects stale or deleted sessions to `/api/auth/clear-session`.

### 6. How do Guided Training Scenarios work?
Each of the 4 categories (`Handling Complaints`, `Customer Queries`, `Difficult Customers`, `Problem Solving`) has 4 guided scenarios (Levels 1–4) plus 1 AI Boss Level (Level 5). Guided scenarios can be multi-step (`ScenarioStep` -> `Choice` with `nextStepId`). Choices are rated `best`, `okay`, or `poor`, giving immediate feedback after each step. `GuidedScenario` strips ratings, points, and feedback before sending steps to the browser so users cannot inspect the right answer in client data.

### 7. How are stars, XP, and level locks calculated?
In `src/lib/gamification.ts` and `src/server/training/scoring.ts`:
- Stars: `>= 90%` gives 3 stars, `>= 60%` gives 2 stars, and completion below 60% gives 1 star.
- XP shares: 1 star = 50%, 2 stars = 75%, 3 stars = 100% of `xpReward`. Replays only pay the improvement over the previous best stars (`replayXp`). Today's Challenge (`sc-hc-3`) adds a `+25 XP` bonus once per day.
- Level formula: total XP to reach level $L$ is $250 \times (L - 1) \times L / 2$ (up to `MAX_LEVEL = 100`).
- Locks: Level 1 is always open; Levels 2–4 unlock after earning at least 1 star on the previous level; Level 5 (Boss) unlocks once Levels 1–4 all have at least 1 star.

### 8. How does the AI Boss Level work, and how do you guarantee zero AI cost?
Level 5 is a live chat (up to `MAX_BOSS_TURNS = 8` turns, max 400 characters per reply, 10 attempts per user per IST day) streamed over NDJSON via `POST /api/boss/[sessionId]/message`:
- **Primary provider (`src/server/boss/engine.ts`)**: Groq (`openai/gpt-oss-120b`) plays the angry customer and acts as a silent 5-rubric judge (empathy, ownership, clarity, solution, tone from 0–10) in one structured JSON call, with one JSON repair retry.
- **Backup provider**: OpenRouter (`baidu/ernie-5.5-flash-preview:free` for customer + `perplexity/pplx-decider-flash-v1.3:free` for judge).
- **Zero-cost & safety guards (`src/server/boss/guard.ts`)**: `assertAllowed` blocks non-free OpenRouter models (must end with `:free`) and unapproved Groq models; in-memory daily caps (`DAILY_GROQ_BUDGET = 800`, `DAILY_OPENROUTER_BUDGET = 300`) prevent quota overruns. Win/lose outcomes are enforced server-side from mood (`>= 80` won, `<= 5` lost, turn 8 `>= 60` won else lost).
- **Fallback**: If AI fails or budget runs out, the session switches to `FALLBACK` and lets the user play a Level 1 guided scenario instead.

### 9. Why are Habits "automatic" instead of manual check-ins?
Manual habit checklists add friction and get ignored. In Shiftly, users do not create or check in habits. Instead, the app logs real actions in `ActivityEvent` (`training_finished`, `boss_finished`, `daily_open`, `quest_completed`, `perfect_score`), and `detectHabits()` (`src/server/habits/analyzer.ts`) computes habits on read. A behaviour becomes a `forming` habit when it happens on at least 3 distinct IST days within a 14-day window, progresses to `building` (2 on-track weeks) and `solid` (4 on-track weeks and consistency `>= 0.8`), and fades after 14 inactive days. Stage-up XP (`5`, `15`, `40`) is awarded inline during `recordActivity` (`src/server/activity/repository.ts`) and guarded against double-payout by `HabitStageAward`, while `realHabitRepo.getCoachNote` delegates to `src/server/coach/index.ts`.

### 10. How do `/arcade` and `/games` (Skill Arcade) work and stop score cheating?
Shiftly has two game hubs:
- **Canvas Arcade (`/arcade`)** offers three HTML5 Canvas games (**Shift Rush**, **Parcel Tower**, **Calm Cannon**) with Web Audio sound effects (`src/features/arcade/shell/sound.ts`), `GameRun` server start timestamps, `SELECT ... FOR UPDATE` row locks, `checkRun` duration/score checks (`5–3,600s`), and a `45 XP/day` cap (`2/5/10/15` XP for `0/1/2/3` stars).
- **Skill Arcade (`/games`)** offers five fast interactive games (**Ticket Blitz**, **Fix the Reply**, **Calm the Meter**, **Tone Match**, and a daily **Streak Chest**) plus a **Team Shift Goal** co-op bar. Skill runs use `GameRun` (`5–3,600s`, `checkMiniGameRun` bounds, `SELECT ... FOR UPDATE`) with a shared `60 XP/day` cap, and *Streak Chest* uses an atomic `XpEvent` check (`streak-chest:<date>`) so it cannot be claimed twice in a race.

### 11. How does the Leaderboard work?
`src/server/leaderboard/ranking.ts` ranks only `EMPLOYEE` users (managers and admins are excluded) in either `team` or `company` scope and `weekly` (since Monday 00:00 `Asia/Kolkata`) or `all_time` period. Ties share the same rank (`1, 1, 3`) and break alphabetically by name. It shows the top 50 plus the viewer's own row and computes `rankChange` relative to yesterday (resetting to `0` on Monday).

### 12. How is the Forgot Password flow secured?
In `src/server/password-reset/repository.ts`, requesting a reset generates a cryptographic 6-digit code (`crypto.randomInt`), hashes it with `bcryptjs` (cost 10), sets a 15-minute expiry, and sends it via Gmail SMTP (`nodemailer`). Rate limits allow at most 3 requests per email per hour and 5 wrong guesses per code. Unknown emails insert a "ghost" row (`userId = null`, `usedAt` set) and use a dummy `bcrypt.compare` so attackers cannot tell whether an email is registered.

### 13. What database stack do you use and why?
We use PostgreSQL hosted on Neon (`@neondatabase/serverless` with `@prisma/adapter-neon` and Prisma `7.10.1`). Neon provides serverless Postgres with branching and a pooled connection (`DATABASE_URL`) plus a direct migration URL (`DIRECT_URL`). Note that `prisma/schema.prisma` still holds 3 deprecated tables (`Habit`, `HabitLog`, `HabitTemplate`) for backwards compatibility with the older live schema.

### 14. How do PWA offline support, Web Push notifications, and E2E testing work?
- **PWA & Offline:** `src/app/manifest.ts` serves the web app manifest, `src/components/pwa/InstallPrompt.tsx` handles `beforeinstallprompt` and iOS Add-to-Home-Screen guidance, and `public/sw.js` precaches `/offline`, `/manifest.webmanifest`, `/icons/*`, and `/_next/static/*` assets while keeping `/api/` and `_rsc` requests network-only.
- **Web Push (`src/server/push/`):** Users opt in on `/profile` (`POST /api/push/subscribe` stored in `PushSubscription`). `notifyNewAssignment` notifies team members immediately when a manager assigns a scenario, and `GET /api/cron/push-reminders` (protected by `CRON_SECRET`, scheduled daily in `vercel.json` at `0 13 * * *` / 18:30 IST) sends reminders for at-risk streaks or due-today/overdue assignments using `web-push` with VAPID keys. Dead `404`/`410` subscriptions are deleted automatically.
- **Playwright E2E (`e2e/`, `playwright.config.ts`):** `pnpm test:e2e` runs 14 automated browser tests against a production `next start` server (`DATA_SOURCE=mock AI_MODE=mock`) on both Desktop (`1440x900`) and Phone (`390x844`), covering all three role logins/gates, guided training + AI boss chat, manager->employee assignments, habits, leaderboard, profile, `/arcade`, `/games`, and admin CRUD.

### 15. What features are currently not built or not yet verified on live infrastructure?
Being transparent from the codebase and `HANDOFF.md`:
- **Offline data sync:** `/offline` and static asset caching work, but offline attempt/check-in queuing and background sync are not built.
- **Other unbuilt items:** The `team_assignments` badge rule returns `false` (`TODO` in `src/server/progress/award.ts`), Manager and Admin panels are desktop-only, there is no root `not-found.tsx`, `src/server/onboarding/actions.ts` only targets Postgres, and optional items (voice input, personalized recommendations, dark mode, PDF/CSV export) are not built.
- **Unverified on live infrastructure:** Live-DB browser runs (`DATA_SOURCE=real` for `/admin`, `/assignments`, `/games`), live AI calls (`pnpm test:ai`), live Web Push delivery + Vercel cron with real VAPID secrets, and physical phone Arcade audio/touch feel have not been executed yet.
