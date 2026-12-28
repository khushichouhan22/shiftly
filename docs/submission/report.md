# Project Report: Shiftly — Interactive Customer & Employee Training and Habit Development Platform

| Field | Value |
|---|---|
| **Project Title** | Shiftly: Interactive Customer & Employee Training and Habit Development Platform |
| **Project Type** | College Minor Project |
| **College / Institute** | `[TO FILL]` |
| **Department** | `[TO FILL]` |
| **Degree / Semester** | `[TO FILL]` |
| **Team Members** | Adarsh Pathade (`[TO FILL: Roll No.]`), Khushi Chouhan (`[TO FILL: Roll No.]`), `[TO FILL: Additional Member / Details]` |
| **Project Guide** | `[TO FILL]` |
| **Academic Year** | `[TO FILL]` |
| **Repository** | `https://github.com/khushichouhan22/shiftly` |
| **Live Deployment** | `https://shiftly-two-kappa.vercel.app` |

---

## Abstract

Most workplace customer-service training depends on static documents, slide decks, and one-off lectures. Employees rarely get safe, realistic practice before handling live customers, and managers lack visibility into whether training turns into consistent daily habits. **Shiftly** addresses this gap as a gamified, mobile-first Progressive Web App (PWA) built with Next.js (`16.4.6`), React (`19.3.0`), TypeScript, Tailwind CSS (`4.3.3`), Prisma (`7.10.1`), and PostgreSQL (Neon).

The platform unifies three practice experiences under one shared gamification layer (XP, quadratic levels, daily quests, streaks, badges, and weekly leaderboards):
1. **Guided Training Scenarios:** 16 multi-choice, single- and multi-step scenarios across 4 customer-service categories (*Handling Complaints*, *Customer Queries*, *Difficult Customers*, and *Problem Solving*), providing immediate rating (`Best` / `Okay` / `Poor`) and coaching feedback.
2. **AI Boss Live Call (Level 5):** A streaming roleplay simulation where a free-tier LLM acts simultaneously as an upset customer persona and a silent 5-rubric evaluator (`empathy`, `ownership`, `clarity`, `solution`, `tone`), with server-enforced win/loss mood mechanics and automatic fallback to guided mode.
3. **Automatic Habit Detection, Arcade & Skill Arcade:** Rather than asking users to manually create and check off habits, Shiftly logs real platform actions (`ActivityEvent`) and discovers repeating habits on read—tracking stages (`forming`, `building`, `solid`), 84-day heatmaps, behavioural insights, and a weekly coach note—alongside three Canvas mini-games in `/arcade` (*Shift Rush*, *Parcel Tower*, *Calm Cannon*) and five quick skill mini-games in `/games` (*Ticket Blitz*, *Fix the Reply*, *Calm the Meter*, *Tone Match*, and *Streak Chest*).

Separate desktop-only **Manager** (`/manager`) and **Admin** (`/admin`) panels provide team KPIs, assignment tracking, saved AI boss chat inspection, and full user/team/content management, while an installable **PWA shell** and **Web Push** reminders (`/api/push/subscribe`, `/api/cron/push-reminders`) notify employees of new assignments and at-risk streaks.

---

## 1. Problem Statement

Customer-facing staff face high-pressure complaints, policy questions, and difficult callers every day, yet conventional onboarding suffers from three recurring problems:
1. **Theory without practice:** Lectures and SOP PDFs do not train employees how to react word-by-word under emotional pressure.
2. **No habit follow-through:** Even when employees complete a course, manual habit trackers require extra daily effort and are quickly abandoned, so positive workplace behaviours do not stick.
3. **Low manager visibility:** Trainers and team leads cannot easily identify which skill categories are weakest, which employees are inactive, or how trainees handle open-ended customer conversations.

---

## 2. Objectives

1. Provide realistic, low-risk customer-service practice through **guided branching scenarios** with immediate step-by-step feedback (`src/features/training/`, `src/server/training/`).
2. Simulate live, unscripted customer escalations through an **AI Boss Level** with structured rubric scoring, mood tracking, streaming replies, and zero API cost (`src/server/boss/`).
3. Replace manual habit checklists with **automatic habit discovery** computed from real user activity, complete with streaks, consistency scores, heatmaps, and behavioural insights (`src/server/habits/analyzer.ts`).
4. Sustain engagement using a unified **gamification engine** (XP, quadratic levels, 3 daily quests, badges, celebrations, weekly team/company leaderboards, 3 Canvas arcade games, and 5 Skill Arcade mini-games).
5. Equip **managers and administrators** with dedicated desktop dashboards for team analytics, training assignments, saved boss-chat reviews, and content/user management (`src/app/manager/`, `src/app/admin/`).
6. Deliver an installable **Progressive Web App (PWA)** supporting phone and desktop layouts for employees, an offline fallback page (`src/app/manifest.ts`, `public/sw.js`), and opt-in **Web Push** assignment & daily streak reminders (`src/server/push/`).

---

## 3. Scope

### 3.1 In Scope (Implemented in Codebase)
- **Three Role-Based Portals:**
  - **Employee App** (mobile-first and responsive desktop up to `1280px` with bottom tab bar on phone/tablet and `248px` sidebar on desktop): `/`, `/training`, `/training/[category]`, `/training/[category]/[level]`, `/training/[category]/boss`, `/habits`, `/habits/[key]`, `/arcade`, `/arcade/[game]`, `/games`, `/games/[game]`, `/assignments`, `/leaderboard`, `/profile`, `/profile/badges`.
  - **Manager Panel** (desktop-only): `/manager`, `/manager/assignments`, `/manager/members/[id]`.
  - **Admin Panel** (desktop-only): `/admin`, `/admin/users`, `/admin/teams`, `/admin/scenarios`, `/admin/scenarios/[id]`, `/admin/categories`, `/admin/badges`.
- **Authentication & Onboarding:** `/welcome`, `/login`, `/register` (employee ID card UI), `/setup` (buddy avatar selection), `/forgot-password` (6-digit email OTP via Gmail SMTP).
- **Dual Data Mode:** `DATA_SOURCE=mock` (in-memory fixtures for offline development/testing) and `DATA_SOURCE=real` (Neon PostgreSQL via Prisma), plus `AI_MODE=mock|real`.
- **PWA & Web Push:** Web app manifest (`src/app/manifest.ts`), dynamically generated app icons (`/icons/[name]`), global `beforeinstallprompt` + iOS install prompt (`src/components/pwa/InstallPrompt.tsx`), service worker precaching `/offline` and static assets (`public/sw.js`), and VAPID Web Push subscriptions + daily reminder cron (`src/server/push/`, `/api/push/subscribe`, `/api/cron/push-reminders`).

