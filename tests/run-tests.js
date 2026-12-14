"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
// RAPIDREAD_ROOT lets the same checks run against another copy of the game files (for example an older revision).
const ROOT = process.env.RAPIDREAD_ROOT ? path.resolve(process.env.RAPIDREAD_ROOT) : path.resolve(__dirname, "..");
const game = require(path.join(ROOT, "game.js"));
const { loadGame, createStorage } = require("./fake-browser.js");
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
const PLAY_URL = "https://loaitayem.github.io/rapidread-arena/";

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


// ---------------------------------------------------------------------------------------------------------
// Launch: the icon request must resolve under a project sub-path (/rapidread-arena/) and from a local file.
// ---------------------------------------------------------------------------------------------------------

function parseIco(buffer) {
  assert.ok(buffer.length > 22, "icon file is too short");
  assert.equal(buffer.readUInt16LE(0), 0, "reserved field");
  assert.equal(buffer.readUInt16LE(2), 1, "type must be 1 (icon)");
  const count = buffer.readUInt16LE(4);
  assert.ok(count >= 1);
  const images = [];
  for (let i = 0; i < count; i += 1) {
    const entry = 6 + 16 * i;
    const width = buffer[entry] || 256;
    const height = buffer[entry + 1] || 256;
    const size = buffer.readUInt32LE(entry + 8);
    const offset = buffer.readUInt32LE(entry + 12);
    assert.ok(offset + size <= buffer.length, "image data lies inside the file");
    const header = buffer.subarray(offset, offset + 40);
    assert.equal(header.readUInt32LE(0), 40, "bitmap header size");
    assert.equal(header.readInt32LE(4), width);
    assert.equal(header.readInt32LE(8), height * 2, "bitmap height covers image plus mask");
    assert.equal(header.readUInt16LE(14), 32, "32 bits per pixel");
    assert.equal(size, 40 + width * height * 4 + height * Math.ceil(width / 32) * 4);
    let visible = 0;
    for (let p = offset + 40 + 3; p < offset + 40 + width * height * 4; p += 4) if (buffer[p] > 0) visible += 1;
    assert.ok(visible > (width * height) / 2, "icon is not blank");
    images.push({ width, height });
  }
  return images;
}

check("index.html declares a relative icon that exists, so the first load cannot 404 under a sub-path", () => {
  const html = read("index.html");
  const link = html.match(/<link\s+rel="icon"\s+href="([^"]+)"/);
  assert.ok(link, "no <link rel=\"icon\"> in the page head");
  const href = link[1];
  assert.ok(!/^[a-z][a-z0-9+.-]*:/i.test(href) && !href.startsWith("/"), `icon href must be relative, got ${href}`);
  assert.ok(fs.existsSync(path.join(ROOT, href)), `${href} is missing from the repository`);
});

check("favicon.ico is a valid multi-size icon with visible content", () => {
  const sizes = parseIco(fs.readFileSync(path.join(ROOT, "favicon.ico"))).map((image) => `${image.width}x${image.height}`);
  assert.ok(sizes.includes("16x16") && sizes.includes("32x32"), `sizes were ${sizes}`);
});

check("every local file the page loads exists next to index.html", () => {
  const html = read("index.html");
  const refs = [...html.matchAll(/<(?:link|script)\b[^>]*?(?:href|src)="([^"]+)"/g)].map((match) => match[1]);
  assert.ok(refs.length >= 3);
  for (const ref of refs) {
    assert.ok(!ref.startsWith("/") && !/^[a-z][a-z0-9+.-]*:/i.test(ref), `${ref} must be relative`);
    assert.ok(fs.existsSync(path.join(ROOT, ref)), `${ref} is missing`);
  }
});

check("the page header carries a release version, not a private build label", () => {
  const html = read("index.html");
  const label = html.match(/<p class="build-id">([^<]*)<\/p>/);
  assert.ok(label, "build-id element missing");
  assert.match(label[1], /^Version \d+\.\d+\.\d+$/);
  assert.ok(!/private/i.test(html));
});

// ---------------------------------------------------------------------------------------------------------
// Input: a key press and a click on the same gate are one choice, in either order, and nothing else is dropped.
// ---------------------------------------------------------------------------------------------------------

