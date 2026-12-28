# System Diagrams — Shiftly

All diagrams below are derived directly from `prisma/schema.prisma`, `src/app/`, `src/features/`, `src/server/`, and `src/lib/`.

---

## 1. Entity-Relationship (ER) Diagram

Derived from `prisma/schema.prisma` (20 models total). Models marked `(DEPRECATED)` are retained in the schema for live-site compatibility (`Habit`, `HabitLog`, `HabitTemplate`) while the active app uses automatic habit detection from `ActivityEvent`.

```mermaid
erDiagram
    Team {
        string id PK
        string name
        string managerId FK
        datetime createdAt
    }

    User {
        string id PK
        string name
        string email UK
        string passwordHash
        Role role
        string avatarKey
        string teamId FK
        int xp
        int level
        int currentStreak
        int bestStreak
        datetime lastActiveDate
        datetime onboardedAt
        datetime createdAt
    }

    Category {
        string id PK
        string slug UK
        string name
        string colorToken
        string objectKey
        string description
        int order
        datetime createdAt
    }

    Scenario {
        string id PK
        string categoryId FK
        int level
        string title
        string situation
        Difficulty difficulty
        int xpReward
        boolean isPublished
        datetime createdAt
    }

    ScenarioStep {
        string id PK
        string scenarioId FK
        int order
        string customerMessage
    }

    Choice {
        string id PK
        string stepId FK
        string text
        ChoiceRating rating
        int points
        string feedback
        string nextStepId
    }

    Attempt {
        string id PK
        string userId FK
        string scenarioId FK
        int score
        int stars
        int xpEarned
        datetime completedAt
        datetime finishedAt
    }

    AttemptAnswer {
        string id PK
        string attemptId FK
        string stepId FK
        string choiceId FK
    }

    BossPersona {
        string id PK
        string categoryId FK_UK
        string name
        string problem
        int startMood
        string hiddenGoal
        string systemPrompt
        int xpReward
        datetime createdAt
    }

    RoleplaySession {
        string id PK
        string userId FK
        string personaId FK
        RoleplayStatus status
        int mood
        int stars
        int xpEarned
        datetime startedAt
        datetime endedAt
    }

    RoleplayTurn {
        string id PK
        string sessionId FK
        int order
        string userMessage
        string customerReply
        int moodAfter
        int empathy
        int ownership
        int clarity
        int solution
        int tone
        string feedback
        datetime createdAt
    }

    Badge {
        string id PK
        string key UK
        string name
        string description
        string objectKey
        string ruleType
        int ruleValue
        datetime createdAt
    }

    UserBadge {
        string id PK
        string userId FK
        string badgeId FK
        datetime earnedAt
    }

    DailyQuest {
        string id PK
        string userId FK
        date date
        string type
        int target
        int progress
        boolean completed
        datetime createdAt
    }

    Assignment {
        string id PK
        string teamId FK
        string scenarioId FK
        datetime dueDate
        string assignedById FK
        datetime createdAt
    }

    XpEvent {
        string id PK
        string userId FK
        XpSource source
        int amount
        string refId
        datetime createdAt
    }

    PushSubscription {
        string id PK
        string userId FK
        string endpoint UK
        string p256dh
        string auth
        datetime createdAt
    }

    ActivityEvent {
        string id PK
        string userId FK
        ActivityType type
        string categoryId FK
        int stars
        json meta
        datetime createdAt
    }

    PasswordResetCode {
        string id PK
        string userId FK
        string email
        string codeHash
        datetime expiresAt
        int attempts
        datetime usedAt
        datetime createdAt
    }

    CoachNote {
        string id PK
        string userId FK
        string isoWeek
        string text
        string source
        datetime createdAt
    }

    HabitStageAward {
        string id PK
        string userId FK
        string habitKey
        HabitStageName stage
        int xp
        datetime awardedAt
    }

    GameRun {
        string id PK
        string userId FK
        string game
        datetime startedAt
        datetime finishedAt
        int score
        int xp
    }

    HabitTemplate {
        string id PK
        string title
        string icon
        string description
        datetime createdAt
    }

    Habit {
        string id PK
        string userId FK
        string templateId FK
        string title
        string icon
        Frequency frequency
        int[] daysOfWeek
        string reminderTime
        boolean isActive
        datetime createdAt
    }

    HabitLog {
        string id PK
        string habitId FK
        date date
        string note
        datetime createdAt
    }

    Team ||--o{ User : "has members"
    User o|--o{ Team : "manages"
    Team ||--o{ Assignment : "receives"
    User ||--o{ Assignment : "assigns"
    Scenario ||--o{ Assignment : "assigned in"

    Category ||--o{ Scenario : "contains"
    Category ||--o| BossPersona : "has boss"
    Category ||--o{ ActivityEvent : "tagged on"

    Scenario ||--o{ ScenarioStep : "has steps"
    ScenarioStep ||--o{ Choice : "offers"
    Scenario ||--o{ Attempt : "played in"
    User ||--o{ Attempt : "makes"
    Attempt ||--o{ AttemptAnswer : "records"
    ScenarioStep ||--o{ AttemptAnswer : "answered in"
    Choice ||--o{ AttemptAnswer : "selected in"

    BossPersona ||--o{ RoleplaySession : "starred in"
    User ||--o{ RoleplaySession : "plays"
    RoleplaySession ||--o{ RoleplayTurn : "contains"

    User ||--o{ UserBadge : "earns"
    Badge ||--o{ UserBadge : "awarded via"
    User ||--o{ DailyQuest : "tracks"
    User ||--o{ XpEvent : "earns"
    User ||--o{ PushSubscription : "registers"
    User ||--o{ ActivityEvent : "logs"
    User ||--o{ CoachNote : "receives"
    User ||--o{ HabitStageAward : "unlocks"
    User ||--o{ GameRun : "plays"
    User o|--o{ PasswordResetCode : "requests"

    User ||--o{ Habit : "owns (deprecated)"
    HabitTemplate o|--o{ Habit : "seeds (deprecated)"
    Habit ||--o{ HabitLog : "logs (deprecated)"
```