### 3.2 Explicitly Out of Scope / Not Built
- Offline check-in or attempt queuing/sync (offline mode serves `/offline` and cached static assets only).
- Voice-to-text input in the Boss Level, personalised AI scenario recommendations, dark mode, and PDF/CSV report exports (listed as optional/future in `PROJECT_OVERVIEW.md` Section 5.8).
- Multi-company / multi-tenant isolation (all teams belong to one company instance).

---

## 4. System Modules

| Module | Primary Code Locations | Responsibilities |
|---|---|---|
| **Authentication, Onboarding & Password Reset** | `src/server/auth/`, `src/server/onboarding/`, `src/server/password-reset/`, `src/features/auth/`, `src/features/onboarding/`, `src/proxy.ts` | Credentials login via Auth.js v5 (JWT), employee self-registration, buddy setup (`onboardedAt`), stale-session detection, and rate-limited 6-digit email password reset. |
| **Employee Home & Assignments** | `src/features/home/`, `src/features/assignments/`, `src/server/home/`, `src/server/assignments/` | Displays active streak, XP progress, Today's Challenge (`sc-hc-3`), automatic habit strip, 3 daily quests, continue-training prompt, arcade teaser, and manager-assigned scenarios (`/assignments`). |
| **Guided Training Engine** | `src/features/training/`, `src/server/training/` | 4 categories × 4 guided scenarios (16 total). Supports multi-step branching (`nextStepId`), client-safe hiding of answer ratings before submission, immediate step feedback, star calculation, and replay XP delta. |
| **AI Boss Level** | `src/features/boss/`, `src/server/boss/`, `src/app/api/boss/[sessionId]/message/route.ts` | Level 5 live chat against 4 category boss personas. Streams NDJSON tokens, evaluates 5 rubric dimensions (`0–10`), updates mood (`0–100`), enforces daily limits (`10/day`) and turn limits (`8 turns`), and falls back to guided Level 1 on failure. |
| **Automatic Habits & Coach Note** | `src/features/habits/`, `src/server/habits/`, `src/server/activity/`, `src/server/coach/` | Logs `ActivityEvent` rows automatically (`daily_open`, `training_finished`, `boss_finished`, `quest_completed`, `perfect_score`), awards stage-up XP inline (`HabitStageAward`), computes detected habits on read (`forming`/`building`/`solid`), generates 84-day heatmaps and 4 insights, and delegates weekly 3-line coach notes to `src/server/coach/`. |
| **Gamification & Celebrations** | `src/lib/gamification.ts`, `src/lib/celebrations.ts`, `src/server/progress/`, `src/features/celebrations/` | Quadratic level curve, atomic XP transactions (`XpEvent`), 3 daily quests (`DailyQuest`), badge rule evaluation (`Badge`/`UserBadge`), IST day streak tracking, and full-screen celebration overlays. |
| **Arcade Mini-Games (`/arcade`)** | `src/features/arcade/`, `src/server/arcade/`, `src/lib/arcade.ts`, `src/assets/arcade/` | 3 HTML5 Canvas games (*Shift Rush*, *Parcel Tower*, *Calm Cannon*) with shared HUD/loop shell, Web Audio sound effects with mobile unlock handling, server-timed run validation (`GameRun`), `45 XP/day` cap, and weekly team high-score boards. |
| **Skill Arcade (`/games`)** | `src/features/games/`, `src/server/games/`, `src/lib/games.ts`, `src/app/(app)/games/` | 5 fast skill games (*Ticket Blitz*, *Fix the Reply*, *Calm the Meter*, *Tone Match*, *Streak Chest*) plus a `Team Shift Goal` co-op weekly XP card, server-timed run validation, `60 XP/day` shared cap, and atomic daily chest claim. |
| **Leaderboard** | `src/features/leaderboard/`, `src/server/leaderboard/`, `src/server/leaderboard-ui/` | Weekly (IST Monday reset) and All-time XP rankings across `Team` and `Company` scopes (`EMPLOYEE` role only), top-3 podium, competition ranking (`1, 1, 3`), and rank change vs. yesterday. |
| **Manager Panel (Desktop)** | `src/features/manager/`, `src/server/manager/`, `src/app/manager/` | Team KPIs, 14-day activity/XP trend, category mastery & weakest-skill highlight, searchable/sortable member table, scenario assignment CRUD, and member detail view with saved AI boss transcripts. |
| **Admin Panel (Desktop)** | `src/features/admin/`, `src/server/admin/`, `src/app/admin/` | System overview, user CRUD & role/password management, team CRUD & manager assignment, full scenario step/choice graph editor with publish controls, category editing, and badge management. |
| **PWA, Web Push & Design System** | `src/app/manifest.ts`, `public/sw.js`, `src/components/pwa/`, `src/server/push/`, `src/app/api/push/`, `src/app/api/cron/`, `src/styles/tokens.css`, `src/assets/` | Install prompt (`beforeinstallprompt` + iOS hint), service worker caching + push/notification click handlers, VAPID Web Push subscriptions & daily reminder cron, Klubi-inspired tokenised design system, custom sticker buddy poses, and 3D object art. |

---

## 5. System Architecture

Shiftly follows a layered **Next.js App Router** architecture with strict feature isolation:

1. **Presentation Layer (`src/features/` & `src/components/ui/`):** Pure React client/server UI components styled with Tailwind CSS tokens from `src/styles/tokens.css`. By project rule, files in `src/features/` never import `next/navigation`, `@/server/*`, or `@/data/*`; they receive view models via props and emit actions via callbacks.
2. **Routing & Edge Gate (`src/app/` & `src/proxy.ts`):**
   - `src/proxy.ts` runs Auth.js session checks on matched routes, handles `/welcome` onboarding cookie redirection, enforces role boundaries (`/admin` for `ADMIN`, `/manager` for `MANAGER`/`ADMIN`), and keeps `/dev/*` routes disabled in production.
   - App Router `page.tsx` files perform server-side data loading inside `<Suspense>` boundaries (`cacheComponents: true` in `next.config.ts`) and pass props and Server Actions into feature screens.
