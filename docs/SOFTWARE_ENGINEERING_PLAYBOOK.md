# Zenith Focus: Software Engineering Playbook & Standards

> A comprehensive reference guide for transitioning from reactive "whack-a-mole" bug fixing to a structured, professional software engineering lifecycle.

---

## Table of Contents
1. [The Engineering Mindset Shift](#1-the-engineering-mindset-shift)
2. [Development Process & Agile Lifecycle](#2-development-process--agile-lifecycle)
3. [Systematic Problem-Solving & Bug Triage (RCA)](#3-systematic-problem-solving--bug-triage-rca)
4. [Software Architecture & Design Principles](#4-software-architecture--design-principles)
5. [Quality Assurance & Testing Strategy](#5-quality-assurance--testing-strategy)
6. [Version Control & Release Discipline](#6-version-control--release-discipline)
7. [Ethics, Privacy & Security by Design](#7-ethics-privacy--security-by-design)
8. [Practical Step-by-Step Implementation Plan](#8-practical-step-by-step-implementation-plan)

---

## 1. The Engineering Mindset Shift

### Reactive Hacking vs. Software Engineering

| Aspect | Reactive Hacking ("Whack-a-Mole") | Professional Software Engineering |
| :--- | :--- | :--- |
| **Trigger** | "Something broke, let's fix it right now." | Work is prioritized from a groomed backlog. |
| **Diagnosis** | Guessing or patching symptoms (e.g., adding `setTimeout` or `as any`). | Root Cause Analysis (RCA) to uncover *why* the bug was possible. |
| **Verification** | "It seems to work on my screen once." | Automated unit/integration test guarantees no regressions. |
| **Architecture** | Code added wherever convenient, bloating files to 2,000+ lines. | Clear separation of concerns, modularity, and reusable services. |
| **Stability** | Fixing Bug A inadvertently spawns Bugs B and C. | Changes are isolated, typechecked, tested, and tracked in git. |

> **The Core Rule:** Never write code until you understand the underlying requirement, reproduce the problem systematically, and know how you will verify success.

---

## 2. Development Process & Agile Lifecycle

Agile and Scrum provide structure without bureaucratic overhead. Even in solo or pair-programming projects, adopting lightweight Agile concepts prevents burnout and project chaos.

```mermaid
flowchart LR
    A["Backlog\n(All Ideas & Bugs)"] --> B["Sprint Planning\n(Pick 3-5 Goals)"]
    B --> C["Execution\n(Branch -> Code -> Test)"]
    C --> D["Review & DoD Check\n(Verify & Demo)"]
    D --> E["Release / Merge\n(Clean Main)"]
```

### 2.1 Key Artifacts
1. **Product Backlog:** A single prioritized list of features, bug fixes, and technical debt items.
2. **Milestones / Sprints:** Time-boxed iterations (e.g., 1–2 weeks) focusing on an achievable theme:
   * *Example Milestone 1:* "Decouple Timer Engine & Core State"
   * *Example Milestone 2:* "Stabilize VisionGuard (BlazeFace) & Resource Cleanup"
3. **User Stories:** Requirements written from the user's perspective:
   * *Format:* `As a [user], I want to [action], so that [benefit].`
   * *Acceptance Criteria:* Checklists defining exact expected behavior.

### 2.2 Definition of Ready (DoR) & Definition of Done (DoD)
* **Definition of Ready (DoR):** Before starting a task:
  - [ ] Clear goal and acceptance criteria are written down.
  - [ ] Dependencies are identified.
  - [ ] Edge cases (e.g., app in background, network offline) are considered.
* **Definition of Done (DoD):** Before considering a task complete:
  - [ ] Code compiles with zero TypeScript errors (`tsc --noEmit`).
  - [ ] Unit tests are written and passing.
  - [ ] No `console.log` spam or commented-out dead code.
  - [ ] Changes are committed with standard conventional commit message.

---

## 3. Systematic Problem-Solving & Bug Triage (RCA)

Instead of immediately editing code when a bug appears, follow this 5-stage lifecycle:

```mermaid
flowchart TD
    Step1["1. Triage & Capture\n(Record steps & environment)"] --> Step2["2. Minimal Reproduction\n(Isolate minimal test case)"]
    Step2 --> Step3["3. Root Cause Analysis (5 Whys)\n(Identify architecture fault)"]
    Step3 --> Step4["4. Targeted Fix\n(Smallest clean solution)"]
    Step4 --> Step5["5. Regression Test & Verify\n(Automate so it never returns)"]
```

### 3.1 The 5 Whys Method (Root Cause Analysis)
* **Symptom:** The timer stops ticking when switching tabs.
  * *Why 1?* `setInterval` throttles in the background.
  * *Why 2?* The browser throttles non-active tabs to save battery.
  * *Why 3?* The timer relies on delta increments (`timeLeft - 1`) instead of timestamps.
  * *Why 4?* The timer state was coupled directly to React component render cycles.
  * *Root Cause:* Timer logic lacks an absolute timestamp reference (`targetEndTime - Date.now()`).
  * *Permanent Solution:* Calculate time using Unix timestamps rather than tick counters.

### 3.2 Standard Bug Report Template
Copy and use this template for every bug encountered:

```markdown
### Bug Report: [Short Title]

**Environment:**
- OS: Windows 11
- Mode: Desktop Electron / Web Preview
- Version / Commit: [hash or v0.x]

**1. Steps to Reproduce:**
1. Start Pomodoro session for 25 minutes.
2. Minimize window for 3 minutes.
3. Re-open window.

**2. Expected Behavior:**
Timer shows 22:00 remaining.

**3. Actual Behavior:**
Timer shows 24:45 remaining (ticks were dropped).

**4. Logs / Errors:**
(Paste console output or IPC logs)

**5. Suspected Component / File:**
`App.tsx` or `hooks/useTimer.ts`
```

---

## 4. Software Architecture & Design Principles

### 4.1 SOLID Principles in Frontend & Electron
* **Single Responsibility Principle (SRP):**
  * *Anti-pattern:* `App.tsx` handling routing, audio, timers, watchdog, XP calculations, and modal state (2,200+ lines).
  * *Solution:* Extract dedicated hooks (`usePomodoroEngine`, `useXPTracker`), separate route containers (`AlertWindow`, `WidgetWindow`), and pure utility modules.
* **Open/Closed Principle (OCP):**
  * Adding a new timer mode (e.g., "Deep Flow") shouldn't require modifying 10 different `switch` cases in UI components. Modes should register behavior configs.
* **Dependency Inversion (DIP):**
  * High-level UI components should not directly depend on low-level Electron APIs (`(window as any).electronAPI`). Wrap them in a typed facade service interface (`DesktopBridge`) that provides mock implementations during web development.

### 4.2 Separation of Concerns (Layered Architecture)

```
┌─────────────────────────────────────────────────────────┐
│               1. Presentation Layer (UI)                │
│    React Components, Modals, Framer Motion, Tailwind    │
└────────────────────────────┬────────────────────────────┘
                             │ (Calls hooks & dispatches actions)
┌────────────────────────────▼────────────────────────────┐
│            2. Domain / Application Logic Layer          │
│  Custom Hooks, State Machine, XP Formulas, Streak Rules │
└────────────────────────────┬────────────────────────────┘
                             │ (Reads / writes data & side-effects)
┌────────────────────────────▼────────────────────────────┐
│              3. Infrastructure / Service Layer          │
│    LocalStorage, Electron IPC Bridge, Web Audio, Supabase│
└─────────────────────────────────────────────────────────┘
```

---

## 5. Quality Assurance & Testing Strategy

### 5.1 The Testing Pyramid

```
        /  E2E Tests  \       (Fewest: Verify full Electron window launch)
       /───────────────\
      / Integration Test\     (Medium: Verify Hook + Storage sync)
     /───────────────────\
    /     Unit Tests      \   (Most: Pure math, XP formulas, streaks, time math)
```

1. **Unit Tests (Fast & Deterministic):**
   * Testing pure functions: `calculateSessionXP()`, `calculateVerdict()`, `processDailyUpdates()`.
   * These run in milliseconds and should execute on every commit.
2. **Integration Tests:**
   * Testing state transitions: Starting a timer, pausing, trigger strikes, penalty application.
3. **Smoke / Manual Verification Checklist:**
   * Pre-packaged test checklist before building `.exe` installers.

---

## 6. Version Control & Release Discipline

### 6.1 Branching Strategy (GitHub Flow)
* **`main`**: Always stable and deployable.
* **`feature/<name>`**: New functionality (e.g., `feature/sound-service`).
* **`fix/<name>`**: Bug fixes (e.g., `fix/timer-background-throttle`).
* **`refactor/<name>`**: Code structure improvements without behavioral changes.

### 6.2 Conventional Commits
Use semantic prefix tags for clear history:
* `feat:` A new feature for the user.
* `fix:` A bug fix.
* `refactor:` Code restructuring without changing behavior.
* `test:` Adding or correcting tests.
* `chore:` Build scripts, package updates, configuration.
* `docs:` Documentation changes.

*Example:*
`feat(timer): implement timestamp-based countdown to prevent background drift`

---

## 7. Ethics, Privacy & Security by Design

Because Zenith Focus interacts deeply with user workstations (active window detection, face tracking, AI assistance):

1. **Camera Feed Privacy:**
   * Face detection with TensorFlow/BlazeFace must run **100% client-side in browser memory**.
   * Video frames must never be saved to disk or transmitted over the network.
2. **Process / Window Monitoring Transparency:**
   * Users must have explicit visibility and control over what processes and window titles are tracked.
3. **Secrets Management:**
   * Never commit hardcoded API keys (Cohere, Gemini, Supabase service roles) into git.
   * Use `.env` variables and runtime user settings configured inside the app.
4. **Graceful Degradation:**
   * If the user denies camera access or Electron IPC is missing, the application must degrade gracefully without crashing.

---

## 8. Practical Step-by-Step Implementation Plan

To apply these principles systematically to this repository:

| Phase | Milestone | Primary Deliverables |
| :--- | :--- | :--- |
| **Phase 1** | **Workflow & Tooling Setup** | Set up Vitest test runner, strict TypeScript scripts, and issue backlog. |
| **Phase 2** | **Infrastructure & Services** | Create a typed `electronService` facade and central audio manager (remove `any` casts). |
| **Phase 3** | **Core Domain Extraction** | Extract timer engine, XP math, and streak processing into pure, 100% unit-tested domain modules. |
| **Phase 4** | **Decompose `App.tsx`** | Break the 2,200-line God component into modular window views and clean custom hooks. |
| **Phase 5** | **Hardening & Verification** | Add error boundaries, remove dead code, and verify end-to-end Electron package build. |