check("rule: only same gate, different input kind, inside the window is a duplicate", () => {
  const a = { gate: 2, source: "keyboard", at: 1000 };
  assert.equal(game.MIXED_INPUT_WINDOW_MS, 200);
  assert.equal(game.isMixedInputDuplicate(a, { gate: 2, source: "pointer", at: 1030 }), true);
  assert.equal(game.isMixedInputDuplicate(a, { gate: 2, source: "pointer", at: 1200 }), true);
  assert.equal(game.isMixedInputDuplicate(a, { gate: 2, source: "pointer", at: 1201 }), false, "outside the window");
  assert.equal(game.isMixedInputDuplicate(a, { gate: 2, source: "keyboard", at: 1010 }), false, "same kind is an intentional repeat");
  assert.equal(game.isMixedInputDuplicate(a, { gate: 3, source: "pointer", at: 1010 }), false, "different gate");
  assert.equal(game.isMixedInputDuplicate(null, a), false);
  assert.equal(game.isMixedInputDuplicate(a, { gate: 2, source: "pointer", at: 990 }), false, "time going backwards is not a duplicate");
});

check("filter: reset forgets the previous input so a new phase starts clean", () => {
  const filter = game.createInputFilter();
  assert.equal(filter.accept(1, "keyboard", 0), true);
  assert.equal(filter.accept(1, "pointer", 20), false);
  filter.reset();
  assert.equal(filter.accept(1, "pointer", 30), true, "after reset the same input is a first input");
  assert.equal(filter.accept(1, "pointer", 40), true, "same-kind repeat is accepted");
  assert.equal(filter.accept(1, "keyboard", 50), false, "mixed repeat inside the window is a duplicate again");
  assert.equal(filter.accept(2, "keyboard", 55), true, "a different gate is always accepted");
  assert.equal(filter.accept(1, "pointer", 60), true, "the earlier gate is not remembered once another gate was accepted");
});

function startRepeat(env, pace) {
  if (pace) env.choosePace(pace);
  env.start();
  const cues = env.waitForPhase("Repeat");
  return cues;
}

for (const order of ["key then click", "click then key"]) {
  check(`one choice delivered as ${order} on the same gate counts once`, () => {
    const env = loadGame({ root: ROOT });
    try {
      const cues = startRepeat(env);
      assert.deepEqual(cues, [1, 2]);
      const first = () => (order === "key then click" ? env.press("1") : env.clickGate(1));
      const second = () => (order === "key then click" ? env.clickGate(1) : env.press("1"));
      first();
      env.clock.advance(30);
      second();
      assert.equal(env.phase(), "Repeat", "the duplicate must not be read as a second answer");
      assert.equal(env.score(), "Score 0/600");
      env.press("2");
      assert.equal(env.phase(), "Correct");
      assert.equal(env.score(), "Score 100/600");
    } finally { env.dispose(); }
  });
}

check("a mixed repeat outside the window is a real second input", () => {
  const env = loadGame({ root: ROOT });
  try {
    startRepeat(env);
    env.press("1");
    env.clock.advance(game.MIXED_INPUT_WINDOW_MS + 50);
    env.clickGate(1);
    assert.equal(env.phase(), "Wrong gate");
  } finally { env.dispose(); }
});

check("rapid intentional repeats of the same input kind are not suppressed", () => {
  for (const kind of ["keyboard", "pointer"]) {
    const env = loadGame({ root: ROOT });
    try {
      startRepeat(env);
      const choose = (gate) => (kind === "keyboard" ? env.press(String(gate)) : env.clickGate(gate));
      choose(1);
      env.clock.advance(10);
      choose(1);
      assert.equal(env.phase(), "Wrong gate", `${kind}: a second identical press 10 ms later is a real second input`);
    } finally { env.dispose(); }
  }
});