---

## 2. Data Flow Diagram (DFD) — Level 0 (Context Diagram)

```mermaid
flowchart LR
    Employee["Employee (Phone / Desktop PWA)"]
    Manager["Manager (Desktop Browser)"]
    Admin["Admin (Desktop Browser)"]
    System(("0.0 Shiftly Platform"))
    AI["Groq & OpenRouter AI APIs"]
    SMTP["Gmail SMTP Server"]
    PushSvc["Browser Push Services (VAPID)"]

    Employee -- "Login, choices, boss chat, arcade/mini-games, push opt-in, reset" --> System
    System -- "Feedback, boss replies, habits, quests, XP, leaderboards" --> Employee
    System -- "Assignment alerts & daily streak reminders" --> PushSvc
    PushSvc -- "Web Push notifications" --> Employee

    Manager -- "Team filter, scenario assignments, due dates" --> System
    System -- "Team KPIs, 14-day trend, member detail, saved boss chats" --> Manager

    Admin -- "User/team CRUD, scenario editor, category & badge updates" --> System
    System -- "System overview, audit lists, validation results" --> Admin

    System -- "Customer+judge prompt, weekly activity summary" --> AI
    AI -- "Structured JSON reply, rubric scores, 3-line coach note" --> System

    System -- "6-digit password reset email" --> SMTP
```

---

## 3. Data Flow Diagram (DFD) — Level 1

