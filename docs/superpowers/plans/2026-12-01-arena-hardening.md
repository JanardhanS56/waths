# Waths Arena Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or subagent-driven-development) to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Harden Waths Arena client state, transcript export, and timer guards with pure helpers and full Red-Green TDD unit test coverage.

**Architecture:** Extract pure, deterministic functions into `window.WathsArena` inside `static/arena-common.js`, wire them into `static/app.js` and `static/roleplay.js`, and exercise every behavior and edge case in `tests/test_arena_common.mjs` via Node `vm`.

**Tech Stack:** Vanilla JavaScript (IIFE `window.WathsArena`), Node.js `node:assert/strict` + `node:vm` test harness.

**Spec:** [docs/superpowers/specs/2026-12-01-arena-hardening-design.md](docs/superpowers/specs/2026-12-01-arena-hardening-design.md)

## Global Constraints

- Zero external npm dependencies; tests must run cleanly with `node tests/test_arena_common.mjs`.
- Preserve all existing `window.WathsArena` method signatures and HTML element IDs.
- Follow Red → Verify Fail → Green → Verify Pass → Commit for every task.

## Review Focus

- `0 / 0` scores in `computeScoreLeadShare` must return `{ nShare: 50, pShare: 50 }` rather than `NaN`.
- Negative or `NaN` round counts in `clampRoundLimit` must return `null` (ignore invalid input) or clamp `[1, 20]` cleanly without mutating to `NaN`.
- `buildTranscriptMarkdown` on a feed with zero messages/system pills must still return `[ "# <title>", "" ]` cleanly without throwing on missing child selectors.
- Pending 700ms auto-advance `setTimeout` callbacks must be cancelled on both `stopSimulationMidway` and `resetSimulation`, and `canExecuteTurn` must reject execution when `!state.isSimulating || state.isFinished`.
- Halting a roleplay match midway must keep `#exportBtn` enabled whenever at least one actor message has been rendered (`nMsgsCount + pMsgsCount > 0`).

---

### Task 1: `computeScoreLeadShare` & Scoreboard UI Tests

**Files:**
- Modify: `static/arena-common.js`
- Test: `tests/test_arena_common.mjs`

**Interfaces:**
- Produces: `computeScoreLeadShare(nScore: number, pScore: number) -> { nShare: number, pShare: number }`

- [ ] **Step 1: Write the failing test**
  Assert `computeScoreLeadShare(0, 0)` → `{ nShare: 50, pShare: 50 }`, `computeScoreLeadShare(30, 10)` → `{ nShare: 75, pShare: 25 }`, `computeScoreLeadShare(-5, 10)` → `{ nShare: 0, pShare: 100 }`, and verify `updateScoreboardUI` updates `#nScore`, `#pScore`, `#nAvg`, `#pAvg`, `#leaderChip`, `#scoreLeadN`, `#scoreLeadP`, and `active-turn`.
- [ ] **Step 2: Run test to verify it fails**
  Run: `node tests/test_arena_common.mjs` — Expected: FAIL (`computeScoreLeadShare is not a function`).
- [ ] **Step 3: Implement `computeScoreLeadShare` in `static/arena-common.js` and reuse in `updateScoreboardUI`**
- [ ] **Step 4: Run test to verify it passes**
  Run: `node tests/test_arena_common.mjs` — Expected: PASS.
- [ ] **Step 5: Commit**
  `git commit -m "feat(arena): extract and test computeScoreLeadShare with scoreboard UI tests"`

---

### Task 2: `buildTranscriptMarkdown` Extraction & Tests

**Files:**
- Modify: `static/arena-common.js`
- Test: `tests/test_arena_common.mjs`

**Interfaces:**
- Produces: `buildTranscriptMarkdown(chatFeed: Element, metaTitle: string) -> string`

- [ ] **Step 1: Write the failing test**
  Assert `buildTranscriptMarkdown` formats `.system-pill` as `> ...`, `.msg-row` with `.msg-author`, `.msg-text`, and `.rated-pill` as `**Author**: text` + `_Score_`, and handles an empty feed without throwing.
- [ ] **Step 2: Run test to verify it fails**
  Run: `node tests/test_arena_common.mjs` — Expected: FAIL (`buildTranscriptMarkdown is not a function`).
- [ ] **Step 3: Implement `buildTranscriptMarkdown` in `static/arena-common.js` and call it from `exportTranscript`**
- [ ] **Step 4: Run test to verify it passes**
  Run: `node tests/test_arena_common.mjs` — Expected: PASS.
