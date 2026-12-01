import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const elements = new Map();
const makeEl = () => ({
  textContent: "",
  style: {},
  classList: {
    _set: new Set(),
    toggle(name, force) {
      if (force === undefined) {
        if (this._set.has(name)) this._set.delete(name);
        else this._set.add(name);
      } else if (force) {
        this._set.add(name);
      } else {
        this._set.delete(name);
      }
    },
    contains(name) {
      return this._set.has(name);
    }
  }
});

const store = new Map();
const sandbox = {
  window: {},
  document: {
    getElementById: (id) => (elements.has(id) ? elements.get(id) : null),
    addEventListener: () => {}
  },
  localStorage: {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v))
  }
};
sandbox.window = sandbox;

const code = fs.readFileSync("static/arena-common.js", "utf8");
vm.runInNewContext(code, sandbox);

const {
  escapeHtml,
  evaluateMatchEnd,
  saveWinStat,
  getStoredStats,
  computeScoreLeadShare,
  updateScoreboardUI,
  buildTranscriptMarkdown,
  clampRoundLimit,
  checkApiKeyReadiness,
  canExecuteTurn,
  canScoreTurn,
  isActiveMatchGeneration,
  resetTokenTotals,
  shouldEnableExport
} = sandbox.window.WathsArena;

assert.equal(escapeHtml(`<script>"'&`), "&lt;script&gt;&quot;&#039;&amp;");

const norm = (v) => JSON.parse(JSON.stringify(v));

assert.deepEqual(
  norm(evaluateMatchEnd({ maxRounds: 5, nMsgsCount: 3, pMsgsCount: 2, nScoreTotal: 30, pScoreTotal: 20 })),
  { ended: false }
);

assert.deepEqual(
  norm(evaluateMatchEnd({ maxRounds: 5, nMsgsCount: 4, pMsgsCount: 4, nScoreTotal: 40, pScoreTotal: 20 })),
  { ended: true, type: "concede", concedingBot: "P Waths", winningBot: "N Waths" }
);

assert.deepEqual(
  norm(evaluateMatchEnd({ maxRounds: 5, nMsgsCount: 5, pMsgsCount: 5, nScoreTotal: 35, pScoreTotal: 35 })),
  { ended: true, type: "normal" }
);

saveWinStat("test_stats", "N Waths");
saveWinStat("test_stats", "Tie");
assert.deepEqual(norm(getStoredStats("test_stats")), { nWins: 1, pWins: 0, ties: 1, totalMatches: 2 });

assert.deepEqual(norm(computeScoreLeadShare(0, 0)), { nShare: 50, pShare: 50 });
assert.deepEqual(norm(computeScoreLeadShare(30, 10)), { nShare: 75, pShare: 25 });
assert.deepEqual(norm(computeScoreLeadShare(-5, 10)), { nShare: 0, pShare: 100 });

const nScoreEl = makeEl();
const pScoreEl = makeEl();
const nAvgEl = makeEl();
const pAvgEl = makeEl();
const nMsgsEl = makeEl();
const pMsgsEl = makeEl();
const leaderChip = makeEl();
const nCard = makeEl();
const pCard = makeEl();
const leadN = makeEl();
const leadP = makeEl();
elements.set("scoreLeadN", leadN);
elements.set("scoreLeadP", leadP);

updateScoreboardUI({
  state: {
    maxRounds: 10,
    nScoreTotal: 24,
    pScoreTotal: 16,
    nMsgsCount: 3,
    pMsgsCount: 2,
    currentTurn: "N Waths"
  },
  nScoreEl, pScoreEl, nAvgEl, pAvgEl, nMsgsEl, pMsgsEl, leaderChip, nCard, pCard,
  nLabel: "N Waths",
  pLabel: "P Waths"
});

assert.equal(nScoreEl.textContent, 24);
assert.equal(pScoreEl.textContent, 16);
assert.equal(nAvgEl.textContent, "8.0");
assert.equal(pAvgEl.textContent, "8.0");
assert.equal(leaderChip.textContent, "N Waths leads (+8)");
assert.equal(leaderChip.style.color, "var(--accent)");
assert.equal(leadN.style.width, "60%");
assert.equal(leadP.style.width, "40%");
assert.equal(nCard.classList.contains("active-turn"), true);
assert.equal(pCard.classList.contains("active-turn"), false);

updateScoreboardUI({
  state: {
    maxRounds: 10,
    nScoreTotal: 10,
    pScoreTotal: 20,
    nMsgsCount: 2,
    pMsgsCount: 2,
    currentTurn: "P Waths"
  },
  nScoreEl, pScoreEl, nAvgEl, pAvgEl, nMsgsEl, pMsgsEl, leaderChip, nCard, pCard,
  nLabel: "N Waths",
  pLabel: "P Waths"
});
assert.equal(leaderChip.textContent, "P Waths leads (+10)");
assert.equal(leaderChip.style.color, "var(--text-2)");
assert.equal(pCard.classList.contains("active-turn"), true);