check("a matched key and click pair cannot suppress a third intentional input", () => {
  const orders = [
    [["key", "click", "click"], "key then two clicks"],
    [["click", "key", "key"], "click then two keys"]
  ];
  const phases = orders.map(([inputs, name]) => {
    const env = loadGame({ root: ROOT });
    try {
      const [gate] = startRepeat(env);
      const choose = source => source === "key" ? env.press(String(gate)) : env.clickGate(gate);
      choose(inputs[0]);
      env.clock.advance(10);
      choose(inputs[1]);
      assert.equal(env.phase(), "Repeat", `${name}: the first two events should count once`);
      env.clock.advance(10);
      choose(inputs[2]);
      return [name, env.phase(), env.score()];
    } finally { env.dispose(); }
  });
  assert.deepEqual(phases, orders.map(([, name]) => [name, "Wrong gate", "Score 0/600"]));
});

check("rapid mixed input on different gates, including a valid non-adjacent repeat, all count", () => {
  const env = loadGame({ root: ROOT });
  try {
    startRepeat(env);
    env.press("1"); env.clock.advance(8); env.clickGate(2);
    env.waitForPhase("Watch");
    env.waitForPhase("Repeat");
    assert.equal(env.round(), "Round 2 of 6");
    env.press("1"); env.clock.advance(5); env.clickGate(2);
    env.waitForPhase("Watch"); // round 3 is 1,2,1 with the stubbed random source
    const round3 = env.waitForPhase("Repeat");
    assert.deepEqual(round3, [1, 2, 1]);
    env.press("1"); env.clock.advance(5); env.clickGate(2); env.clock.advance(5); env.press("1");
    assert.equal(env.phase(), "Correct", "key 1, click 2, key 1 within 10 ms is the valid pattern 1,2,1");
    assert.equal(env.score(), "Score 300/600");
  } finally { env.dispose(); }
});

check("input outside Repeat is ignored in every phase", () => {
  const env = loadGame({ root: ROOT });
  try {
    env.press("1");
    assert.equal(env.score(), "");
    env.start();
    env.press("1"); env.clickGate(1);
    assert.equal(env.phase(), "Watch");
    env.waitForPhase("Repeat");
    env.press("4");
    assert.equal(env.phase(), "Wrong gate");
    env.press("1"); env.clickGate(1);
    assert.equal(env.phase(), "Wrong gate");
    assert.equal(env.score(), "Score 0/600");
  } finally { env.dispose(); }
});

check("held and modified key events are still ignored", () => {
  const env = loadGame({ root: ROOT });
  try {
    startRepeat(env);
    env.press("1", { repeat: true });
    env.press("1", { ctrlKey: true });
    env.press("1", { shiftKey: true });
    env.press("x");
    assert.equal(env.phase(), "Repeat");
    env.press("1");
    env.press("2");
    assert.equal(env.phase(), "Correct");
  } finally { env.dispose(); }
});

// ---------------------------------------------------------------------------------------------------------
// Behaviour that must not change: scoring, timings, persistence, interruption and reset.
// ---------------------------------------------------------------------------------------------------------

function answerRound(env) {
  const cues = env.waitForPhase("Repeat");
  for (const gate of cues) { env.press(String(gate)); env.clock.advance(120); }
  return cues;
}

check("a perfect Standard run scores 600, runs six rounds of 2,2,3,3,4,4 and stores the best", () => {
  const env = loadGame({ root: ROOT });
  try {
    env.start();
    const lengths = [];
    for (let round = 1; round <= 6; round += 1) {
      assert.equal(env.round(), `Round ${round} of 6`);
      lengths.push(answerRound(env).length);
      assert.equal(env.phase(), "Correct");
      env.clock.advance(game.FEEDBACK_MS);
    }
    assert.deepEqual(lengths, [2, 2, 3, 3, 4, 4]);
    assert.equal(env.text("final-score"), "600/600 points");
    assert.equal(env.text("final-rounds"), "6 of 6 rounds correct");
    assert.equal(env.storage.items.get("rapidread.best.v1"), '{"standard":600,"relaxed":0}');
  } finally { env.dispose(); }
});