- [ ] **Step 5: Commit**
  `git commit -m "refactor(arena): extract and test buildTranscriptMarkdown helper"`

---

### Task 3: `clampRoundLimit` & `checkApiKeyReadiness` Tests

**Files:**
- Modify: `static/arena-common.js`
- Test: `tests/test_arena_common.mjs`

**Interfaces:**
- Produces: `clampRoundLimit(rawVal: string | number) -> number | null`

- [ ] **Step 1: Write the failing test**
  Assert `clampRoundLimit("abc")` → `null`, `clampRoundLimit(0)` → `1`, `clampRoundLimit(25)` → `20`, `clampRoundLimit("12")` → `12`, and `checkApiKeyReadiness` populates `turnStatusEl.textContent` only when `has_key === false`.
- [ ] **Step 2: Run test to verify it fails**
  Run: `node tests/test_arena_common.mjs` — Expected: FAIL (`clampRoundLimit is not a function`).
- [ ] **Step 3: Implement `clampRoundLimit` in `static/arena-common.js` and reuse in `bindLimitControls`**
- [ ] **Step 4: Run test to verify it passes**
  Run: `node tests/test_arena_common.mjs` — Expected: PASS.
- [ ] **Step 5: Commit**
  `git commit -m "test(arena): add clampRoundLimit helper and checkApiKeyReadiness tests"`

---

### Task 4: Turn Execution Guard & Token Reset (`canExecuteTurn`, `resetTokenTotals`)

**Files:**
- Modify: `static/arena-common.js`, `static/app.js`, `static/roleplay.js`
- Test: `tests/test_arena_common.mjs`

**Interfaces:**
- Produces:
  - `canExecuteTurn(state: { isSimulating: boolean, isFinished: boolean }) -> boolean`
  - `resetTokenTotals() -> { prompt: number, completion: number, total: number }`

- [ ] **Step 1: Write the failing test**
  Assert `canExecuteTurn({ isSimulating: false, isFinished: false })` → `false` (prevents stale timer firing after Reset), `canExecuteTurn({ isSimulating: true, isFinished: true })` → `false`, `canExecuteTurn({ isSimulating: true, isFinished: false })` → `true`, and `resetTokenTotals()` returns fresh `{ prompt: 0, completion: 0, total: 0 }` objects.
- [ ] **Step 2: Run test to verify it fails**
  Run: `node tests/test_arena_common.mjs` — Expected: FAIL (`canExecuteTurn is not a function`).
- [ ] **Step 3: Implement `canExecuteTurn` & `resetTokenTotals` in `static/arena-common.js`; wire timer cancellation (`clearTimeout(STATE.autoAdvanceTimer)`), `canExecuteTurn(STATE)`, and `resetTokenTotals()` in `static/app.js` and `static/roleplay.js`**
- [ ] **Step 4: Run test to verify it passes**
  Run: `node tests/test_arena_common.mjs` — Expected: PASS.
- [ ] **Step 5: Commit**
  `git commit -m "fix(arena): guard stale auto-advance timers and reset match tokens"`

---

### Task 5: Preserve Interim Transcript Export on Roleplay Stop

**Files:**
- Modify: `static/arena-common.js`, `static/roleplay.js`
- Test: `tests/test_arena_common.mjs`

**Interfaces:**
- Produces: `shouldEnableExport(state: { nMsgsCount: number, pMsgsCount: number }) -> boolean`

- [ ] **Step 1: Write the failing test**
  Assert `shouldEnableExport({ nMsgsCount: 0, pMsgsCount: 0 })` → `false` and `shouldEnableExport({ nMsgsCount: 1, pMsgsCount: 0 })` → `true`.
- [ ] **Step 2: Run test to verify it fails**
  Run: `node tests/test_arena_common.mjs` — Expected: FAIL (`shouldEnableExport is not a function`).
- [ ] **Step 3: Implement `shouldEnableExport` in `static/arena-common.js` and update `stopSimulationMidway` in `static/roleplay.js` to set `exportBtn.disabled = !window.WathsArena.shouldEnableExport(STATE)`**
- [ ] **Step 4: Run test to verify it passes**
  Run: `node tests/test_arena_common.mjs` — Expected: PASS.
- [ ] **Step 5: Commit**
  `git commit -m "fix(roleplay): keep transcript export enabled after halting match"`