3. **Data Contract Switch (`src/data/index.ts` & `src/data/repositories.ts`):** Exports typed repository interfaces (`HomeRepository`, `TrainingRepository`, `BossRepository`, `HabitRepository`, `ActivityRepository`, `PasswordResetRepository`, `GamificationRepository`, `LeaderboardRepository`). Depending on `DATA_SOURCE` (`mock` vs `real`) and `AI_MODE` (`mock` vs `real`), it binds either in-memory mock fixtures or Prisma-backed server modules.
4. **Domain & Server Services (`src/lib/` & `src/server/`):**
   - `src/lib/` contains pure, framework-free rules shared by frontend and backend (level math, habit thresholds, arcade validation, manager analytics, IST timezone helpers).
   - `src/server/` (`server-only`) implements database transactions via Prisma (`src/server/db.ts` using `@prisma/adapter-neon`), password hashing, email delivery, and AI orchestration.
5. **External Services:**
   - **Neon PostgreSQL:** Serverless Postgres accessed via pooled `DATABASE_URL` at runtime and `DIRECT_URL` for Prisma migrations.
   - **Groq & OpenRouter APIs:** OpenAI-compatible `/chat/completions` endpoints used by the Boss Level and Coach Note AI chain.
   - **Gmail SMTP:** Used by `nodemailer` for 6-digit password reset codes.

---

## 6. Tech Stack

All package versions below are verified from `package.json` and configuration files:

| Layer | Technology / Package | Version / Detail | Purpose |
|---|---|---|---|
| **Runtime & Package Manager** | Node.js, pnpm | Node `24.x`, `pnpm@12.14.0` | JavaScript runtime and workspace package management |
| **Framework** | Next.js (App Router, Turbopack), React | `next` `16.4.6`, `react` `19.3.0`, `react-dom` `19.3.0` | Full-stack SSR, Server Components, Server Actions, Route Handlers |
| **Language** | TypeScript | `typescript` `^5` (`strict`) | End-to-end type safety |
| **Styling & Motion** | Tailwind CSS, Motion | `tailwindcss` `4.3.3`, `@tailwindcss/turbopack` `4.3.3`, `motion` `^14.14.0` | Token-based styling (`src/styles/tokens.css`) and spring animations |
| **Validation** | Zod | `zod` `^4.6.7` | Form, action, and AI JSON output schema validation |
| **Authentication** | Auth.js (NextAuth), bcryptjs | `next-auth` `5.0.0-beta.32`, `bcryptjs` `^3.0.3` | JWT role-based sessions and cost-10 password/OTP hashing |
| **Database & ORM** | PostgreSQL (Neon), Prisma | `prisma` `7.10.1`, `@prisma/client` `7.10.1`, `@prisma/adapter-neon` `7.10.1`, `@neondatabase/serverless` `^1.2.1`, `ws` `^8.23.0` | Relational storage, WebSocket serverless pooling, migrations, and seeding |
| **Email** | Nodemailer | `nodemailer` `^10.6.1` | Gmail SMTP transport for password reset OTPs |
| **AI Providers** | Groq (primary), OpenRouter (backup) | `openai/gpt-oss-120b` (Groq), `baidu/ernie-5.5-flash-preview:free` & `perplexity/pplx-decider-flash-v1.3:free` (OpenRouter) | Free-tier Boss Level roleplay/evaluation and Coach Note generation |
| **PWA & Web Push** | Web App Manifest, Service Worker, `web-push` | `src/app/manifest.ts`, `public/sw.js`, `web-push` `^4.0.0` | Installability, `/offline` + static asset caching, VAPID push notifications, and daily Vercel cron reminders |
| **Testing & Tooling** | Vitest, Testing Library, Playwright, ESLint, Prettier | `vitest` `^5.1.1`, `@testing-library/react` `^16.3.3`, `@playwright/test` `^1.65.1`, `eslint` `^9`, `prettier` `^3.10.1` | Unit, component, integration, browser E2E checks, and formatting |
| **Hosting** | Vercel | Region `sin1` (auto-deploy from `main`) | Production HTTPS hosting |

---

## 7. Database Design & Data Dictionary

The PostgreSQL schema in `prisma/schema.prisma` defines **20 models** and **7 enums**:
- **Enums:** `Role` (`EMPLOYEE`, `MANAGER`, `ADMIN`), `Difficulty` (`BEGINNER`, `INTERMEDIATE`, `ADVANCED`), `ChoiceRating` (`BEST`, `OKAY`, `POOR`), `RoleplayStatus` (`ACTIVE`, `WON`, `LOST`, `FALLBACK`), `ActivityType` (`TRAINING_FINISHED`, `BOSS_FINISHED`, `DAILY_OPEN`, `QUEST_COMPLETED`, `PERFECT_SCORE`), `HabitStageName` (`FORMING`, `BUILDING`, `SOLID`), `XpSource` (`SCENARIO`, `BOSS`, `HABIT`, `QUEST`, `CHALLENGE`, `BADGE`), and the deprecated `Frequency` (`DAILY`, `WEEKLY`).
- **Deprecated Compatibility Models:** `Habit`, `HabitLog`, and `HabitTemplate` remain in `prisma/schema.prisma` solely for live-site database compatibility; no active employee or admin flow in `src/` reads or writes them.

### 7.1 Data Dictionary

#### 1. `User`
| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `id` | `String` | PK, `@default(cuid())` | Unique user identifier |
| `name` | `String` | Not null | Display name |
| `email` | `String` | Unique, Not null | Login email address |
| `passwordHash` | `String` | Not null | bcryptjs (cost 10) password hash |
| `role` | `Role` | `@default(EMPLOYEE)` | Access role (`EMPLOYEE`, `MANAGER`, `ADMIN`) |
| `avatarKey` | `String` | Not null | Selected buddy avatar key (e.g. `buddy-1`) |
| `teamId` | `String?` | FK -> `Team.id` (`SetNull`), Indexed | Assigned team |
| `xp` | `Int` | `@default(0)` | Cumulative all-time XP |
| `level` | `Int` | `@default(1)` | Current user level |
| `currentStreak` | `Int` | `@default(0)` | Consecutive active days (IST) |
| `bestStreak` | `Int` | `@default(0)` | Highest streak achieved |
| `lastActiveDate` | `DateTime?` | Nullable | Last recorded activity timestamp |
| `onboardedAt` | `DateTime?` | Nullable | Timestamp when `/setup` completed |
| `createdAt` | `DateTime` | `@default(now())` | Account creation timestamp |

#### 2. `Team`
| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `id` | `String` | PK, `@default(cuid())` | Unique team identifier |
| `name` | `String` | Not null | Team name (e.g. `Support Team A`) |
| `managerId` | `String?` | FK -> `User.id` (`SetNull`), Indexed | Assigned manager user |
| `createdAt` | `DateTime` | `@default(now())` | Creation timestamp |