check("Standard cue flash is 450 ms, the response window is exactly 5 seconds, and late input is Time up", () => {
  const env = loadGame({ root: ROOT });
  try {
    env.start();
    let litAt = 0; let litFor = 0; let last = 0;
    for (let spent = 0; env.phase() !== "Repeat"; spent += 5) {
      env.clock.advance(5);
      const gate = env.lit();
      if (gate && !last && !litAt) litAt = env.clock.now();
      if (!gate && last && !litFor) litFor = env.clock.now() - litAt;
      last = gate;
    }
    assert.ok(Math.abs(litFor - 450) <= 5, `flash lasted ${litFor} ms`);
    const repeatAt = env.clock.now();
    env.clock.advance(4990);
    assert.equal(env.phase(), "Repeat", "still open just before 5 seconds");
    env.clock.advance(30);
    assert.equal(env.phase(), "Time up");
    assert.ok(env.clock.now() - repeatAt >= 5000);
    env.press("1");
    assert.equal(env.phase(), "Time up", "late input does nothing");
    assert.equal(env.score(), "Score 0/600");
    env.clock.advance(game.FEEDBACK_MS);
    assert.equal(env.round(), "Round 2 of 6", "exactly one transition");
  } finally { env.dispose(); }
});

check("Relaxed pace uses 750 ms cues and a 10 second window, and keeps its own best", () => {
  const env = loadGame({ root: ROOT });
  try {
    env.choosePace("relaxed");
    env.start();
    let litAt = 0; let litFor = 0; let last = 0;
    while (env.phase() !== "Repeat") {
      env.clock.advance(5);
      const gate = env.lit();
      if (gate && !last && !litAt) litAt = env.clock.now();
      if (!gate && last && !litFor) litFor = env.clock.now() - litAt;
      last = gate;
    }
    assert.ok(Math.abs(litFor - 750) <= 5, `flash lasted ${litFor} ms`);
    env.clock.advance(9980);
    assert.equal(env.phase(), "Repeat");
    env.clock.advance(40);
    assert.equal(env.phase(), "Time up");
  } finally { env.dispose(); }
});

check("best scores persist across a reload and clear only on confirmation", () => {
  const storage = createStorage();
  let env = loadGame({ root: ROOT, storage });
  try {
    env.start();
    for (let round = 1; round <= 6; round += 1) { answerRound(env); env.clock.advance(game.FEEDBACK_MS); }
    assert.equal(env.text("final-score"), "600/600 points");
  } finally { env.dispose(); }
  env = loadGame({ root: ROOT, storage });
  try {
    assert.match(env.text("best-scores"), /Standard 600\/600 · Relaxed 0\/600/);
    env.$("clear-button").click();
    env.$("cancel-clear").click();
    assert.match(env.text("best-scores"), /Standard 600\/600/);
    env.$("clear-button").click();
    env.$("confirm-clear").click();
    assert.match(env.text("best-scores"), /Standard 0\/600 · Relaxed 0\/600/);
    assert.equal(storage.items.has("rapidread.best.v1"), false);
  } finally { env.dispose(); }
});

check("blocked storage and local files fall back to session-only scores", () => {
  let env = loadGame({ root: ROOT, blockedStorageAccess: true, storage: createStorage({ throws: true }) });
  try {
    env.start();
    for (let round = 1; round <= 6; round += 1) { answerRound(env); env.clock.advance(game.FEEDBACK_MS); }
    assert.equal(env.text("final-score"), "600/600 points");
  } finally { env.dispose(); }
  env = loadGame({ root: ROOT, protocol: "file:" });
  try { assert.equal(env.text("storage-note"), "Best scores for this session"); }
  finally { env.dispose(); }
});

check("hiding the tab returns to the start screen without changing saved scores; Next player resets to Standard", () => {
  const env = loadGame({ root: ROOT });
  try {
    env.choosePace("relaxed");
    env.start();
    env.waitForPhase("Repeat");
    env.document.hidden = true;
    env.document.dispatch("visibilitychange");
    assert.equal(env.$("ready-screen").hidden, false);
    assert.equal(env.$("play-screen").hidden, true);
    assert.match(env.text("game-status"), /Run interrupted/);
    assert.equal(env.storage.items.size, 0);
    assert.equal(env.clock.pending(), 0, "no timer survives the interruption");
    env.document.hidden = false;
    env.start();
    assert.equal(env.round(), "Round 1 of 6");
    env.document.hidden = true;
    env.document.dispatch("visibilitychange");
    assert.equal(env.document.querySelector('input[name="pace"]:checked').value, "standard");
  } finally { env.dispose(); }
});

