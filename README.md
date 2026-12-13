# RapidRead Arena

RapidRead Arena is a six-round sequence-memory game in the tradition of classic memory-pattern games. Watch four numbered gates, then repeat each pattern by clicking, tapping, using Tab and Enter, or pressing keys 1–4. Each complete round earns 100 points. Choose Standard or Relaxed before starting. One wrong gate or timeout ends that round; the game reports the result and continues. The results screen shows the score, rounds cleared, and best score for that pace. **Next player** starts a clean run with Standard selected.

## Play offline

Open `index.html` directly in a current desktop browser. The game uses only the local `styles.css` and `game.js` files, so no server, account, network connection, package, or installer is needed. Local `file:` play keeps best scores only for the open page. On a hosted HTTP(S) page, the game stores only the two numeric best scores under `rapidread.best.v1`; if storage is blocked, it switches to session-only scores.

## Keyboard and access

- Use Tab and Enter or Space to operate controls.
- During **Repeat**, press 1, 2, 3, or 4 to choose a gate. Repeated or modified digit key events are ignored.
- Gate numbers and shapes supplement color. Reduced-motion settings remove movement effects while keeping the cue changes.
- The layout targets a minimum viewport width of 320 CSS pixels and provides gate controls at least 44 CSS pixels tall.
- Human-factors design keeps the Watch/Repeat instructions short and the handoff to one button; accessibility design adds shape and number cues, visible focus, and reduced-motion support.

## Project files

- `index.html` — semantic game controls and screens.
- `styles.css` — responsive presentation, focus states, gate shapes, and reduced-motion support.
- `game.js` — browser game and exported pure logic used by the dependency-free Node checks.
- `docs/METHODOLOGY.md` — design method.
- `docs/TOOLING.md` — JetBrains use record placeholder; no JetBrains tool was used for this build.
- `docs/BROWSER-CHECKS.md` — the full 17-check browser plan.
- `tests/run-tests.js` — pure logic checks, runnable with Node.

Build ID: `private-2026-12-13` (private source snapshot; set the public release revision when that revision exists).

## Verification performed

The automated logic suite was run with Node v26.13.1. The full browser plan has not been run in Chrome or Safari; see `../BUILD-REPORT.md` for per-check status. No browser version is claimed as tested.

## License

MIT. See `LICENSE`.