#### 3. `Category`
| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `id` | `String` | PK, `@default(cuid())` | Unique category identifier |
| `slug` | `String` | Unique, Not null | URL slug (`handling-complaints`, etc.) |
| `name` | `String` | Not null | Category display name |
| `colorToken` | `String` | Not null | Design token (`peach`, `sky`, `lav`, `lime`) |
| `objectKey` | `String` | Not null | Hero 3D object asset key |
| `description` | `String` | Not null | Category description |
| `order` | `Int` | Not null | Display sort order |
| `createdAt` | `DateTime` | `@default(now())` | Creation timestamp |

#### 4. `Scenario`
| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `id` | `String` | PK, `@default(cuid())` | Unique scenario identifier |
| `categoryId` | `String` | FK -> `Category.id` (`Cascade`), Indexed | Parent category |
| `level` | `Int` | Not null | Level slot (`1` to `4`) |
| `title` | `String` | Not null | Headline (supports `[bracket]` highlight) |
| `situation` | `String` | Not null | Background brief shown before starting |
| `difficulty` | `Difficulty` | Not null | `BEGINNER`, `INTERMEDIATE`, or `ADVANCED` |
| `xpReward` | `Int` | Not null | Base XP for 3-star completion |
| `isPublished` | `Boolean` | `@default(true)` | Visibility flag for employees |
| `createdAt` | `DateTime` | `@default(now())` | Creation timestamp |

#### 5. `ScenarioStep`
| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `id` | `String` | PK, `@default(cuid())` | Unique step identifier |
| `scenarioId` | `String` | FK -> `Scenario.id` (`Cascade`), Indexed | Parent scenario |
| `order` | `Int` | Not null | Step order within scenario |
| `customerMessage` | `String` | Not null | Customer dialogue prompt |

#### 6. `Choice`
| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `id` | `String` | PK, `@default(cuid())` | Unique choice identifier |
| `stepId` | `String` | FK -> `ScenarioStep.id` (`Cascade`), Indexed | Parent step |
| `text` | `String` | Not null | Response option shown to employee |
| `rating` | `ChoiceRating` | Not null | `BEST`, `OKAY`, or `POOR` |
| `points` | `Int` | Not null | Points awarded for selecting this option |
| `feedback` | `String` | Not null | Coaching explanation shown after answering |
| `nextStepId` | `String?` | Nullable (no FK) | Next `ScenarioStep.id`, or `null` to end |

#### 7. `Attempt`
| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `id` | `String` | PK, `@default(cuid())` | Unique attempt identifier |
| `userId` | `String` | FK -> `User.id` (`Cascade`), Indexed | Employee attempting scenario |
| `scenarioId` | `String` | FK -> `Scenario.id` (`Cascade`), Indexed | Target scenario |
| `score` | `Int` | Not null | Total points scored |
| `stars` | `Int` | Not null | Earned stars (`0`–`3`) |
| `xpEarned` | `Int` | Not null | XP awarded for this attempt |
| `completedAt` | `DateTime` | `@default(now())` | Legacy creation/completion timestamp |
| `finishedAt` | `DateTime?` | Nullable | Null while in progress; set atomically on finish |

#### 8. `AttemptAnswer`
| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `id` | `String` | PK, `@default(cuid())` | Unique answer identifier |
| `attemptId` | `String` | FK -> `Attempt.id` (`Cascade`), Indexed | Parent attempt |
| `stepId` | `String` | FK -> `ScenarioStep.id` (`Cascade`), Indexed | Answered step |
| `choiceId` | `String` | FK -> `Choice.id` (`Cascade`), Indexed | Selected choice |

#### 9. `BossPersona`
| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `id` | `String` | PK, `@default(cuid())` | Unique persona identifier |
| `categoryId` | `String` | Unique FK -> `Category.id` (`Cascade`) | One boss persona per category |
| `name` | `String` | Not null | Customer character name |
| `problem` | `String` | Not null | Problem summary shown in intro |
| `startMood` | `Int` | Not null | Initial customer mood (`0`–`100`) |
| `hiddenGoal` | `String` | Not null | Hidden win condition in AI prompt |
| `systemPrompt` | `String` | Not null | Persona backstory and `OPENING:` line |
| `xpReward` | `Int` | Not null | Base XP for 3-star boss win |
| `createdAt` | `DateTime` | `@default(now())` | Creation timestamp |

#### 10. `RoleplaySession`
| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `id` | `String` | PK, `@default(cuid())` | Unique session identifier |
| `userId` | `String` | FK -> `User.id` (`Cascade`), Indexed | Employee playing boss call |
| `personaId` | `String` | FK -> `BossPersona.id` (`Cascade`), Indexed | Boss persona |
| `status` | `RoleplayStatus` | Not null | `ACTIVE`, `WON`, `LOST`, or `FALLBACK` |
| `mood` | `Int` | Not null | Current/final mood (`0`–`100`) |
| `stars` | `Int?` | Nullable | Final stars (`0`–`3`) |
| `xpEarned` | `Int?` | Nullable | Final XP awarded |
| `startedAt` | `DateTime` | `@default(now())` | Session start time (used for daily limit) |
| `endedAt` | `DateTime?` | Nullable | Session completion time |

#### 11. `RoleplayTurn`
| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `id` | `String` | PK, `@default(cuid())` | Unique turn identifier |
| `sessionId` | `String` | FK -> `RoleplaySession.id` (`Cascade`), Indexed | Parent session |
| `order` | `Int` | Not null | Turn sequence number (`1`–`8`) |
| `userMessage` | `String` | Not null | Employee's reply text |
| `customerReply` | `String` | Not null | Customer persona's reply text |
| `moodAfter` | `Int` | Not null | Clamped mood after this turn (`0`–`100`) |
| `empathy` | `Int` | Not null | Judge rubric score (`0`–`10`) |
| `ownership` | `Int` | Not null | Judge rubric score (`0`–`10`) |
| `clarity` | `Int` | Not null | Judge rubric score (`0`–`10`) |
| `solution` | `Int` | Not null | Judge rubric score (`0`–`10`) |
| `tone` | `Int` | Not null | Judge rubric score (`0`–`10`) |
| `feedback` | `String` | Not null | Short coaching tip |
| `createdAt` | `DateTime` | `@default(now())` | Turn timestamp |

