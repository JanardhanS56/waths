# Waths Arena Hardening Design Spec

**Date:** 2026-12-01  
**Branch:** `unslop/micro-commits`  
**Stack:** Browser ES5/IIFE scripts (`static/arena-common.js`, `static/app.js`, `static/roleplay.js`) tested via Node `vm` (`tests/test_arena_common.mjs`).

## Intent & Why

The unslop visual passes updated the UI structure and added the comparative score lead bar (`#scoreLeadN` / `#scoreLeadP`), while leaving edge-case bugs and untested logic in the shared arena runtime:

1. Stopping a roleplay match midway disables `#exportBtn`, discarding interim transcript export (`static/roleplay.js`).
2. `resetSimulation` and `startSimulation` do not clear `nTokens` / `pTokens`, leaking token telemetry across matches, and a pending 700ms `autoAdvanceToggle` timer can still fire after `resetSimulation` clears `STATE.isFinished` back to `false`.
3. `tests/test_arena_common.mjs` only exercises `escapeHtml`, `evaluateMatchEnd`, and `saveWinStat` — leaving `updateScoreboardUI`, score lead shares, round clamping, API key readiness, and Markdown transcript export unverified.

## Goals

- Extract pure, deterministic helpers in `static/arena-common.js` (`computeScoreLeadShare`, `buildTranscriptMarkdown`, `clampRoundLimit`, `canExecuteTurn`, `resetTokenTotals`, `shouldEnableExport`) with zero external dependencies.
- Fix interim transcript export on halted roleplay matches, stale auto-advance timers on stop/reset, and token counter leaks across matches.
- Cover every helper and UI state transition with Red-Green TDD tests in `tests/test_arena_common.mjs`.

## Non-Goals & Anti-Goals

- Do not rewrite the IIFE `window.WathsArena` module pattern into ES modules (the HTML pages load classic `<script>` tags).
- Do not change Flask backend routes or API schemas in `server.py`.

## Approaches Considered

1. **Pure helpers inside `window.WathsArena` + `vm` unit tests (Recommended):** Keep classic `<script>` loading intact, export pure helpers on `window.WathsArena`, and exercise both pure logic and lightweight DOM stubs in `tests/test_arena_common.mjs`. Zero build step, matches existing test harness.
2. **ES module migration + bundler/JSDOM:** Requires refactoring all HTML script tags and adding npm dependencies (`package.json` does not exist). Overkill for this codebase.

## Constraints

- Zero new runtime or dev dependencies (Node built-ins `node:assert/strict`, `node:fs`, `node:vm` only).
- All existing `window.WathsArena` public function names and DOM IDs stay backwards-compatible.
- Every task follows Red → Green → Commit micro-commits.
