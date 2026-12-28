# Session Handoff (2026-12-28)

Read this first in a new session, then `BUILD_PLAN.md` (task board), `PROJECT_OVERVIEW.md` (scope + decisions log), `docs/contract-auto-habits.md` (auto-habits + password reset rules) and `AGENTS.md` (Next 16: read `node_modules/next/dist/docs/` before Next-specific code).

## Final Combined Branch (`feat/final`, 2026-12-28)
**Nothing from `feat/final` is on `main` yet.** `feat/final` combines the remaining feature/fix branches on top of `main`:
- **Habits glue & Arcade mobile fixes (`fix/habits-glue`):** `realHabitRepo.getCoachNote` now delegates to `src/server/coach/index.ts`, `recordActivity` computes and awards `HabitStageAward` stage-up XP inline (populating `stageUps`), and `src/features/arcade/shell/sound.ts` + `GameShell.tsx` harden mobile Web Audio unlocking and score saving.
- **Web Push notifications & PWA (`feat/push-pwa`):** `src/server/push/` (`config.ts`, `subscriptions.ts`, `send.ts`, `notifications.ts`), `POST`/`DELETE /api/push/subscribe`, `GET /api/cron/push-reminders` (`CRON_SECRET`-guarded, daily `0 13 * * *` in `vercel.json`), `PushRemindersSetting`, improved `InstallPrompt` (`beforeinstallprompt` + iOS hints), and `public/sw.js` push/click + static caching.
- **Skill Arcade `/games` (`fix/skill-arcade`):** `/games` hub + 5 mini-games (`Ticket Blitz`, `Fix the Reply`, `Calm the Meter`, `Tone Match`, `Streak Chest`), `Team Shift Goal` co-op progress, server-timed `GameRun` anti-cheat, `60 XP/day` shared cap, and atomic daily `Streak Chest` claim.
- **Submission docs (`docs/submission/`):** Report, Mermaid ER/DFD/Use-Case/Sequence diagrams, and viva notes updated to cover push notifications, PWA, Skill Arcade, habits glue, and Playwright E2E tests.
- **Playwright E2E suite & bug fix (`e2e/`, `playwright.config.ts`, `"test:e2e"`):** 14 browser E2E checks across Desktop (`1440x900`) and Phone (`390x844`) against `next start` with `DATA_SOURCE=mock AI_MODE=mock`, plus `/games` desktop/phone click-through screenshots in `D:/shiftly-wt/qa/shots/games-*.png`. Fixed `saveBuddyAction` (`src/server/profile/actions.ts`) so buddy updates work in `DATA_SOURCE=mock` instead of calling Postgres.
- **Not verified on `feat/final`:** Any run against a live Neon database (`DATA_SOURCE=real`, `pnpm test:db`, DB integration tests in `habits/repository.test.ts` and `leaderboard/ranking.test.ts`), live Groq/OpenRouter AI calls (`pnpm test:ai`), live Web Push delivery / Vercel cron with real VAPID keys, and physical mobile phone audio/touch feel.

