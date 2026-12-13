# Browser checks

This is the 17-check plan from the entry package. The private build has no published Pages URL, public repository revision, YouTube video, or Devpost submission yet. Browser results and versions belong in `../BUILD-REPORT.md` after the required actual checks.

1. **First launch.** Open `index.html`. Expect at most two instruction sentences, four numbered shapes, Standard selected, Start enabled, and empty best scores on first use.
2. **Watch and respond.** Start Standard; watch the first two gates and repeat them by click. Expect phase labels, input only during Repeat, and Correct with the score increasing from 0 to 100.
3. **Sequence progression.** Complete one run. Expect sequence lengths 2, 2, 3, 3, 4, 4, no adjacent duplicate cue, then results after round six.
4. **Wrong gate.** Choose a different gate from the first cue. Expect Wrong gate, no points for that round, and one transition to the next round.
5. **Timeout and late input.** On one Standard run, enter the expected gate at 4 seconds and expect it to score. On a second run, make no choice for 6 seconds, then press a gate key; expect Time up, no points, and one round transition. Do not judge the 4–6 second band by hand. Verify exact deadline behavior in code and logic checks.
6. **Keyboard and key repeat.** Use Tab and Enter to start. During Repeat, hold the first correct digit for two seconds, release it, then enter the second digit. Expect one first choice and Correct, with a visible focus ring.
7. **Touch and narrow view.** Emulate 320 px width and touch. Expect no horizontal scrolling, usable targets, and accepted touch input.
8. **Relaxed pace.** Select Relaxed, time a cue and response window. Expect slower cues, a 9–11 second response interval, and a Relaxed-only record.
9. **Exact score and summary.** Clear exactly two rounds and miss the other four; expect 200/600 and two correct. Then clear all rounds and expect 600/600.
10. **Booth turnover and sustained play.** Record frame timestamps while completing ten consecutive runs using Next player. Compare the initial cue and response-window durations between runs one and ten; expect a difference no greater than one video frame. Wait ten seconds on the final start screen and check there is no cue, flash, or countdown. Time a rehearsed run.
11. **Persist and clear.** On HTTP(S) with storage enabled, complete both paces and refresh; expect both bests to persist. Cancel Clear once and verify records remain, then confirm, refresh, and verify both are cleared.
12. **Storage unavailable.** Block storage on HTTP(S). Expect the session-only label, playable game, and session scores reset on reload. Inspect storage after a normal run: only `rapidread.best.v1` with numeric values and no game cookie.
13. **Visual accessibility.** Enable reduced motion and use Chrome DevTools Achromatopsia emulation. Verify gates by number and shape, active cue outline, Watch/Repeat text, focus ring, named controls, and polite phase/result status.
14. **Interrupted run.** Hide the tab during a run until the response timer would expire, then return. Expect the start screen, interruption message, no saved score, and a new run beginning at round one.
15. **Clean copy on a fresh browser profile.** In clean Chrome and Safari profiles with network disconnected, open local `index.html`, complete a game, and select Next player. Expect no external requests, empty initial records, session-only scores, normal completion, and reset.
16. **Signed-out public entry path and source ZIP.** Open the Pages URL signed out, complete and reset a run, inspect the public repository's MIT license, README, and playable files, compare the footer/README build ID with the recorded Pages revision, then open a downloaded repo ZIP offline and complete a run.
17. **Release readback.** Open the final YouTube URL signed out; verify public playback under three minutes and the full gameplay loop. After submission, reopen Devpost and verify Submitted, Category 3, and all three working links.
