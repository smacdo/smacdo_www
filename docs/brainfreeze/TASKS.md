# Standalone tasks

Independent, small tasks to consider when the user chooses. Larger features and
their steps belong in PLAN.md. The assistant may add tasks and update their status
as discussion and development progress without separate permission. A checkbox
is not permission to execute the task. Move work into PLAN.md if it grows into
a feature.

## Development setup

- [x] Configure ESLint for browser JavaScript and add a lint command. Confirm it
      works with the existing JavaScript type checking.
- [x] Configure Prettier and add format/check commands, keeping the current
      double-quote and semicolon style unless the user chooses otherwise.
- [x] Add Vitest run/watch commands when preparing for game-rule tests; avoid
      creating placeholder tests just to exercise the runner. Done repo-wide: `npm test` and
      `npm run test:watch`, with `vitest.config.ts` at the root.
- [x] Add Vitest unit tests for SokobanGame movement: valid cardinal steps,
      invalid arguments throwing without state changes, coordinate bounds and row
      wrapping, walls, successful pushes, blocked pushes (walls, boxes, board edges),
      goal occupancy, and independence from the original level data. Extend coverage
      to the now-implemented undo, restart, and completion: repeated/empty undo,
      snapshot independence, rejected moves, undoing a win, and restart clearing history. Completed
      with 64 browser-independent rule tests in `sokoban_game.test.ts`.
- [x] Add focused tests around the remaining runtime boundaries: keyboard held/pressed/blur state,
      action mapping and frame timing, the completion overlay, and demo bootstrap. Keep `level.ts`
      type-only and avoid tests that merely repeat the static `level1.ts` fixture.
      Input coverage rewritten 2026-11-13: 16 passing tests for fixed-tick edge publication,
      short taps, auto-repeat, independent keys, snapshot stability, and focus loss, with isolated
      listeners per test. Loop and screen tests migrated to the new fixed-update API, with coverage
      for accumulator remainders, catch-up bounds and dropped time, input delivery across frames,
      interpolation forwarding, transitions, modal input priority, debug metrics, and overlay toggles.
- [x] Simplify .gitignore. Remove unrelated Vite-repository patterns and duplicates;
      reconcile `.vscode/*` plus the extensions.json exception with the later rule
      that ignores the whole `.vscode` directory. Preserve intended generated-file
      exclusions, including `.playwright-mcp/`.

## Starter cleanup

- [x] Remove unused counter.js demo.
- [x] Remove remaining unused Vite demo files. Done during the migration: the starter
      images/logos, public icons, and the whole Vite scaffolding were dropped.

## Gameplay and integration follow-ups

Browser verification completed 2026-11-15 in the ChatGPT in-app browser. The full
[checklist](README.md#browser-smoke-check) passed: title and gameplay flow, movement and input edges,
undo/restart, debug overlay, completion and advancement, narrow and wide layouts, both site themes,
and the browser console. No errors, warnings, visual problems, or input problems were found.

- [x] Make canvas output sharp at its displayed size. Implemented and verified 2026-11-16:
      `CanvasRenderer` now keeps 512x512 logical drawing coordinates while sizing the backing
      bitmap from the displayed CSS size and device-pixel ratio. Pure layout, renderer, loop, and
      DOM-resize tests pass. Browser checks passed for initial standard/high-DPI sizing, sharpness,
      narrow/wide fitting, resize state preservation, input, and console output. A DPR media-query
      watcher resyncs the renderer when DPR changes without a CSS resize; automated coverage and a
      targeted Chrome test both passed repeated DPR 2→1→2 changes without reload or state loss.
- [ ] During the UI next-pass after static sprites, replace the current hardcoded completion-modal
      layout as part of a broader title, boot, and modal cleanup. Prefer a small data-driven UI shape
      and evaluate whether a minimal layout helper is justified; this is not the final UI pass.
      Browser verification on 2026-11-16 found the current `x=40`, `width=450` panel centered 9
      logical pixels too far right (about 7 CSS pixels in portrait and 13 in landscape), while
      `y=30` leaves it near the top. The issue is intentionally deferred rather than part of the
      display-foundation checkpoint.
- [x] Convert the demo to TypeScript progressively, one file at a time. Completed 2026-09-19;
      all Brainfreeze source modules are now TypeScript.

- [x] Fix canvas clipping: 8 rows at 64 pixels need 512 pixels of height; canvas
      height was 480. Fixed during the migration — `demo.ts` now sizes the canvas bitmap to
      512x512 rather than relying on markup attributes.
- [x] Validate level data at construction: positive integer column count dividing
      tile count, recognized tiles, equal nonzero box/goal counts, integer in-bounds
      floor positions, unique boxes/goals, no player/box overlap, and wall-based reachability from
      the player to every box and goal. Completed 2026-09-19 with focused unit tests, including
      disconnected regions, paths around walls, and boxes being ignored as obstacles. The
      extracted `Grid` has 25 focused tests covering construction, cloning, cell access, and bounds.
- [x] Replace the `Box`, `Goal`, and `Player` classes with plain interfaces that extend `Position`
      and carry distinct literal `kind` fields. The discriminants prevent those structurally
      similar records from being mixed accidentally and survive `structuredClone()`, unlike custom
      class prototypes. Update level definitions and test fixtures to provide the corresponding
      `kind` values. Completed 2026-09-20.
- [ ] Add an explicit mount/unmount lifecycle if demos can be recreated without a full page load,
      such as after a future client-side site rewrite. Dispose `Input` window listeners,
      `ResizeObserver`, DPR media-query listeners, and the animation-frame loop together. The
      current multi-page site gives each demo the page lifetime, so this remains low priority.
- [x] Recheck restart followed by undo after the history-reset fix. Independently verified
      2026-09-13 by exercising the rules headlessly after the migration: restart resets the
      player and a following undo returns false, so the snapshot history is genuinely cleared.

The smacdo_www migration is complete; see [MIGRATION.md](MIGRATION.md) for the record.

## Completed

- [x] Connect Playwright MCP and verify the rendered canvas and browser console.
      This is local assistant setup, not a reproducible repository installation.