```mermaid
flowchart TD
    Employee["Employee"]
    Manager["Manager"]
    Admin["Admin"]
    AI["Groq / OpenRouter API"]
    SMTP["Gmail SMTP"]

    P1(("1.0 Auth, Onboarding & Password Reset"))
    P2(("2.0 Guided Training & AI Boss Engine"))
    P3(("3.0 Activity & Auto-Habit Analyzer"))
    P4(("4.0 Gamification & Leaderboard"))
    P5(("5.0 Arcade & Skill Arcade Engine"))
    P6(("6.0 Manager & Admin Management"))
    P7(("7.0 Web Push & Daily Cron"))

    D1[("D1: User & Team")]
    D2[("D2: Category, Scenario, Step, Choice, Attempt")]
    D3[("D3: BossPersona, RoleplaySession, RoleplayTurn")]
    D4[("D4: ActivityEvent, CoachNote, HabitStageAward")]
    D5[("D5: XpEvent, DailyQuest, Badge, UserBadge, GameRun")]
    D6[("D6: PasswordResetCode")]
    D7[("D7: Assignment")]
    D8[("D8: PushSubscription")]
    PushSvc["Browser Push Service (VAPID)"]

    Employee -- "Register, login, avatar setup, reset email/code" --> P1
    P1 -- "JWT session, validation result" --> Employee
    P1 <--> D1
    P1 <--> D6
    P1 -- "Reset code email" --> SMTP

    Employee -- "Start/answer/finish scenario, send boss message" --> P2
    P2 -- "Step feedback, stars, streamed AI reply, mood, result" --> Employee
    P2 <--> D2
    P2 <--> D3
    P2 <--> AI
    P2 -- "Award XP, quests, badges, streak" --> P4
    P2 -- "Log training/perfect/boss activity" --> P3

    Employee -- "Open app (daily_open), view Habits" --> P3
    P3 -- "Detected habits, heatmap, insights, coach note" --> Employee
    P3 <--> D4
    P3 -- "Fact sheet (numbers only)" --> AI
    P3 -- "Stage-up XP / quest progress" --> P4

    Employee -- "View Home, Profile, Leaderboard" --> P4
    P4 -- "XP, level, badges, quests, weekly/all-time ranks" --> Employee
    P4 <--> D1
    P4 <--> D5

    Employee -- "Start run, submit arcade/mini-game score, open Streak Chest" --> P5
    P5 -- "Validated stars, XP, daily caps, team goal & board" --> Employee
    P5 <--> D5
    P5 -- "Award XP" --> P4

    Manager -- "View team metrics, assign/remove scenarios" --> P6
    Admin -- "Manage users, teams, scenarios, categories, badges" --> P6
    P6 -- "Dashboards, member details, action status" --> Manager
    P6 -- "Overview & CRUD confirmations" --> Admin
    P6 <--> D1
    P6 <--> D2
    P6 <--> D3
    P6 <--> D4
    P6 <--> D5
    P6 <--> D7
    P6 -- "Assigned tasks" --> Employee
    P6 -- "Notify new team assignment" --> P7

    Employee -- "Subscribe / unsubscribe reminders" --> P7
    P7 <--> D8
    P7 <-- "Read streak & due assignments" --> D1
    P7 <-- "Read overdue/due assignments" --> D7
    P7 -- "Signed VAPID push" --> PushSvc
    PushSvc -- "Push notification" --> Employee
```

---

## 4. Use Case Diagram (Drawn as a Flowchart)

```mermaid
flowchart LR
    Employee["Employee"]
    Manager["Manager"]
    Admin["Admin"]

    subgraph Auth["Authentication & Onboarding"]
        UC1(["Register with Employee ID Card"])
        UC2(["Log In / Log Out"])
        UC3(["Reset Password via 6-Digit Email Code"])
        UC4(["Select Buddy Avatar in Setup"])
    end

    subgraph Training["Training & Arcade"]
        UC5(["Browse 4 Categories & Level Path"])
        UC6(["Play Guided Multi-Step Scenario"])
        UC7(["Play AI Boss Live Call"])
        UC8(["Play Arcade (/arcade) & Skill Arcade (/games)"])
        UC9(["View Assigned Scenarios"])
    end

    subgraph HabitsGame["Auto-Habits, Gamification & PWA"]
        UC10(["View Detected Habits, 84-Day Heatmap & Insights"])
        UC11(["Read Weekly Coach Note"])
        UC12(["Track Daily Quests, XP, Badges & Streak"])
        UC13(["View Team & Company Leaderboard"])
        UC20(["Install PWA & Enable Web Push Reminders"])
    end

    subgraph Management["Manager & Admin Panels (Desktop)"]
        UC14(["View Team KPIs, Weakest Category & 14-Day Trend"])
        UC15(["Inspect Member Detail & Saved Boss Chats"])
        UC16(["Assign & Remove Team Scenario Tasks"])
        UC17(["Manage Users, Teams & Passwords"])
        UC18(["Create, Edit & Publish Scenarios & Categories"])
        UC19(["Manage Badges & View System Overview"])
    end

    Employee --> UC1
    Employee --> UC2
    Employee --> UC3
    Employee --> UC4
    Employee --> UC5
    Employee --> UC6
    Employee --> UC7
    Employee --> UC8
    Employee --> UC9
    Employee --> UC10
    Employee --> UC11
    Employee --> UC12
    Employee --> UC13
    Employee --> UC20

    Manager --> UC2
    Manager --> UC3
    Manager --> UC14
    Manager --> UC15
    Manager --> UC16

    Admin --> UC2
    Admin --> UC3
    Admin --> UC17
    Admin --> UC18
    Admin --> UC19
    Admin -. "Can also access" .-> UC14
    Admin -. "Can also access" .-> UC15
    Admin -. "Can also access" .-> UC16
```

