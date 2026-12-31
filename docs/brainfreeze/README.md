# Brainfreeze

A small 2D browser game for learning modern TypeScript, JavaScript, and Canvas, playable at
`/games/brainfreeze/`. It is a Sokoban-style puzzle: push every crate onto a goal square. A later,
different prototype will help evaluate which parts of the code are actually reusable.

Originally built as the standalone `toybox` project and grafted into this repository — with its
full commit history — in September 2026. See [MIGRATION.md](MIGRATION.md) for how that was done
and which decisions are locked.

## Current state

Three hardcoded levels support grid movement, crate pushing, goal highlighting, completion
detection, restart, snapshot undo, and progression through a `LevelPack`. A title screen starts
gameplay on Enter. Controls: WASD to move, R to restart, Z to undo, and Enter to advance after
completing a non-final level. The game renders through `requestAnimationFrame` and advances gameplay
at a fixed 60 Hz, with at most five catch-up steps per frame. Input edges persist until a fixed update
publishes them and are not replayed during catch-up. Gameplay still uses discrete moves; the render
contract supplies an interpolation fraction for future smooth animation.
`ScreenManager` owns the active screen;
`SokobanGameScreen` owns gameplay input, rendering, level progression, and completion modals; and
`sokoban_game.ts` owns browser-independent rules and the live state for one level at a time.

The title and completion modals use `ScreenRenderer` text and rectangle operations. The board,
goals, crates, and player use `ScreenRenderer.drawSprite` with static atlas sprites resolved when
the gameplay screen is constructed. The debug overlay uses the temporary Canvas 2D context.

The TypeScript conversion is complete. The level types and data, browser-independent rules,
browser-facing entry point, loop/rendering, and input modules are all TypeScript.

Typecheck, lint, formatting, and the esbuild bundle all pass. Automated tests cover the
browser-independent rules and level validation, keyboard state, level-pack progression, game-loop
coordination, screen replacement, the title-to-gameplay transition, gameplay input routing,
completion overlays, logical/CSS/bitmap canvas layout, renderer frame setup, responsive resizing,
and demo bootstrap.
The MVP browser checklist passed 2026-11-15 in the ChatGPT in-app browser at narrow and wide
viewports and in both site themes, with no console errors or warnings.
The post-MVP display foundation passed responsive layout and live DPR 2→1→2 browser checks on
2026-11-16 without stretching, reload, state loss, or console errors.
See [TASKS.md](TASKS.md).

## Working on it

From the repository root:

```sh
npm ci        # once
npm run dev   # watches the bundles and serves at http://127.0.0.1:1111
```

Then open http://127.0.0.1:1111/games/brainfreeze/.

Editing anything under `src/demos/brainfreeze/` rebuilds the bundle and reloads the browser
automatically. `npm run build` does the whole site at once, and `npm run build:brainfreeze`
just this demo.

Run `npm run check` from the repository root for typechecking, linting, formatting, and unit tests.
Use `npm run format` to apply formatting fixes.

### Browser smoke check

Use a real browser for this check; passing jsdom tests does not verify Canvas output or browser
keyboard delivery. Read the applicable browser skill and the connected browser's current API
documentation before operating it. Use a fresh test tab and preserve existing user tabs.

1. Check whether the development server is already listening on `127.0.0.1:1111`; reuse it if so.
   Otherwise run `npm run dev` from the repository root. Use the dev command so source changes rebuild
   the bundles as well as serving the site. Do not stop a server that was already running.
2. Open `http://127.0.0.1:1111/games/brainfreeze/` and verify the title and Enter prompt visually.
   Reload after a build change if live reload did not run. Click the canvas/page to establish keyboard
   focus, then press Enter and verify the board appears.
3. On level one, the player starts at `(1, 3)`, the crate at `(3, 3)`, and the goal at `(6, 3)`.
   Press D once: the player moves to `(2, 3)` without pushing. Press Z: the initial state returns.
   Press D twice: the player reaches `(3, 3)` and the crate moves to `(4, 3)`. Press R: both reset.
4. Press A at the initial position: the left wall blocks movement. Press W then S: the player moves
   up and back. Separate key presses with a visual observation; avoid batching fast taps into a
   single simulation tick. Holding a movement key should produce one move until released/repressed.
5. Press backtick to show the debug overlay. Confirm timing/FPS values are present and finite, then
   hide it with a fresh backtick press. Confirm gameplay still responds and the board redraws.
6. From the initial level-one state, press D four times to complete the level. Confirm the modal
   blocks ordinary movement. Z should undo the winning push and dismiss the modal; D should win
   again. Enter should advance to level two, which has two crates.
7. Check wide and narrow layouts and both site themes. Verify the game remains visible and playable;
   backing-bitmap text sharpness is a separate known task. Inspect browser console errors rather than
   inferring their absence from a working screen.
8. Close the test tab and stop only a development server started for this check. Record the browser,
   checks performed, errors found, and any checks that could not be completed. Follow the browser
   skill's stop conditions on tool failures; an attempted check is not a passing result.

## Files to know

All paths relative to `src/demos/brainfreeze/`:

- `demo.ts`: entry point — finds the canvas the page template provides, sizes it, starts the game.
- `canvas_layout.ts`: pure logical-to-CSS and backing-bitmap layout calculation.
- `canvas_renderer.ts`: owns the Canvas 2D context, resize state, and per-frame logical transform.
- `renderer.ts`: drawing API for screens and the frame setup contract for the game loop.
- `game_loop.ts`: frame loop and coordination between input, updates, and rendering.
- `screen_manager.ts`: active-screen ownership, replacement, update, and rendering delegation.
- `sokoban_title_screen.ts`: title rendering and Enter transition to gameplay.
- `sokoban_game_screen.ts`: gameplay input mapping, Canvas rendering, level progression, and modals.
- `level_pack.ts`: ordered level-pack state and progression.
- `sokoban_game.ts`: movement rules, completion, restart, and undo. No browser APIs.
- `input.ts`: held/pressed keyboard state and focus-loss handling.
- `debug_metrics.ts`: frame intervals, render and simulation durations, update counts, and dropped time.
- `debug_overlay.ts`: backtick-toggleable timing and FPS readout.
- `level.ts`: shared level types.
- `levels/`: the three hardcoded level definitions.

Outside that directory:

- `content/games/brainfreeze.md`: the page, its description, and its declared aspect ratio.
- `templates/games/page.html`: supplies the `#game-canvas` element the demo attaches to.
- `package.json`: the `build:brainfreeze` esbuild script.

## Development notes

- [Project constraints](constraints.md) — what not to reach for, and why.
- [Milestones and architecture](PLAN.md)
- [Standalone tasks](TASKS.md)
- [Migration record](MIGRATION.md)

Repository-wide collaboration rules live in the root [AGENTS.md](../../AGENTS.md).