#### 12. `Badge` & `UserBadge`
| Model | Column | Type | Constraints / Default | Description |
|---|---|---|---|---|
| `Badge` | `id` | `String` | PK, `@default(cuid())` | Badge identifier |
| `Badge` | `key` | `String` | Unique, Not null | Slug key (e.g. `first-steps`) |
| `Badge` | `name` | `String` | Not null | Display title |
| `Badge` | `description` | `String` | Not null | Unlock criteria text |
| `Badge` | `objectKey` | `String` | Not null | 3D medal/object art key |
| `Badge` | `ruleType` | `String` | Not null | Rule name (`scenarios_completed`, `streak_days`, `perfect_scores`, `category_stars`, `boss_wins`, `team_assignments`) |
| `Badge` | `ruleValue` | `Int` | Not null | Threshold value |
| `Badge` | `createdAt` | `DateTime` | `@default(now())` | Creation timestamp |
| `UserBadge` | `id` | `String` | PK, `@default(cuid())` | Join record ID |
| `UserBadge` | `userId` | `String` | FK -> `User.id` (`Cascade`), Indexed | Recipient user |
| `UserBadge` | `badgeId` | `String` | FK -> `Badge.id` (`Cascade`), Indexed | Earned badge (`@@unique([userId, badgeId])`) |
| `UserBadge` | `earnedAt` | `DateTime` | `@default(now())` | Unlock timestamp |

#### 13. `DailyQuest`
| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `id` | `String` | PK, `@default(cuid())` | Unique quest instance ID |
| `userId` | `String` | FK -> `User.id` (`Cascade`), Indexed | Owner user |
| `date` | `DateTime` | `@db.Date`, Indexed with `userId` | IST calendar day |
| `type` | `String` | Not null | `scenario`, `habit`, or `stars` |
| `target` | `Int` | Not null | Target count (`1`) |
| `progress` | `Int` | `@default(0)` | Current progress |
| `completed` | `Boolean` | `@default(false)` | Completion flag |
| `createdAt` | `DateTime` | `@default(now())` | Creation timestamp |

#### 14. `Assignment`
| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `id` | `String` | PK, `@default(cuid())` | Unique assignment ID |
| `teamId` | `String` | FK -> `Team.id` (`Cascade`), Indexed | Target team |
| `scenarioId` | `String` | FK -> `Scenario.id` (`Cascade`), Indexed | Assigned scenario |
| `dueDate` | `DateTime` | Not null | Deadline date |
| `assignedById` | `String` | FK -> `User.id` (`Cascade`), Indexed | Manager or Admin who assigned it |
| `createdAt` | `DateTime` | `@default(now())` | Assignment start timestamp (attempts count if `finishedAt >= createdAt`) |

#### 15. `XpEvent`
| Column | Type | Constraints / Default | Description |
|---|---|---|---|
| `id` | `String` | PK, `@default(cuid())` | Unique XP ledger ID |
| `userId` | `String` | FK -> `User.id` (`Cascade`), Indexed | Recipient user (composite index `[userId, createdAt]`) |
| `source` | `XpSource` | Not null | `SCENARIO`, `BOSS`, `HABIT`, `QUEST`, `CHALLENGE`, or `BADGE` |
| `amount` | `Int` | Not null | Positive XP awarded |
| `refId` | `String?` | Nullable | Source reference ID (e.g. `attemptId`, `arcade:game:runId`) |
| `createdAt` | `DateTime` | `@default(now())` | Award timestamp (drives weekly leaderboard) |

#### 16. `ActivityEvent`, `CoachNote`, `HabitStageAward` (Auto-Habits)
| Model | Column | Type | Constraints / Default | Description |
|---|---|---|---|---|
| `ActivityEvent` | `id` | `String` | PK, `@default(cuid())` | Activity event ID |
| `ActivityEvent` | `userId` | `String` | FK -> `User.id` (`Cascade`), Indexed with `createdAt` | Actor user |
| `ActivityEvent` | `type` | `ActivityType` | Not null | `TRAINING_FINISHED`, `BOSS_FINISHED`, `DAILY_OPEN`, `QUEST_COMPLETED`, `PERFECT_SCORE` |
| `ActivityEvent` | `categoryId` | `String?` | FK -> `Category.id` (`SetNull`) | Optional category reference |
| `ActivityEvent` | `stars` | `Int?` | Nullable | Stars earned (`0`–`3`) |
| `ActivityEvent` | `meta` | `Json?` | Nullable | Extra payload (`{ won }`, `{ questId }`) |
| `ActivityEvent` | `createdAt` | `DateTime` | `@default(now())` | Event timestamp |
| `CoachNote` | `id` | `String` | PK, `@default(cuid())` | Cached note ID |
| `CoachNote` | `userId` | `String` | FK -> `User.id` (`Cascade`) | Owner user (`@@unique([userId, isoWeek])`) |
| `CoachNote` | `isoWeek` | `String` | Not null | ISO week key (e.g. `2026-W47`) |
| `CoachNote` | `text` | `String` | Not null | 3 lines joined by `\n` |
| `CoachNote` | `source` | `String` | `@default("ai")` | `"ai"` or `"rules"` |
| `CoachNote` | `createdAt` | `DateTime` | `@default(now())` | Generation timestamp |
| `HabitStageAward` | `id` | `String` | PK, `@default(cuid())` | Stage award guard ID |
| `HabitStageAward` | `userId` | `String` | FK -> `User.id` (`Cascade`) | Owner user (`@@unique([userId, habitKey, stage])`) |
| `HabitStageAward` | `habitKey` | `String` | Not null | Stable habit key (e.g. `trains`, `plays-category:slug`) |
| `HabitStageAward` | `stage` | `HabitStageName` | Not null | `FORMING`, `BUILDING`, or `SOLID` |
| `HabitStageAward` | `xp` | `Int` | Not null | Stage-up XP paid (`5`, `15`, or `40`) |
| `HabitStageAward` | `awardedAt` | `DateTime` | `@default(now())` | Award timestamp |