---

## 5. Sequence Diagram — One Guided Training Attempt

Derived from `src/features/training/ScenarioPlayer.tsx`, `src/server/training/actions.ts`, `src/server/training/repository.ts`, `src/server/progress/award.ts`, `src/server/activity/repository.ts`, and `src/lib/celebrations.ts`.

```mermaid
sequenceDiagram
    autonumber
    actor Emp as Employee
    participant UI as ScenarioPlayer & ResultScreen
    participant Act as Server Actions (actions.ts)
    participant Repo as realTrainingRepo
    participant Prog as Progress & Activity Services
    participant DB as Neon PostgreSQL (Prisma)

    Emp->>UI: Open scenario (/training/[category]/[level])
    UI->>Act: startAttemptAction(scenarioId)
    Act->>Repo: startAttempt(userId, scenarioId)
    Repo->>DB: Verify published Scenario & create Attempt (finishedAt = null)
    DB-->>Repo: Attempt id & firstStepId
    Repo-->>Act: AttemptStart
    Act-->>UI: { ok: true, attemptId, firstStepId }

    loop For each step until nextStepId is null
        Emp->>UI: Select a response choice
        UI->>Act: answerStepAction(attemptId, stepId, choiceId)
        Act->>Repo: answerStep(userId, attemptId, stepId, choiceId)
        Repo->>DB: Validate step order & insert AttemptAnswer
        DB-->>Repo: Saved AttemptAnswer
        Repo-->>Act: AnswerResult (rating, points, feedback, nextStepId)
        Act-->>UI: Show immediate rating & coaching feedback
    end

    Emp->>UI: Click Finish / View Result
    UI->>Act: finishAttemptAction(attemptId)
    Act->>Repo: finishAttempt(userId, attemptId)
    Repo->>DB: Compute score, stars & replay delta XP (+25 if Today's Challenge)

    rect rgb(245, 240, 232)
        Note over Repo,DB: Single atomic Prisma transaction ($transaction)
        Repo->>DB: Update Attempt (score, stars, xpEarned, finishedAt)
        Repo->>Prog: awardXp(tx, userId, SCENARIO, xpEarned)
        Prog->>DB: Create XpEvent & update User.xp / User.level
        Repo->>Prog: progressQuests(tx, userId, "scenario" & "stars")
        Prog->>DB: Update DailyQuest & award QUEST XP if completed
        Repo->>Prog: checkBadges(tx, userId)
        Prog->>DB: Create UserBadge for newly qualified badges
        Repo->>Prog: touchStreak(tx, userId)
        Prog->>DB: Update currentStreak, bestStreak & lastActiveDate (IST)
        Repo->>Prog: recordActivity(tx, userId, "training_finished" + optional "perfect_score")
        Prog->>DB: Insert ActivityEvent rows
    end

    Repo-->>Act: ScenarioResult (scores, stars, xpEarned, leveledUp, newBadges, questsCompleted)
    Act->>Act: buildCelebrations(result) & revalidatePath("/", "/training", "/assignments")
    Act-->>UI: { ok: true, result, celebrations }
    UI-->>Emp: Render ResultScreen & CelebrationOverlay (quests, badges, level-up)
```
