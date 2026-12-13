"use strict";

const assert = require("node:assert/strict");
const game = require("../game.js");

const checks = [];
function check(name, fn) {
  try { fn(); checks.push({ name, passed: true }); }
  catch (error) { checks.push({ name, passed: false, error }); }
}

check("pace constants match the design", () => {
  assert.deepEqual(game.PACE_CONFIG.standard, { flashMs: 450, gapMs: 150, responseMs: 5000 });
  assert.deepEqual(game.PACE_CONFIG.relaxed, { flashMs: 750, gapMs: 200, responseMs: 10000 });
});

check("timing comparison accepts only the explicit 50 ms tolerance", () => {
  const tolerance = game.TIMING_TOLERANCE_MS;
  assert.equal(tolerance, 50);
  assert.equal(game.withinTimingTolerance(5000, 5000, tolerance), true);
  assert.equal(game.withinTimingTolerance(4950, 5000, tolerance), true);
  assert.equal(game.withinTimingTolerance(5050, 5000, tolerance), true);
  assert.equal(game.withinTimingTolerance(4949, 5000, tolerance), false);
  assert.equal(game.withinTimingTolerance(5051, 5000, tolerance), false);
  assert.equal(game.withinTimingTolerance(4500, game.PACE_CONFIG.standard.responseMs, tolerance), false);
});

check("deadline includes the exact boundary and expires at or beyond it", () => {
  assert.equal(game.isResponseExpired(4999.99, 5000), false);
  assert.equal(game.isResponseExpired(5000, 5000), true);
  assert.equal(game.isResponseExpired(6000, 5000), true);
  assert.equal(game.isResponseExpired(NaN, 5000), true);
});

check("round sequence lengths are 2, 2, 3, 3, 4, 4", () => {
  assert.deepEqual(game.ROUND_LENGTHS, [2, 2, 3, 3, 4, 4]);
  assert.deepEqual(game.ROUND_LENGTHS.map((_, index) => game.getNextRoundLength(index)), [2, 2, 3, 3, 4, 4]);
  assert.equal(game.getNextRoundLength(6), null);
});

check("cue generation uses only gates 1 through 4 and prevents adjacent duplicates", () => {
  let seed = 0;
  for (let i = 0; i < 24; i += 1) {
    const sequence = game.generateCueSequence(80, () => ((seed++ * 37) % 101) / 101);
    assert.equal(sequence.length, 80);
    assert.ok(sequence.every((gate) => Number.isInteger(gate) && gate >= 1 && gate <= 4));
    assert.ok(sequence.every((gate, index) => index === 0 || gate !== sequence[index - 1]));
  }
});

check("cue generator handles empty input and rejects invalid lengths", () => {
  assert.deepEqual(game.generateCueSequence(0), []);
  assert.throws(() => game.generateCueSequence(-1), RangeError);
  assert.throws(() => game.generateCueSequence(1.5), RangeError);
});

check("only a complete matching sequence scores 100 points", () => {
  assert.deepEqual(game.evaluateRound([1, 3], [1, 3]), { correct: true, points: 100 });
  assert.deepEqual(game.evaluateRound([1, 3], [1, 2]), { correct: false, points: 0 });
  assert.deepEqual(game.evaluateRound([1, 3], [1]), { correct: false, points: 0 });
  assert.deepEqual(game.evaluateRound([1, 3], [1, 3, 4]), { correct: false, points: 0 });
});

check("six complete rounds total exactly 600 points", () => {
  const results = game.ROUND_LENGTHS.map((length) => game.evaluateRound(Array(length).fill(1), Array(length).fill(1)));
  assert.equal(results.reduce((sum, result) => sum + result.points, 0), 600);
});

check("best-score validation accepts only two valid per-pace scores", () => {
  assert.deepEqual(game.validateBestScores({ standard: 600, relaxed: 200 }), { standard: 600, relaxed: 200 });
  assert.equal(game.validateBestScores({ standard: 50, relaxed: 200 }), null);
  assert.equal(game.validateBestScores({ standard: 700, relaxed: 0 }), null);
  assert.equal(game.validateBestScores({ standard: 0, relaxed: "100" }), null);
  assert.equal(game.validateBestScores({ standard: 0 }), null);
});

check("new-player reset restores ready/Standard state and leaves records external", () => {
  const bestScores = { standard: 500, relaxed: 200 };
  const run = game.resetRun();
  assert.deepEqual(run, { phase: "ready", pace: "standard", roundIndex: 0, score: 0, roundsCorrect: 0, sequence: [], answerIndex: 0 });
  assert.deepEqual(bestScores, { standard: 500, relaxed: 200 });
});

const passed = checks.filter((result) => result.passed).length;
const failed = checks.length - passed;
for (const result of checks) {
  process.stdout.write(`${result.passed ? "PASS" : "FAIL"} ${result.name}${result.error ? `: ${result.error.message}` : ""}\n`);
}
process.stdout.write(`Checks: ${passed} passed, ${failed} failed, ${checks.length} total\n`);
process.exitCode = failed === 0 ? 0 : 1;
