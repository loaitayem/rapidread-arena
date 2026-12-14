(function (root) {
  "use strict";

  const PACE_CONFIG = Object.freeze({
    standard: Object.freeze({ flashMs: 450, gapMs: 150, responseMs: 5000 }),
    relaxed: Object.freeze({ flashMs: 750, gapMs: 200, responseMs: 10000 })
  });
  const ROUND_LENGTHS = Object.freeze([2, 2, 3, 3, 4, 4]);
  const SCORE_PER_ROUND = 100;
  const FEEDBACK_MS = 750;
  const STORAGE_KEY = "rapidread.best.v1";
  const TIMING_TOLERANCE_MS = 50;
  const MIXED_INPUT_WINDOW_MS = 200;

  function generateCueSequence(length, random = Math.random) {
    if (!Number.isInteger(length) || length < 0) throw new RangeError("length must be a non-negative integer");
    if (typeof random !== "function") throw new TypeError("random must be a function");
    const result = [];
    while (result.length < length) {
      const previous = result[result.length - 1];
      const choices = [1, 2, 3, 4].filter((gate) => gate !== previous);
      const sample = random();
      const index = Math.min(choices.length - 1, Math.max(0, Math.floor(sample * choices.length)));
      result.push(choices[index]);
    }
    return result;
  }

  function evaluateRound(sequence, answers) {
    const correct = Array.isArray(sequence) && Array.isArray(answers) && sequence.length > 0 &&
      sequence.length === answers.length && sequence.every((cue, index) => cue === answers[index]);
    return Object.freeze({ correct, points: correct ? SCORE_PER_ROUND : 0 });
  }

  function withinTimingTolerance(actualMs, expectedMs, toleranceMs = TIMING_TOLERANCE_MS) {
    return Number.isFinite(actualMs) && Number.isFinite(expectedMs) && Number.isFinite(toleranceMs) &&
      toleranceMs >= 0 && Math.abs(actualMs - expectedMs) <= toleranceMs;
  }

  function isResponseExpired(now, deadline) {
    return !Number.isFinite(now) || !Number.isFinite(deadline) || now >= deadline;
  }

  // One physical choice can reach the page twice: a key press and a click on the same gate within a few
  // milliseconds. Only that pairing is a duplicate: same gate, different input kind, inside the window.
  // Same-kind repeats (key then key, click then click) and different gates are always real inputs.
  function isMixedInputDuplicate(previous, current, windowMs = MIXED_INPUT_WINDOW_MS) {
    if (!previous || !current || previous.gate !== current.gate || previous.source === current.source) return false;
    const elapsed = current.at - previous.at;
    return Number.isFinite(elapsed) && elapsed >= 0 && elapsed <= windowMs;
  }

  // Remembers the last accepted input so the rule above can be applied. reset() is called whenever the
  // phase changes, so an input never counts as a duplicate of one from an earlier phase.
  function createInputFilter(windowMs = MIXED_INPUT_WINDOW_MS) {
    let last = null;
    return Object.freeze({
      accept(gate, source, at) {
        const input = { gate, source, at };
        if (isMixedInputDuplicate(last, input, windowMs)) return false;
        last = input;
        return true;
      },
      reset() { last = null; }
    });
  }

  function validateBestScores(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const valid = (score) => Number.isInteger(score) && score >= 0 && score <= 600 && score % 100 === 0;
    if (!valid(value.standard) || !valid(value.relaxed)) return null;
    return { standard: value.standard, relaxed: value.relaxed };
  }

  function resetRun() {
    return { phase: "ready", pace: "standard", roundIndex: 0, score: 0, roundsCorrect: 0, sequence: [], answerIndex: 0 };
  }

  function getNextRoundLength(roundIndex) {
    return ROUND_LENGTHS[roundIndex] ?? null;
  }

  const logic = Object.freeze({
    PACE_CONFIG,
    ROUND_LENGTHS,
    SCORE_PER_ROUND,
    FEEDBACK_MS,
    STORAGE_KEY,
    TIMING_TOLERANCE_MS,
    MIXED_INPUT_WINDOW_MS,
    generateCueSequence,
    evaluateRound,
    withinTimingTolerance,
    isMixedInputDuplicate,
    createInputFilter,
    isResponseExpired,
    validateBestScores,
    resetRun,
    getNextRoundLength
  });

  if (typeof module !== "undefined" && module.exports) module.exports = logic;
  if (typeof document !== "undefined") startGame(logic);

  function startGame(rules) {
    const $ = (selector) => document.querySelector(selector);
    const readyScreen = $("#ready-screen");
    const playScreen = $("#play-screen");
    const resultsScreen = $("#results-screen");
    const startButton = $("#start-button");
    const nextPlayerButton = $("#next-player");
    const phaseLabel = $("#phase-label");
    const clockLabel = $("#clock-label");
    const roundLabel = $("#round-label");
    const scoreLabel = $("#score-label");
    const status = $("#game-status");
    const bestLabel = $("#best-scores");
    const finalBestLabel = $("#final-best");
    const storageNote = $("#storage-note");
    const paceDetails = $("#pace-details");
    const gates = Array.from(document.querySelectorAll("[data-gate]"));
    const paceInputs = Array.from(document.querySelectorAll('input[name="pace"]'));
    const clearButton = $("#clear-button");
    const clearConfirmation = $("#clear-confirmation");

    let state = rules.resetRun();
    let bestScores = { standard: 0, relaxed: 0 };
    let sessionOnly = window.location.protocol === "file:";
    let phaseTimer = null;
    let animationFrame = null;
    let runId = 0;
    let responseDeadline = 0;
    let answers = [];
    const inputFilter = rules.createInputFilter();

    function announce(message) { status.textContent = message; }
    function setScreen(name) {
      readyScreen.hidden = name !== "ready";
      playScreen.hidden = name !== "play";
      resultsScreen.hidden = name !== "results";
    }
    function cancelScheduledWork() {
      if (phaseTimer !== null) window.clearTimeout(phaseTimer);
      if (animationFrame !== null) window.cancelAnimationFrame(animationFrame);
      phaseTimer = null;
      animationFrame = null;
      gates.forEach((gate) => gate.classList.remove("is-lit"));
      inputFilter.reset();
    }
    function renderBest() {
      bestLabel.textContent = `Best · Standard ${bestScores.standard}/600 · Relaxed ${bestScores.relaxed}/600`;
      storageNote.textContent = sessionOnly ? "Best scores for this session" : "";
    }
    function renderPaceDetails() {
      const pace = document.querySelector('input[name="pace"]:checked').value;
      const config = rules.PACE_CONFIG[pace];
      paceDetails.textContent = `${config.flashMs} ms flashes · ${config.responseMs / 1000} seconds to respond`;
    }
    function loadBestScores() {
      if (sessionOnly) { renderBest(); return; }
      try {
        const stored = window.localStorage.getItem(rules.STORAGE_KEY);
        if (stored !== null) bestScores = rules.validateBestScores(JSON.parse(stored)) || { standard: 0, relaxed: 0 };
      } catch (_) {
        sessionOnly = true;
        bestScores = { standard: 0, relaxed: 0 };
      }
      renderBest();
    }
    function saveBestScores() {
      if (!sessionOnly) {
        try { window.localStorage.setItem(rules.STORAGE_KEY, JSON.stringify(bestScores)); }
        catch (_) { sessionOnly = true; }
      }
      renderBest();
    }
    function selectedPace() { return document.querySelector('input[name="pace"]:checked').value; }
    function updatePlayLabels() {
      roundLabel.textContent = `Round ${state.roundIndex + 1} of ${rules.ROUND_LENGTHS.length}`;
      scoreLabel.textContent = `Score ${state.score}/600`;
    }
    function setPhase(phase, label) {
      state.phase = phase;
      phaseLabel.textContent = label;
      const responding = phase === "respond";
      gates.forEach((gate) => { gate.disabled = !responding; });
      announce(label);
      updatePlayLabels();
    }
    function startRun() {
      runId += 1;
      cancelScheduledWork();
      const selected = selectedPace();
      state = rules.resetRun();
      state.phase = "watch";
      state.pace = selected;
      answers = [];
      status.textContent = "";
      setScreen("play");
      phaseLabel.focus();
      beginRound(runId);
    }
    function beginRound(id) {
      if (id !== runId) return;
      const length = rules.getNextRoundLength(state.roundIndex);
      if (length === null) { finishRun(id); return; }
      const config = rules.PACE_CONFIG[state.pace];
      state.sequence = rules.generateCueSequence(length);
      state.answerIndex = 0;
      answers = [];
      updatePlayLabels();
      setPhase("watch", "Watch");
      let cueIndex = 0;
      const showNextCue = () => {
        if (id !== runId) return;
        if (cueIndex >= state.sequence.length) { phaseTimer = window.setTimeout(beginResponse, config.gapMs); return; }
        gates[state.sequence[cueIndex] - 1].classList.add("is-lit");
        phaseTimer = window.setTimeout(() => {
          gates[state.sequence[cueIndex] - 1].classList.remove("is-lit");
          cueIndex += 1;
          phaseTimer = window.setTimeout(showNextCue, config.gapMs);
        }, config.flashMs);
      };
      phaseTimer = window.setTimeout(showNextCue, config.gapMs);
    }
    function beginResponse() {
      phaseTimer = null;
      const config = rules.PACE_CONFIG[state.pace];
      responseDeadline = performance.now() + config.responseMs;
      inputFilter.reset();
      setPhase("respond", "Repeat");
      renderClock();
      function renderClock() {
        if (state.phase !== "respond") return;
        const remaining = Math.max(0, responseDeadline - performance.now());
        clockLabel.textContent = `${(remaining / 1000).toFixed(1)} seconds`;
        if (rules.isResponseExpired(performance.now(), responseDeadline)) { resolveRound("Time up"); return; }
        animationFrame = window.requestAnimationFrame(renderClock);
      }
      phaseTimer = window.setTimeout(() => resolveRound("Time up"), config.responseMs);
    }
    function acceptGate(gateNumber, source) {
      if (state.phase !== "respond") return;
      const now = performance.now();
      if (rules.isResponseExpired(now, responseDeadline)) { resolveRound("Time up"); return; }
      if (!inputFilter.accept(gateNumber, source, now)) return;
      const expected = state.sequence[state.answerIndex];
      answers.push(gateNumber);
      if (gateNumber !== expected) { resolveRound("Wrong gate"); return; }
      state.answerIndex += 1;
      if (state.answerIndex === state.sequence.length) resolveRound("Correct");
    }
    function resolveRound(outcome) {
      if (state.phase !== "respond") return;
      cancelScheduledWork();
      const result = rules.evaluateRound(state.sequence, answers);
      if (outcome === "Correct" && result.correct) {
        state.score += result.points;
        state.roundsCorrect += 1;
      }
      setPhase("feedback", outcome);
      clockLabel.textContent = "";
      state.roundIndex += 1;
      const id = runId;
      phaseTimer = window.setTimeout(() => {
        phaseTimer = null;
        beginRound(id);
      }, rules.FEEDBACK_MS);
    }
    function finishRun(id) {
      if (id !== runId) return;
      cancelScheduledWork();
      state.phase = "results";
      const prior = bestScores[state.pace];
      if (state.score > prior) bestScores[state.pace] = state.score;
      saveBestScores();
      $("#final-score").textContent = `${state.score}/600 points`;
      $("#final-rounds").textContent = `${state.roundsCorrect} of 6 rounds correct`;
      finalBestLabel.textContent = `Best · ${state.pace === "standard" ? "Standard" : "Relaxed"} ${bestScores[state.pace]}/600`;
      setScreen("results");
      announce(`Run complete. ${state.score} points. ${state.roundsCorrect} rounds correct.`);
      nextPlayerButton.focus();
    }
    function returnToReady(message) {
      runId += 1;
      cancelScheduledWork();
      state = rules.resetRun();
      paceInputs.forEach((input) => { input.checked = input.value === "standard"; });
      renderPaceDetails();
      renderBest();
      clockLabel.textContent = "";
      setScreen("ready");
      announce(message || "Ready for the next player.");
      startButton.focus();
    }
    function clearBestScores() {
      bestScores = { standard: 0, relaxed: 0 };
      if (!sessionOnly) {
        try { window.localStorage.removeItem(rules.STORAGE_KEY); }
        catch (_) { sessionOnly = true; }
      }
      renderBest();
      clearConfirmation.hidden = true;
      clearButton.hidden = false;
      announce("Both best scores cleared.");
    }

    paceInputs.forEach((input) => input.addEventListener("change", renderPaceDetails));
    startButton.addEventListener("click", startRun);
    nextPlayerButton.addEventListener("click", () => returnToReady("Next player. Ready when you are."));
    clearButton.addEventListener("click", () => {
      clearButton.hidden = true;
      clearConfirmation.hidden = false;
      $("#confirm-clear").focus();
    });
    $("#confirm-clear").addEventListener("click", clearBestScores);
    $("#cancel-clear").addEventListener("click", () => {
      clearConfirmation.hidden = true;
      clearButton.hidden = false;
      announce("Best scores kept.");
      clearButton.focus();
    });
    gates.forEach((gate) => gate.addEventListener("click", () => acceptGate(Number(gate.dataset.gate), "pointer")));
    document.addEventListener("keydown", (event) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (!/^[1-4]$/.test(event.key)) return;
      if (state.phase !== "respond") return;
      event.preventDefault();
      acceptGate(Number(event.key), "keyboard");
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && ["watch", "respond", "feedback"].includes(state.phase)) {
        returnToReady("Run interrupted because this tab was hidden. Your best score was not changed.");
      }
    });

    loadBestScores();
    renderPaceDetails();
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