#### 17. `GameRun`, `PasswordResetCode`, `PushSubscription`
| Model | Column | Type | Constraints / Default | Description |
|---|---|---|---|---|
| `GameRun` | `id` | `String` | PK, `@default(cuid())` | Arcade run ID |
| `GameRun` | `userId` | `String` | FK -> `User.id` (`Cascade`), Indexed with `finishedAt` | Player |
| `GameRun` | `game` | `String` | Not null, Indexed with `finishedAt` | `shift-rush`, `parcel-tower`, or `calm-cannon` |
| `GameRun` | `startedAt` | `DateTime` | `@default(now())` | Server start timestamp |
| `GameRun` | `finishedAt` | `DateTime?` | Nullable | Server finish timestamp |
| `GameRun` | `score` | `Int` | `@default(0)` | Validated integer score |
| `GameRun` | `xp` | `Int` | `@default(0)` | XP granted |
| `PasswordResetCode` | `id` | `String` | PK, `@default(cuid())` | Reset code record ID |
| `PasswordResetCode` | `userId` | `String?` | FK -> `User.id` (`Cascade`), Indexed | Null for unknown-email ghost rows |
| `PasswordResetCode` | `email` | `String` | Not null, Indexed with `createdAt` | Lowercase trimmed email |
| `PasswordResetCode` | `codeHash` | `String` | Not null | bcryptjs hash of 6-digit code |
| `PasswordResetCode` | `expiresAt` | `DateTime` | Not null | 15 minutes after creation |
| `PasswordResetCode` | `attempts` | `Int` | `@default(0)` | Wrong guesses (burns at `5`) |
| `PasswordResetCode` | `usedAt` | `DateTime?` | Nullable | Set when consumed or invalidated |
| `PasswordResetCode` | `createdAt` | `DateTime` | `@default(now())` | Request timestamp |
| `PushSubscription` | `id` | `String` | PK, `@default(cuid())` | Subscription ID (schema ready; sending unbuilt) |
| `PushSubscription` | `userId` | `String` | FK -> `User.id` (`Cascade`), Indexed | Subscriber user |
| `PushSubscription` | `endpoint` | `String` | Unique, Not null | Browser push endpoint |
| `PushSubscription` | `p256dh` | `String` | Not null | Public encryption key |
| `PushSubscription` | `auth` | `String` | Not null | Auth secret |
| `PushSubscription` | `createdAt` | `DateTime` | `@default(now())` | Subscription timestamp |

#### 18. Deprecated Manual-Habit Tables (`Habit`, `HabitLog`, `HabitTemplate`)
Retained in `prisma/schema.prisma` for live-site compatibility (`/// DEPRECATED: manual habits removed`):
- `HabitTemplate`: `id`, `title`, `icon`, `description`, `createdAt`.
- `Habit`: `id`, `userId`, `templateId?`, `title`, `icon`, `frequency` (`DAILY`/`WEEKLY`), `daysOfWeek` (`Int[]`), `reminderTime?`, `isActive`, `createdAt`.
- `HabitLog`: `id`, `habitId`, `date`, `note?`, `createdAt` (`@@unique([habitId, date])`).

---

## 8. Key Algorithms & Business Logic

### 8.1 Gamification Curve, Stars & Replay XP (`src/lib/gamification.ts`)
- **Quadratic Level Curve:** Total XP needed to reach level $L$ is $\text{xpForLevel}(L) = \frac{250 \cdot (L - 1) \cdot L}{2}$ (Level 1 = 0 XP, Level 2 = 250 XP, Level 3 = 750 XP, capped at `MAX_LEVEL = 100`).
- **Star Rating:** `starsForScore(score, max)` assigns `3` stars for ratio $\ge 0.9$, `2` stars for $\ge 0.6$, and `1` star for any completed score below `0.6`.
- **Replay Improvement Rule:** Guided scenarios award `50%`, `75%`, or `100%` of `xpReward` for `1`, `2`, or `3` stars. On replay, `replayXp` pays only `max(0, newXp - previousBestXp)`. Today's Challenge (`sc-hc-3`) grants a `+25 XP` (`CHALLENGE_BONUS_XP`) bonus once per IST day.
- **Level Unlocking (`src/server/training/scoring.ts`):** Level 1 is always unlocked; Levels 2–4 unlock when the previous level has $\ge 1$ star; Level 5 (Boss) unlocks only when all Levels 1–4 have $\ge 1$ star.

### 8.2 Automatic Habit Detection (`src/server/habits/analyzer.ts`, `src/lib/habits.ts`)
All dates and hours are evaluated in `Asia/Kolkata` (`UTC+5:30`):
1. **Detection & Retention:** A candidate behaviour (`trains`, `plays-category:<slug>`, `clocks-in`, `boss-fights`, `completes-quests`, `perfect-scores`) is detected once it appears on at least `3` distinct days in a rolling `14`-day window (`HABIT_DETECT_MIN_DAYS = 3`, `HABIT_DETECT_WINDOW_DAYS = 14`), and stays known as long as any rolling 14-day window within the last `56` days (`HABIT_FORGET_AFTER_DAYS`) met that threshold.
2. **Usual Schedule:** `usualDays` looks at the trailing 28 days and selects weekdays hit on $\ge 50\%$ of occurrences ($\ge 2$ times), or falls back to the 3 most frequent weekdays. `usualWindow` selects a day part (`morning` 05–12, `afternoon` 12–17, `evening` 17–22, `night` 22–05) if it holds $\ge 60\%$ of events.
3. **Stages & Consistency:** A full ISO week counts as on-track when $\ge 60\%$ (`HABIT_WEEK_ON_TRACK_SHARE`) of usual days (and $\ge 1$ day) are hit. Consistency is measured over the last `4` weeks:
   - `forming`: detected, not yet building (`5 XP`).
   - `building`: last `2` full ISO weeks both counted (`15 XP`).
   - `solid`: last `4` full ISO weeks all counted and `consistency >= 0.8` (`40 XP`).
   - `HabitStageAward` (`@@unique([userId, habitKey, stage])`) guarantees each stage bonus is paid once per user even if a habit slips and recovers.
4. **Status & Insights:** `fading` ($\ge 14$ days inactive) habits are hidden from the main list; `slipping` marks a missed recent usual day or ended usual window; otherwise `on_track`. Insights (`bestTimeOfDay`, `mostSkippedWeekday`, `skillLink`, `streakAtRisk`) and an `84`-day heatmap are derived dynamically.

### 8.3 AI Boss Level Provider Chain (`src/server/boss/engine.ts`, `guard.ts`, `repo.ts`)
1. **Per-User Limits:** Up to `BOSS_DAILY_LIMIT = 10` sessions per IST day, `MAX_BOSS_TURNS = 8` turns per call, and `MAX_REPLY_CHARS = 400` per reply.
2. **Provider Chain (`AI_MODE=real`):**
   - **Primary (Groq):** Single combined customer + judge call to `openai/gpt-oss-120b` returning strict JSON (`customerReply`, `mood`, `moodDelta`, `scores` 0–10 on 5 dimensions, `feedback`, `outcome`), validated by Zod (`TurnJsonSchema`), with 1 automatic JSON repair retry.
   - **Backup (OpenRouter):** Two-step call (`baidu/ernie-5.5-flash-preview:free` for customer reply, `perplexity/pplx-decider-flash-v1.3:free` for judge JSON).
   - **Fallback:** If both providers fail or in-memory daily budgets (`DAILY_GROQ_BUDGET = 800`, `DAILY_OPENROUTER_BUDGET = 300`) are exhausted, the session transitions to `FALLBACK` and points to a Level 1 guided scenario.