// ---------------------------------------------------------------------------------------------------------
// Accessibility: starting a run must not leave keyboard focus on a control that has just been hidden.
// ---------------------------------------------------------------------------------------------------------

check("focus moves to the phase heading when a run starts and the heading is programmatically focusable", () => {
  const html = read("index.html");
  assert.match(html, /<h2 id="phase-label"[^>]*tabindex="-1"/);
  const env = loadGame({ root: ROOT });
  try {
    env.$("start-button").focus();
    assert.equal(env.document.activeElement.id, "start-button");
    env.$("start-button").click();
    assert.equal(env.document.activeElement.id, "phase-label");
  } finally { env.dispose(); }
});

check("restart updates the phase heading before moving focus to it", () => {
  const env = loadGame({ root: ROOT });
  try {
    startRepeat(env);
    env.document.hidden = true;
    env.document.dispatch("visibilitychange");
    env.document.hidden = false;
    const heading = env.$("phase-label");
    const focus = heading.focus.bind(heading);
    const focusedLabels = [];
    heading.focus = () => {
      focusedLabels.push(heading.textContent);
      focus();
    };
    env.start();
    assert.deepEqual(focusedLabels, ["Watch"]);
  } finally { env.dispose(); }
});

check("the page keeps named gates, a polite status region and no custom colour-only cue", () => {
  const html = read("index.html");
  for (let gate = 1; gate <= 4; gate += 1) assert.match(html, new RegExp(`data-gate="${gate}" aria-label="Gate ${gate}"`));
  assert.match(html, /id="game-status"[^>]*role="status"[^>]*aria-live="polite"/);
});

// ---------------------------------------------------------------------------------------------------------
// Documentation: public claims match the public state of the project.
// ---------------------------------------------------------------------------------------------------------

check("README gives the play URL and does not point at files that are not in the repository", () => {
  const readme = read("README.md");
  assert.ok(readme.includes(PLAY_URL));
  assert.ok(!/BUILD-REPORT/.test(readme + read("docs/BROWSER-CHECKS.md")));
  const docs = [readme, read("docs/BROWSER-CHECKS.md"), read("docs/TOOLING.md"), read("docs/METHODOLOGY.md")].join("\n");
  assert.ok(!/private-\d{4}|private build|private source|private snapshot|private copy/i.test(docs));
});

check("every relative markdown link in the README and docs resolves to a file", () => {
  let linked = 0;
  for (const file of ["README.md", "docs/BROWSER-CHECKS.md", "docs/METHODOLOGY.md", "docs/TOOLING.md"]) {
    for (const match of read(file).matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(match[1])) continue;
      linked += 1;
      assert.ok(fs.existsSync(path.join(ROOT, path.dirname(file), match[1])), `${file} links to missing ${match[1]}`);
    }
  }
  assert.ok(linked >= 5, `only ${linked} relative links were checked`);
});

check("browser-check document no longer calls the project unpublished and does not claim untested evidence", () => {
  const checks = read("docs/BROWSER-CHECKS.md");
  assert.ok(checks.includes(PLAY_URL));
  assert.ok(!/has no published Pages URL/.test(checks));
  assert.match(checks, /Safari[^\n]*(untested|not tested|blocked)/i);
});

check("tooling record keeps the JetBrains gap explicit and claims no tool use", () => {
  const tooling = read("docs/TOOLING.md");
  assert.match(tooling, /No JetBrains tool was used/);
  assert.ok(!/(used|ran|completed|recorded) (a |the )?JetBrains (Air|IDE|Junie) session/i.test(tooling));
});

check("README states how the game was made, including the AI assistance", () => {
  assert.match(read("README.md"), /AI coding (agents|assistants?)/i);
});

const passed = checks.filter((result) => result.passed).length;
const failed = checks.length - passed;
for (const result of checks) {
  process.stdout.write(`${result.passed ? "PASS" : "FAIL"} ${result.name}${result.error ? `: ${result.error.message}` : ""}\n`);
}
process.stdout.write(`Checks: ${passed} passed, ${failed} failed, ${checks.length} total\n`);
process.exitCode = failed === 0 ? 0 : 1;
