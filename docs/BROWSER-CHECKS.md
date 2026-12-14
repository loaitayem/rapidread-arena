# Browser checks

This is the 17-check plan from the entry package, followed by the results observed so far. The game is public at <https://loaitayem.github.io/rapidread-arena/> and its source is at <https://github.com/loaitayem/rapidread-arena>. No public demo video or contest submission exists yet, so check 17 has not been run.

1. **First launch.** Open `index.html`. Expect at most two instruction sentences, four numbered shapes, Standard selected, Start enabled, and empty best scores on first use.
2. **Watch and respond.** Start Standard; watch the first two gates and repeat them by click. Expect phase labels, input only during Repeat, and Correct with the score increasing from 0 to 100.
3. **Sequence progression.** Complete one run. Expect sequence lengths 2, 2, 3, 3, 4, 4, no adjacent duplicate cue, then results after round six.
4. **Wrong gate.** Choose a different gate from the first cue. Expect Wrong gate, no points for that round, and one transition to the next round.
5. **Timeout and late input.** On one Standard run, enter the correct sequence starting 4 seconds after Repeat and expect it to score. On a second run, press a gate key 5.3 seconds after Repeat. Expect Time up, no points and one round transition. Use the logic checks for the exact 5-second deadline.
6. **Keyboard and key repeat.** Use Tab and Enter to start. During Repeat, hold the first correct digit for two seconds, release it, then enter the second digit. Expect one first choice and Correct, with a visible focus ring.
7. **Touch and narrow view.** Emulate 320 px width and touch. Expect no horizontal scrolling, usable targets, and accepted touch input.
8. **Relaxed pace.** Select Relaxed, time a cue and response window. Expect slower cues, a 9–11 second response interval, and a Relaxed-only record.
9. **Exact score and summary.** Clear exactly two rounds and miss the other four; expect 200/600 and two correct. Then clear all rounds and expect 600/600.
10. **Booth turnover and sustained play.** Record frame timestamps while completing ten consecutive runs using Next player. Compare the first cue duration and the gap between its end and Repeat across runs one and ten. Expect each difference to be at most one 60 Hz frame (16.7 ms). Wait ten seconds on the final start screen and check there is no cue, flash, or countdown. Time a rehearsed run.
11. **Persist and clear.** On HTTP(S) with storage enabled, complete both paces and refresh; expect both bests to persist. Cancel Clear once and verify records remain, then confirm, refresh, and verify both are cleared.
12. **Storage unavailable.** Block storage on HTTP(S). Expect the session-only label, playable game, and session scores reset on reload. Inspect storage after a normal run: only `rapidread.best.v1` with numeric values and no game cookie.
13. **Visual accessibility.** Enable reduced motion and use Chrome DevTools Achromatopsia emulation. Verify gates by number and shape, active cue outline, Watch/Repeat text, focus ring, named controls, and polite phase/result status.
14. **Interrupted run.** Hide the tab during a run until the response timer would expire, then return. Expect the start screen, interruption message, no saved score, and a new run beginning at round one.
15. **Clean copy on a fresh browser profile.** In clean Chrome and Safari profiles with network disconnected, open local `index.html`, complete a game, and select Next player. Expect no external requests, empty initial records, session-only scores, normal completion, and reset.
16. **Signed-out public entry path and source ZIP.** Open the Pages URL signed out, complete and reset a run, inspect the public repository's MIT license, README, and playable files, compare the footer/README build ID with the recorded Pages revision, then open a downloaded repo ZIP offline and complete a run.
17. **Release readback.** Open the final YouTube URL signed out; verify public playback under three minutes and the full gameplay loop. After submission, reopen Devpost and verify Submitted, Category 3, and all three working links.

## Results observed

Method: a separate AI agent drove headless Chrome 159 with Playwright 1.61.1 against the live page on 2026-12-14, using a fresh browser profile. It ran checks 1–16 and five extra probes (A1 corrupt storage, A2 gate bursts, A3 key plus click on one gate, A4 external requests and leaked strings, A5 contest-readiness and file size). Check 17 needs a public video and a submission, which do not exist.

### First public revision, `e39d35de86c0270617bfb3e0074a4b24c772c732`

| Result | Checks |
|---|---|
| Passed (13) | 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14 |
| Failed (2) | 1 (first launch logged a 404 for `favicon.ico`), 16 (README and this file were out of date, and the page header showed a pre-release label) |
| Blocked (1) | 15 (the offline `file:` run in Chromium passed; Safari could not be run, so it is untested) |
| Probes | 4 of 5 passed; A3 failed: a key press and a click on the same gate registered twice and ended the round as Wrong gate |

### Public version 1.0.1, `97dd286b1c9ee14cc5b9bad1a18ef22696696a0f`

On 2026-12-14, headless Chrome 159.0.8154.58 with Playwright 1.61.1 exercised the signed-out Pages URL. The Node suite for that revision passed 36 of 36 checks.

| Result | Checks |
|---|---|
| Passed (15) | 1–14 and 16 |
| Blocked (1) | 15. A local file run completed offline in Chromium. Safari remains untested. |
| Original probes (5 of 5 passed) | A1–A5. The same-gate concurrent key and click counted once in A3. A5 passed its file and size checks. JetBrains evidence remains open. |
| Supplemental checks (6 passed, 1 failed) | Favicon and first-load errors, file parity, five mixed pairs per input order, rapid intentional choices, initial keyboard focus and the monitored error log passed. The third input after a mixed pair was swallowed in both input orders. |

The browser fetched the project-relative icon with HTTP 200, and no console, page or network errors were recorded on monitored pages. The signed-out live game and the downloaded source ZIP each completed a run. The ZIP matched all 12 files at the pinned revision.

### Version 1.0.2

The game now counts an intentional third input after a matched key and click. On restart the phase heading says Watch before focus moves to it. Keyboard players also get a visible focus ring on that heading.

The third-input and restart regressions both failed against version 1.0.1 and passed with these changes. The full Node suite passed 38 of 38 checks. To repeat the keyboard check, start with Tab and Enter, switch tabs during Repeat, return and start again. Look for a visible focus ring and the Watch heading as the new round starts. The browser results above describe version 1.0.1.

### Still not tested or not done

- Safari (any version): untested; no Safari run was available.
- Check 17: no public demo video and no contest submission yet.
- Human play-through: no person has recorded a full play-through.
- JetBrains tooling: none used; see [`TOOLING.md`](TOOLING.md).