3. **Server-Side Verdict:** Outcome is enforced by `enforceOutcome`: `mood >= 80` wins immediately, `mood <= 5` loses immediately, and at turn `8` (`maxTurns`) `mood >= 60` wins else loses.

### 8.4 Arcade & Skill Arcade Anti-Cheat & Daily XP Caps (`src/lib/arcade.ts`, `src/server/arcade/store.ts`, `src/lib/games.ts`, `src/server/games/store.ts`)
- **Canvas Arcade (`/arcade`):** Pressing Play creates a `GameRun` row with a server-side `startedAt` timestamp. On completion, `arcadeStore.finish` runs inside a transaction with a row-level lock (`SELECT "id" FROM "User" WHERE "id" = $userId FOR UPDATE`) to prevent parallel race conditions. `checkRun` rejects runs shorter than `5` seconds (`too-short`), older than `3600` seconds (`expired`), or with non-integer/impossible scores exceeding `start + perSecond * seconds`. XP (`2/5/10/15` for `0/1/2/3` stars) is capped at `ARCADE_DAILY_XP_CAP = 45` XP per IST day across all three games combined.
- **Skill Arcade (`/games`):** Each of the 4 skill mini-games (*Ticket Blitz*, *Fix the Reply*, *Calm the Meter*, *Tone Match*) creates a server-timed `GameRun`, enforces `GAMES_MIN_RUN_SECONDS = 5` and `GAMES_MAX_RUN_SECONDS = 3600` plus per-game score bounds (`checkMiniGameRun`), locks the `User` row (`SELECT ... FOR UPDATE`), and computes XP on the server up to `GAMES_DAILY_XP_CAP = 60` XP per IST day. *Streak Chest* is claimed once per IST day via an atomic `XpEvent` check (`source: CHALLENGE`, `refId: "streak-chest:<date>"`) for `20–45` XP (`chestRewardForDay`).

