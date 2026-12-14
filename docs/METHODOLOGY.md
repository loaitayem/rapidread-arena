# Methodology

The game is designed around a shared booth screen. The Watch and Repeat labels show when to observe and when to respond; six rounds build from two-gate patterns to four-gate patterns. Numbered shapes and keyboard controls offer several ways to choose a gate. Each round uses a single response deadline and awards points only for a complete sequence. Each completed run has one score screen and a Next player button, so repeated booth play needs no setup between players. Its three-file design supports the same game on a hosted page or from a local copy when the booth is offline.

Input handling follows from the booth setting: a choice counts once even when a key press and a click for the same gate arrive together, but fast deliberate input is never throttled. Checks for this, for timing and for scoring are in [`tests/run-tests.js`](../tests/run-tests.js); how the live page was checked in a browser is in [`BROWSER-CHECKS.md`](BROWSER-CHECKS.md).
