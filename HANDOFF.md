# Session Handoff (2026-12-24, evening)

Read this first in a new session, then `BUILD_PLAN.md` (task board), `PROJECT_OVERVIEW.md` (scope + decisions log), `docs/contract-auto-habits.md` (auto-habits + password reset rules) and `AGENTS.md` (Next 16: read `node_modules/next/dist/docs/` before Next-specific code).

## Where things stand
- Live: https://shiftly-two-kappa.vercel.app (auto-deploys from `main`; Vercel `adarz/shiftly`, region `sin1`, `DATA_SOURCE=real`). Repo: https://github.com/adarzhpathade/shiftly.
- **Manager panel: done, desktop only, on `main`** (merged on Adarsh's request, 2026-12-24).
- **Employee app and login on desktop: STARTED, not finished.** Only the shared sidebar is done. This is the next job, see below.
- **Admin panel: not started.**
- PR #6 (Khushi's Skill Arcade, `feat/khushi-changes`) is open and not merged.

## NEXT JOB: make login and the whole employee app work on desktop
Asked for by Adarsh on 2026-12-24: the login page and the user side must be responsive and work in a desktop view, built by **agy workers**. The phone view must stay exactly as it is.

**Done:** from 1024px (`lg`) the app has a fixed 248px left sidebar (`src/components/ui/SideNav.tsx`, `src/app/(app)/AppSidebar.tsx`, `AppSideNav.tsx`), and the bottom tab bar is hidden there. Below 1024px nothing changed.

**Not done:** every page itself. On desktop, home, habits, habit detail, login, register, forgot password, the scenario player and the boss are still a thin phone column; leaderboard, profile, badges, training and the level path stretch across the window.

**Why it stopped:** the agy account hit its shared 5-hour limit (all Gemini models share it) before any worker changed a file. It resets on 2026-12-24 at 14:08 UTC / 19:38 IST. The weekly limit had 61% left. Check with `agy usage`. **Adarsh said: do not use any other model.** Wait for the limit to reset.

**Everything is prepared on this PC in `D:/shiftly-wt/`** (drive E: is almost full, so worktrees live on D:):

| Path | What |
|---|---|
| `ua/`, `ub/`, `uc/` | Worker worktrees (branches `wip/user-ua`, `-ub`, `-uc`), dependencies installed, with a FAKE `.env` |
| `ua/.agy/briefs/` | `COMMON.md` (rules), `UA.md`, `UB.md`, `UC.md` (the tasks); today's screenshots in `.agy/shots/` |
| `run.sh <worker> "<prompt>"` | Runs or resumes a worker; waits out network drops and the usage limit |
| `watch.sh ua ub uc` | Watcher: stalls, errors, edits outside a worker's files, finish |
| `before/` | Phone (390px) and desktop baseline screenshots |
| `user-shots.mjs`, `state-shots.mjs`, `pdiff.py`, `flow.mjs`, `sheet.py` | Page shots, interactive states, phone pixel comparison, manager click-through, contact sheet |
| `base/` | Integration worktree (branch `feat/user-desktop`), holds the REAL `.env` (gitignored): never copy it to a worker |

The split: **UA** = login, register, forgot password, intro, setup, offline. **UB** = home, habits, leaderboard, profile, buddy sheet. **UC** = training, scenario player, boss, celebrations.

**Steps**
1. Start the three workers in the background, plus the watcher:
   `bash /d/shiftly-wt/run.sh ua "Read .agy/briefs/COMMON.md and .agy/briefs/UA.md and do the task exactly. Look at the screenshots in .agy/shots first."` (same for `ub` / `UB.md` and `uc` / `UC.md`), then `bash /d/shiftly-wt/watch.sh ua ub uc`.
2. Read each report and diff, commit on the `wip/user-*` branches, merge into `feat/user-desktop` in `base/`.
3. Typecheck, lint and all tests; then `pnpm build` **alone** (it crashed once when run next to the tests).
4. Start it on sample data: `DATA_SOURCE=mock AI_MODE=mock pnpm exec next start -p 3211`. **`AI_MODE=mock` is required**, otherwise the boss uses the live database. Restart the server before each `state-shots.mjs` run, because it plays levels.
5. `user-shots.mjs 3211 D:/shiftly-wt/after 390,768,1024,1440,1920` and `state-shots.mjs 3211 D:/shiftly-wt/after 390,1024,1440`, then `python pdiff.py before after 390`. Only tiny animation differences are fine (the welcome page's floating icon, the boss mood emoji, the leaderboard's last digits).
6. Look at the desktop shots at full size, send a fix round to the same workers, re-run `flow.mjs`, then ask Adarsh before pushing.

## Done this session (2026-12-24)
| Area | What |
|---|---|
| Manager panel (`/manager`) | Built on Khushi's `feat/manager-dashboard` by 3 agy workers. Desktop sidebar shell; team dashboard (KPIs, activity chart, skills, searchable and sortable team table); assignments page (assign, progress, remove); member detail with saved boss chats. A manager sees only their own team. Managers opening `/` go to `/manager` (`src/proxy.ts`) |
| Employee desktop | Shared sidebar only (see above) |

Checks on the pushed code: typecheck, lint, 436 tests and the build pass; the manager click-through passes on sample data; phone screenshots match the ones from before. Assigning and removing were NOT tried on the live database.

Earlier (2026-11-24): a 6-slide web presentation at `docs/presentation.html`. Later: `docs/poster.html`, `docs/poster.pdf`, `docs/poster-preview.png`, `docs/poster-assets/`. These are **still uncommitted** in Adarsh's main checkout: ask before committing them.

## Known gaps / next steps (in order)
1. **Employee app and login on desktop** (above).
2. **Employees cannot see their assignments** anywhere in the app yet, although managers can assign them.
3. **PR #6 (Skill Arcade)** needs fixes before merging: the XP amount comes from the browser and has no cap, the Streak Shield does nothing, and the chest can be claimed twice in a race. It also edits `AppTabBar`, `HomeScreen`, `CategoryList` and the training page, so expect conflicts with the desktop work.
4. **Admin panel** (desktop only): users and teams, scenario editor, badges, habit templates.
5. **Glue (small):**
   - `HabitRepository.getCoachNote` in `src/server/habits/repository.ts` still returns the rules fallback: make it delegate to `getCoachNote` from `@/server/coach`.
   - Stage-up XP is paid when the Habits page is read (`getOverview`), not when activity happens. `ActivityRecordResult.stageUps` is still empty (`TODO(habits)` in `src/server/activity/repository.ts`).
   - The auto-habits comment block in `src/data/index.ts` is stale.
6. Bugs from the user's own testing. **The user and friends test with their own accounts; don't do that test for them.**
7. Polish: daily boss limit on page load, push notifications, PWA offline + install, real photos/3D renders (`design/ai-render-prompts.md`, `src/components/ui/game-object-sources.ts`), Playwright e2e.
8. Before submission: set `NEXT_PUBLIC_INTRO_ALWAYS` off; change demo passwords or close registration; fill `docs/` (the presentation is drafted; report, ER/DFD/use case diagrams and viva notes remain).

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