### 8.5 Web Push Notifications & PWA Shell (`src/server/push/`, `public/sw.js`, `src/components/pwa/`)
- **Subscription Storage:** Authenticated users can toggle push reminders in `/profile` (`PushRemindersSetting`), which registers `public/sw.js`, subscribes via `PushManager.subscribe` using `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, and persists HTTPS endpoints + `p256dh`/`auth` keys via `POST`/`DELETE` `/api/push/subscribe`. When VAPID env vars are unset, the push setting hides cleanly.
- **Triggers:** `notifyNewAssignment` runs immediately inside `createAssignmentAction` to notify subscribed team members (opening `/assignments`). `GET /api/cron/push-reminders` (protected by `timingSafeEqual` against `Bearer ${CRON_SECRET}`, scheduled daily in `vercel.json` at `0 13 * * *` / 18:30 IST) sends reminders to users with an at-risk streak (`currentStreak > 0` and `lastActiveDate === yesterday`) or due-today/overdue assignments. Dead endpoints (`404`/`410`) are automatically deleted.
- **Offline Caching:** `public/sw.js` precaches `/offline`, `/manifest.webmanifest`, `/icons/*`, and static `/_next/static/*` assets parsed from `/offline`, serves navigation requests network-only with `/offline` fallback, and never caches `/api/` or `_rsc` payloads.

### 8.5 Weekly Leaderboard Ranking (`src/server/leaderboard/ranking.ts`)
- Filters exclusively to `Role.EMPLOYEE` users (`MANAGER` and `ADMIN` are unranked).
- Weekly XP sums `XpEvent.amount` from Monday `00:00:00.000` `Asia/Kolkata`.
- `rankItems` sorts by XP descending, then name ascending, then ID ascending, assigning standard competition ranks (`1, 1, 3, ...`) and computing `rankChange` against yesterday's end-of-day rank (resetting to `0` on Mondays or for users created today). Returns top `50` entries plus the viewer's own entry.

### 8.6 Manager Assignment Evaluation (`src/lib/manager.ts`)
- An employee's assignment counts as `"done"` only when an `Attempt` for that `scenarioId` has `finishedAt >= assignment.createdAt`. Otherwise it is `"overdue"` if `dueDate < todayIso`, or `"pending"`.
- Members with `daysSinceActive === null || daysSinceActive >= 3` (`INACTIVE_DAYS_THRESHOLD`) are flagged as inactive.

---

## 9. Security & Access Control

- **Password & OTP Hashing:** Passwords and 6-digit password reset codes are hashed with `bcryptjs` (cost factor `10`). `verifyCredentials` (`src/server/auth/core.ts`) executes a dummy `bcrypt.compare` on unknown emails to reduce timing side-channels.
- **Email Enumeration & Brute-Force Protection (`src/server/password-reset/repository.ts`):** Unknown emails receive `{ ok: true }` and insert a ghost `PasswordResetCode` row (`userId = null`, `usedAt` set) so the 3-requests-per-hour limit behaves identically. Codes expire in `15` minutes and burn after `5` wrong guesses.
- **Route & Stale-Session Enforcement (`src/proxy.ts`, `src/server/auth/session.ts`):** `src/proxy.ts` restricts static-file auth bypasses to root files and `/3d/`, `/images/`, `/photos/` (preventing `.js`/extension bypasses on `/admin/*`). In `DATA_SOURCE=real`, `getViewer()` re-reads `role` and `teamId` from PostgreSQL on every request via React `cache()` and redirects demoted or deleted sessions to `/api/auth/clear-session`.
- **Role & Team Isolation:** `requireAdmin()` enforces `Role.ADMIN`; `resolveAccessibleTeams()` scopes `MANAGER` users strictly to their own team (`managerId` or `teamId`).
- **Mock Guard in Production:** `src/server/auth/config.ts` refuses mock credentials whenever `VERCEL_ENV === "production"`.
- **Anti-Leak Measures:** `GuidedScenario` omits `rating`, `points`, and `feedback` until `answerStepAction` is called; `assertAllowed` blocks non-free AI models; `server-only` prevents server modules and secrets from entering client bundles; coach AI prompts strip user names and emails.

---

## 10. Testing Strategy & Observed Results

Verification in this repository combines:
- **Static Analysis:** `pnpm typecheck` (`tsc --noEmit`) and `pnpm lint` (`eslint`).
- **Automated Unit, Component & Mock/DB Integration Tests:** Vitest (`vitest run --maxWorkers=2`) covering pure gamification math, habit detection, arcade & Skill Arcade logic/stores, boss schema/engine/guard, push subscription/cron/notification rules, leaderboard ranking, password reset rules & repository, onboarding, manager analytics/loaders, admin UI/actions/content, and UI components.
- **End-to-End Browser Tests (Playwright):** `playwright.config.ts` and `e2e/*.spec.ts` (`pnpm test:e2e`) run against a production `next start` server with `DATA_SOURCE=mock AI_MODE=mock` across both Desktop (`1440x900`) and Phone (`390x844`) viewports, covering:
  - Login for all 3 roles (`EMPLOYEE`, `MANAGER`, `ADMIN`), role route blocking, and desktop-only panel gates on phone.
  - Employee guided training start-to-result and streaming AI Boss chat (`e2e/training-boss.spec.ts`).
  - Manager-to-employee assignment creation, visibility, and completion (`e2e/assignments.spec.ts`).
  - Habits, Leaderboard, Profile + buddy picker, Badges, and PWA manifest / `/offline` shell (`e2e/employee-pages.spec.ts`).
  - Canvas `/arcade` and Skill Arcade `/games` mini-games + Streak Chest (`e2e/arcade-and-games.spec.ts`).
  - Admin user CRUD, scenario draft/publish, and badge CRUD (`e2e/admin.spec.ts`).
- **Production Build Check:** `pnpm build` (`prisma generate && next build`).
- **Additional Scripts in Repo:** `pnpm test:db` and `pnpm test:ai` (not run here as live DB/AI keys are excluded from this offline worktree).

### Real Bug Found & Fixed During E2E Testing
- **`saveBuddyAction` failed in mock mode (`src/server/profile/actions.ts`):** Changing a buddy on `/profile` unconditionally called `db.user.update(...)` even when `DATA_SOURCE=mock`, causing a server DB connection error. Fixed to update in-memory mock state (`mockEmployeeState` + `registerMockIdentity`) when `DATA_SOURCE === "mock"`, with a dedicated unit test in `src/server/profile/actions.test.ts`.

### Observed Verification Output (This Worktree, `DATA_SOURCE=mock AI_MODE=mock`, No Database)
> *Note: Results below come directly from running the verification commands in this worktree without a live PostgreSQL database.*

- `pnpm typecheck` (`tsc --noEmit`): **0 errors** (passed).
- `pnpm lint` (`eslint`): **0 errors** (passed).
- `pnpm test --maxWorkers=2` (`vitest run --maxWorkers=2`): **106 of 108 test files passed** (`725` tests passed, `3` failed, `3` skipped out of `731` total tests — `[re-verified in final step]`).
  - All unit, UI component, and mock-backed server tests passed.
  - The 2 non-passing files are the expected database-dependent integration suites that require a live PostgreSQL connection:
    - `src/server/leaderboard/ranking.test.ts`: 16 pure ranking tests passed; 3 `realLeaderboardRepo with database` tests failed (`ECONNREFUSED`).
    - `src/server/habits/repository.test.ts`: `beforeAll` failed to connect to Postgres (`ECONNREFUSED`), causing its 3 integration tests to be skipped.
- `pnpm build` (`prisma generate && next build`): **passed**.
- `pnpm test:e2e` (`playwright test` against production `next start`, `DATA_SOURCE=mock AI_MODE=mock`): **14 / 14 tests passed** across Desktop (`1440x900`) and Phone (`390x844`), and `/games` click-through screenshots on both viewports were captured to `D:/shiftly-wt/qa/shots/games-*.png` with zero console/page/5xx errors and zero horizontal overflow.
- **Not verified in this worktree:** Real Neon PostgreSQL database integration (`pnpm test:db`), live Groq/OpenRouter API calls (`pnpm test:ai`), browser E2E runs (`DATA_SOURCE=real`), real Web Push browser delivery / Vercel cron execution with live VAPID keys, and physical mobile device audio/touch testing.

---

## 11. Limitations & Unbuilt Features

Based on `HANDOFF.md` and direct inspection of `src/`:
1. **Unwired Rule & Partial Features:**
   - `evaluateBadgeRule` (`src/server/progress/award.ts`) returns `false` for `"team_assignments"` (`TODO`).
   - `saveBuddyAction` (`src/server/profile/actions.ts`) was fixed for mock mode, while `src/server/onboarding/actions.ts` (`registerAction`, `completeSetupAction`) still targets PostgreSQL directly.
2. **PWA & Notification Gaps:**
   - Offline mode serves `/offline` and cached static assets only; offline attempt/habit queuing and background sync are not implemented.
   - Web Push delivery has been unit-tested with mocked `web-push`, not end-to-end against live browser push endpoints / Vercel cron with real VAPID secrets.
   - No root `src/app/not-found.tsx` custom 404 page exists (only `src/app/manager/members/[id]/not-found.tsx`).
3. **Device & Testing Gaps:**
   - `/manager` and `/admin` panels are desktop-only (displaying a desktop-only gate on small viewports).
   - Per `HANDOFF.md`, Admin panel actions, Employee `/assignments`, Arcade/Skill Arcade saving, and Web Push persistence have not yet been browser-tested end-to-end against a live Neon database, and Arcade audio/touch feel have not been tested on physical mobile phones.
   - AI budget counters (`DAILY_GROQ_BUDGET`, `DAILY_OPENROUTER_BUDGET`) and coach daily AI attempt limits are stored in server memory, so they reset across serverless cold starts.
4. **Seed Caveat:** Re-running `prisma/seed.ts` overwrites admin edits, resets demo user passwords, and can produce duplicate published scenarios at the same level if content was edited in `/admin`.

---

## 12. Future Work

1. **Complete Remaining Rule & Onboarding Parity:** Implement the `team_assignments` badge rule in `src/server/progress/award.ts` and add mock-mode parity for `src/server/onboarding/actions.ts` if demo registration is exercised offline.
2. **Live-Database & Push Verification:** Execute end-to-end browser verification on a throwaway Neon branch for `/admin`, `/assignments`, `/games`, stale-session sign-out, live VAPID push reminders, and real-phone Arcade gameplay/audio.
3. **Offline Background Sync:** Add queued offline attempt/habit replay when connectivity returns.
4. **Analytics & Accessibility Enhancements:** Add manager PDF/CSV report exports, voice input (Web Speech API) in the Boss Level, personalised weak-area scenario recommendations, dark mode, and custom 404 handling.
5. **Production Hardening:** Turn off `NEXT_PUBLIC_INTRO_ALWAYS`, disable or secure demo accounts, and persist AI rate-limit counters in PostgreSQL or Redis rather than process memory.