## Where things stand
- Live: https://shiftly-two-kappa.vercel.app (auto-deploys from `main`; Vercel `adarz/shiftly`, region `sin1`, `DATA_SOURCE=real`). Repo: https://github.com/khushichouhan22/shiftly (now under Khushi's GitHub account; the old `adarzhpathade/shiftly` address redirects there, and Adarsh has push access but is not an admin).
- **Manager panel: done, desktop only, on `main`** (merged on Adarsh's request, 2026-12-24).
- **Employee app and login on desktop: done, live on `main`** (PR #7, merged 2026-12-25).
- **Arcade with three real games: done, live on `main`** (merged on Adarsh's request, 2026-12-25). The `GameRun` table is in the live database.
- **Admin panel: done, merged to `main` 2026-12-28** without a real-database browser test (see below).
- **PR #6 (Khushi's Skill Arcade, `feat/khushi-changes`)** was fixed on `fix/skill-arcade` and combined into `feat/final` (not on `main` yet).

## Admin panel (2026-12-28, branch `feat/admin-panel`, worktree `D:/shiftly-wt/base`)
`/admin`, desktop only: overview, users, teams, scenario editor, categories, badges. Assignments and team dashboards are links to `/manager`. No habit templates (deprecated table, nothing in `src/` reads it). No schema change.
- **Tested:** every screen on sample data; save actions against an in-memory Postgres (`D:/shiftly-wt/qa/`).
- **Not tested:** any browser run with `DATA_SOURCE=real`, including the new stale-session check (demoted or deleted users are signed out; it runs on every logged-in page). Test on a throwaway Neon branch before merging.
- **Seed warning:** rerunning `prisma/seed.ts` overwrites admin edits, resets demo passwords, and can leave two published scenarios in one level.
- **Employee assignments (branch `feat/employee-assignments`, merged to `main` 2026-12-28):** `/assignments` (phone and desktop), a Home card and a Training link. A task is done once the scenario is finished after it was assigned (same rule as the manager panel). Publishing a replacement scenario moves assignments that are not past due. Real-database path tested with mocked calls only.
- Now only published scenarios reach employees. Sample-data login uses the in-memory accounts and is refused when `VERCEL_ENV=production`.

## Arcade: three real games (2026-12-25)
The Training page has two categories: **Skills** (the text scenarios) and **Games** (`ArcadeShelf`, one card per game). `/arcade` shows scores and the team ranking, and is also opened from a card on Home. Built by three agy workers on a shared base, then tuned and polished by the main session. Separate from Khushi's Skill Arcade in PR #6 (`/games`).

| Game | What you do | Trains |
|---|---|---|
| Shift Rush | Drag customers to the right desk before they storm out; a boss at the end | Staying calm under pressure |
| Parcel Tower | Tap to drop swinging parcels dead centre and build into the sky | Focus and timing |
| Calm Cannon | Bubble shooter with moods: match three to calm them | Reading moods quickly |

- **Database:** `prisma/migrations/20261225064500_arcade_game_run` adds one table, `GameRun`. Without it the games still play, but scores are not saved.
- **Code:** rules in `src/features/arcade/<game>/logic.ts` (pure, tested), drawing in `draw.ts`, shared frame in `src/features/arcade/shell/`, art in `src/assets/arcade/`, stars and limits in `src/lib/arcade.ts`, saving in `src/server/arcade/`.
- **XP is decided by the server:** 2, 5, 10 or 15 by stars, at most 45 a day for all games together. It refuses scores that are impossible for the time played, and pays each run once.
- **Stars come from simulated players** (24 runs each): a beginner gets about one star, an average player two, a good player three.
- **Speed:** never render React on every frame. The time bar did, and it cost slow phones most of their frames. The countdown waits until all pictures are ready.
- **Next keeps a page you leave alive in the background.** A game must start fresh on every visit: `ArcadeGameScreen` gives it a new key when it is hidden. `D:/shiftly-wt/reopen.mjs <port> <games>` checks this on a production build.
- **Try without login (local only):** `/dev/arcade` (all art) and `/dev/arcade/<game>`.
- **Checked on the production build:** all three games logged in, in Chromium and in WebKit (the engine of Safari), at sizes from 360x640 to 1920x1080 and on a phone held sideways.
- **Not checked:** how the sound is heard, real phones, and saving on the live database (tested on an in-memory Postgres).
- Scripted players are in `D:/shiftly-wt/base/.agy-bots/` (not in git): `sim.ts` for difficulty, `cases.ts` for pause, resize and replay, `cost.ts` for speed. `D:/shiftly-wt/e2e.mjs` plays a run while logged in.

## Employee app and login on desktop (done, 2026-12-25)
Built by three agy workers (UA, UB, UC), reviewed and merged by the main session. Before and after: `docs/desktop-before-after.jpg`.

- **Phone (below 768px):** unchanged, compared pixel by pixel. The only difference is the loading skeleton of the level path and of the scenario and boss pages, which now match those pages.
- **Tablet (768 to 1023px):** one centred column, with the bottom tab bar.
- **Desktop (1024px and up):** 248px left sidebar (`src/components/ui/SideNav.tsx`, `src/app/(app)/AppSidebar.tsx`), pages up to 1280px wide in 2 or 3 columns. Login is a split screen; register, forgot password, intro and setup have two columns. The scenario player and the boss stay full screen, without the sidebar.
- Page frame for a new app page: `md:mx-auto md:w-full md:max-w-2xl lg:max-w-[1280px] lg:px-8 lg:pt-8 lg:pb-12` on `<main>`.
- Checked on sample data only, including first wins, an empty new account, the HIRED finish and a leaderboard with 0, 1 and 3 people. Not tried on the live database.

### Test tools on this PC, in `D:/shiftly-wt/` (drive E: is almost full, so worktrees live on D:)
| Path | What |
|---|---|
| `base/` | Integration worktree (branch `feat/arcade`). Holds the REAL `.env` (gitignored): never copy it to a worker |
| `ua/`, `ub/`, `uc/` | Worker worktrees with a FAKE `.env`; briefs in `.agy/briefs/` |
| `run.sh <worker> "<prompt>"`, `watch.sh ua ub uc` | Run or resume a worker (waits out network drops and the usage limit); watcher. Delete `<worker>.cid` and `<worker>.out.json` before a new job |
| `before/` | Phone and desktop baseline screenshots from before this work |
| `user-shots.mjs`, `state-shots.mjs`, `pdiff.py`, `flow.mjs`, `sheet.py` | Page shots, interactive states, phone pixel comparison, manager click-through, contact sheet |

- Run on sample data: `DATA_SOURCE=mock AI_MODE=mock pnpm exec next start -p 3211`. **`AI_MODE=mock` is required**, otherwise the boss uses the live database. Restart the server before each `state-shots.mjs` run, because it plays levels.
- Run `pnpm build` alone: it crashed once next to the tests.
- agy: all Gemini models share one 5-hour limit. Check with `agy usage`. When it runs out, wait for the reset; **Adarsh said not to use any other model.**

## Done this session (2026-12-24)
| Area | What |
|---|---|
| Manager panel (`/manager`) | Built on Khushi's `feat/manager-dashboard` by 3 agy workers. Desktop sidebar shell; team dashboard (KPIs, activity chart, skills, searchable and sortable team table); assignments page (assign, progress, remove); member detail with saved boss chats. A manager sees only their own team. Managers opening `/` go to `/manager` (`src/proxy.ts`) |
| Employee desktop | Shared sidebar on `main`; all pages on 2026-12-25 (see above) |

Checks: typecheck, lint, 438 tests and the build pass; the manager click-through passes on sample data; phone screenshots match the ones from before. Assigning and removing were NOT tried on the live database.

Earlier (2026-11-24): a 6-slide web presentation at `docs/presentation.html`. Later: `docs/poster.html`, `docs/poster.pdf`, `docs/poster-preview.png`, `docs/poster-assets/`. These are **still uncommitted** in Adarsh's main checkout: ask before committing them.

## Known gaps / next steps (in order)
1. **Arcade:** fix what Adarsh and friends find when they play it on the live site (sound and real phones were never checked).
2. **Employee assignments, Admin panel, Skill Arcade & Push:** built on `main` / `feat/final`, need live-database + real-VAPID browser verification on a throwaway Neon branch before pushing `feat/final` to `main`.
3. **Small remaining gap:** `evaluateBadgeRule` (`src/server/progress/award.ts`) still returns `false` for `"team_assignments"` (`TODO`).
4. Bugs from the user's own testing. **The user and friends test with their own accounts; don't do that test for them.**
5. Polish: daily boss limit on page load, offline attempt sync, real photos/3D renders (`design/ai-render-prompts.md`, `src/components/ui/game-object-sources.ts`).
6. Before submission: set `NEXT_PUBLIC_INTRO_ALWAYS` off; change demo passwords or close registration; fill `[TO FILL]` college metadata in `docs/submission/report.md`.

## How the user wants work done
- **agy workers build features, including UI, in parallel** (Adarsh, 2026-12-24). The main session orchestrates: brief, watch, review, merge. No Claude subagents unless asked. Short replies.
- Model: `gemini-4-hydrogen-high` only. `gemini-3.8-flash-high` no longer exists.
- agy exits with code 0 even when it fails: check `"status":"SUCCESS"` in its JSON output. Resume with `--conversation <id>`, never `-c` when several run.
- Manager and Admin panels are **desktop only** for now. The employee app must work on both phone and desktop.
- Look: Klubi-inspired (cream, lime, lavender, maroon, soft 3D objects, loose stickers, [bracket] words). The user rejected flat thick-outline cartoon styles. References are for the idea only.
- **Push to `main` only when Adarsh says so. Deploy only by `git push` to main, never `vercel deploy` from this PC** (a CLI deploy once baked the local `.env` into production; `.vercelignore` now blocks `.env*`).
- **Every change:** typecheck, lint, test, build; hex/rgb only in `src/styles/` + `src/assets/`; no `next/navigation`, server or data imports in `src/features/`; secret-scan the diff; confirm the Vercel status after pushing.
- `cn()` only joins strings. To override a class set by a kit component, use the important suffix (`lg:max-w-none!`).
- Real-DB tests can time out on a cold Neon: run with `--testTimeout 20000`.
- **Cost stays ₹0.** Never print `.env`. Secrets go via the Vercel dashboard or the user's own terminal.

## People
- **Khushi** (`khushichouhan22`): Antigravity app on her laptop. Works on feature branches and PRs. Briefs in `tasks/friend/`. She has twice added a "fall back to another user" shortcut: always check for it.
- **Mayur** (`mayur007y`): away. Briefs in `tasks/mayur/`.

## Accounts and services
- Demo logins (password `demo1234`): employee `aarohi@shiftly.demo`, manager `manager.a@shiftly.demo` (Support Team A), admin `admin@shiftly.demo` (don't share the admin login publicly).
- Neon `shiftly` (`lively-water-45253969`), Groq free plan, OpenRouter free backup, Gmail sender (`GMAIL_USER` / `GMAIL_APP_PASSWORD` in the local `.env` and on Vercel).
- Vercel env (names): DATABASE_URL, DIRECT_URL, AUTH_SECRET, GROQ_*, OPENROUTER_API_KEY, AI_BASE_URL, AI_CUSTOMER_MODEL, AI_JUDGE_MODEL, AI_MODE=real, NEXT_PUBLIC_INTRO_ALWAYS=1, GMAIL_USER, GMAIL_APP_PASSWORD, DATA_SOURCE=real.

## Open questions for the user
- Are the buddy names (Sunny, Ace, Bowie, Cappy, Nerdy, Royal) and the intro headlines confirmed?
- Show the demo-login helper on the live site? (Currently local only.)
- Are the "covers eyes" and "thumbs-up" buddy poses approved?
- Commit the presentation and poster files in `docs/`?
