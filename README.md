# RapidRead Arena

**Play it:** <https://loaitayem.github.io/rapidread-arena/> · **Source:** <https://github.com/loaitayem/rapidread-arena> · **Version:** 1.0.2 · **License:** MIT

RapidRead Arena is a six-round sequence-memory game in the tradition of classic memory-pattern games. Watch four numbered gates, then repeat each pattern by clicking, tapping, using Tab and Enter, or pressing keys 1–4. Each complete round earns 100 points. Choose Standard or Relaxed before starting. One wrong gate or timeout ends that round; the game reports the result and continues. The results screen shows the score, rounds cleared, and best score for that pace. **Next player** starts a clean run with Standard selected.

## Play

- Online: open the play link above. No account, sign-in or install is needed.
- Offline: download the repository (or its ZIP) and open `index.html` directly in a current desktop browser. The game uses only the local `favicon.ico`, `styles.css` and `game.js` files, so no server, network connection, package, or installer is needed. Local `file:` play keeps best scores only for the open page. On a hosted HTTP(S) page, the game stores only the two numeric best scores under `rapidread.best.v1`; if storage is blocked, it switches to session-only scores.

## Keyboard and access

- Use Tab and Enter or Space to operate controls. When you start or restart a run, the phase heading says **Watch** before it receives keyboard focus.
- During **Repeat**, press 1, 2, 3, or 4 to choose a gate. Held or modified digit key events are ignored. When a key press and a click reach the same gate within 200 ms, the game counts the pair once. The next input starts a new choice, even on the same gate. Two consecutive key presses or two consecutive clicks always count separately.
- Gate numbers and shapes supplement color. Reduced-motion settings remove movement effects while keeping the cue changes.
- The layout targets a minimum viewport width of 320 CSS pixels and provides gate controls at least 44 CSS pixels tall.
- The cue is visual only. There is no audio or spoken cue, so a player who cannot see the gates light up cannot play Watch.
- Human-factors design keeps the Watch/Repeat instructions short and the handoff to one button; accessibility design adds shape and number cues, visible focus, and reduced-motion support.

## Project files

- [`index.html`](index.html) — semantic game controls and screens.
- [`styles.css`](styles.css) — responsive presentation, focus states, gate shapes, and reduced-motion support.
- [`game.js`](game.js) — browser game and exported pure logic used by the dependency-free Node checks.
- [`favicon.ico`](favicon.ico) — 16×16 and 32×32 icon, requested relative to the page so it also loads under the project sub-path.
- [`docs/METHODOLOGY.md`](docs/METHODOLOGY.md) — design method.
- [`docs/TOOLING.md`](docs/TOOLING.md) — the tooling record, including the JetBrains evidence that does not exist yet.
- [`docs/BROWSER-CHECKS.md`](docs/BROWSER-CHECKS.md) — the 17-check browser plan and the results observed so far.
- [`tests/run-tests.js`](tests/run-tests.js) — logic, input, launch and documentation checks, runnable with `node tests/run-tests.js` and no dependencies. [`tests/fake-browser.js`](tests/fake-browser.js) is the small browser stand-in it uses.

## How it was made

This game was written by AI coding agents working for the account holder, who publishes it under the MIT license. The agents wrote the code, the tests and these documents. A separate AI agent then audited the live page in a browser and its findings drove version 1.0.1. Further input and keyboard focus tests informed version 1.0.2. A person has not yet played through the whole game and recorded a demo.

## Verification

- Automated: `node tests/run-tests.js` (Node, no packages).
- Browser: see [`docs/BROWSER-CHECKS.md`](docs/BROWSER-CHECKS.md) for the Chrome results by revision. Safari remains untested.
- Not done yet: a human-recorded demo video, and any contest submission. No JetBrains tool was used; see [`docs/TOOLING.md`](docs/TOOLING.md).

## License

MIT. See [`LICENSE`](LICENSE).