updateScoreboardUI({
  state: {
    maxRounds: 10,
    nScoreTotal: 15,
    pScoreTotal: 15,
    nMsgsCount: 2,
    pMsgsCount: 2,
    currentTurn: null
  },
  nScoreEl, pScoreEl, nAvgEl, pAvgEl, nMsgsEl, pMsgsEl, leaderChip, nCard, pCard,
  nLabel: "N Waths",
  pLabel: "P Waths"
});
assert.equal(leaderChip.textContent, "Tie (15 - 15)");
assert.equal(leaderChip.style.color, "var(--text-3)");
assert.equal(leadN.style.width, "50%");

const fakeFeed = {
  querySelectorAll: () => [
    {
      classList: { contains: (c) => c === "system-pill" },
      textContent: "Match started"
    },
    {
      classList: { contains: () => false },
      querySelector: (sel) => {
        if (sel === ".msg-author") return { textContent: "N Waths" };
        if (sel === ".msg-text") return { textContent: "Hello world" };
        if (sel === ".rated-pill") return { textContent: "Score: 8 / 10" };
        return null;
      }
    }
  ]
};

assert.equal(
  buildTranscriptMarkdown(fakeFeed, "Dialogue Benchmark: AI"),
  "# Dialogue Benchmark: AI\n\n> Match started\n\n**N Waths**: Hello world\n_Score: 8 / 10_\n"
);
assert.equal(buildTranscriptMarkdown({ querySelectorAll: () => [] }, "Empty"), "# Empty\n");

const unratedFeed = {
  querySelectorAll: () => [
    { classList: { contains: (c) => c === "system-pill" } },
    {
      classList: { contains: () => false },
      querySelector: (sel) => (sel === ".msg-text" ? { textContent: "Unrated reply" } : null)
    }
  ]
};
assert.equal(
  buildTranscriptMarkdown(unratedFeed, "Unrated"),
  "# Unrated\n\n> \n\n**Actor**: Unrated reply\n"
);

assert.equal(clampRoundLimit("abc"), null);
assert.equal(clampRoundLimit(0), 1);
assert.equal(clampRoundLimit(-3), 1);
assert.equal(clampRoundLimit(25), 20);
assert.equal(clampRoundLimit("12"), 12);

const readinessStatus = makeEl();
readinessStatus.textContent = "Ready";
checkApiKeyReadiness(
  { "N Waths": { has_key: true }, "P Waths": { has_key: false } },
  readinessStatus
);
assert.equal(readinessStatus.textContent, "Missing API key in .env for: P Waths");

const okStatus = makeEl();
okStatus.textContent = "Ready";
checkApiKeyReadiness(
  { "N Waths": { has_key: true }, "P Waths": { has_key: true } },
  okStatus
);
assert.equal(okStatus.textContent, "Ready");

assert.equal(canExecuteTurn({ isSimulating: false, isFinished: false }), false);
assert.equal(canExecuteTurn({ isSimulating: true, isFinished: true }), false);
assert.equal(canExecuteTurn({ isSimulating: true, isFinished: false }), true);
assert.equal(canExecuteTurn(null), false);

const tokA = resetTokenTotals();
const tokB = resetTokenTotals();
assert.deepEqual(norm(tokA), { prompt: 0, completion: 0, total: 0 });
tokA.total = 42;
assert.equal(tokB.total, 0);

assert.equal(shouldEnableExport({ nMsgsCount: 0, pMsgsCount: 0 }), false);
assert.equal(shouldEnableExport({ nMsgsCount: 1, pMsgsCount: 0 }), true);
assert.equal(shouldEnableExport({ nMsgsCount: 0, pMsgsCount: 2 }), true);
assert.equal(shouldEnableExport(null), false);

assert.equal(canScoreTurn({ isSimulating: true, isFinished: false, activeAwaitingScore: true }), true);
assert.equal(canScoreTurn({ isSimulating: false, isFinished: true, activeAwaitingScore: true }), false);
assert.equal(canScoreTurn({ isSimulating: true, isFinished: false, activeAwaitingScore: false }), false);
assert.equal(canScoreTurn(null), false);

assert.equal(isActiveMatchGeneration({ isSimulating: true, isFinished: false, matchGeneration: 2 }, 2), true);
assert.equal(isActiveMatchGeneration({ isSimulating: true, isFinished: false, matchGeneration: 3 }, 2), false);
assert.equal(isActiveMatchGeneration({ isSimulating: false, isFinished: true, matchGeneration: 2 }, 2), false);
assert.equal(isActiveMatchGeneration(null, 1), false);

console.log("arena-common.js tests passed");
