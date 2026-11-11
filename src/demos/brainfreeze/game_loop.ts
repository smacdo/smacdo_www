import { Input } from "./input.ts";
import { Screen, ScreenManager } from "./screen_manager.ts";
import { DebugMetrics } from "./debug_metrics.ts";
import { DebugOverlay } from "./debug_overlay.ts";

// TODO: rename private members to underscore to match convention. also mark as private!

export class GameLoop {
    canvasContext: CanvasRenderingContext2D;
    input: Input;
    previousTimestampMs: number | null;
    screenManager: ScreenManager;
    debugMetrics: DebugMetrics;
    debugOverlay: DebugOverlay;

    constructor(canvasContext: CanvasRenderingContext2D, input: Input, initialScreen: Screen) {
        this.canvasContext = canvasContext;
        this.input = input;
        this.previousTimestampMs = null;
        this.screenManager = new ScreenManager(initialScreen);
        this.debugMetrics = new DebugMetrics();
        this.debugOverlay = new DebugOverlay();
    }

    /** Starts the game loop. */
    start() {
        console.log("game started");
        requestAnimationFrame((timestamp) => this.frame(timestamp));
    }

    /**
     * Triggers game state updates and rendering as needed, depending on the
     * amount of time that has elapsed since the last call to `frame()`.
     */
    frame(timestampMs: number) {
        // Notify debug metrics that a new animation frame has started.
        this.debugMetrics.onAnimationFrameStarted(timestampMs);

        // Calculate the amount of time that has elapsed since the last time `frame()` was called.
        const rawDeltaTimeMs =
            this.previousTimestampMs === null ? 0 : timestampMs - this.previousTimestampMs;
        const deltaTimeMs = Math.min(rawDeltaTimeMs, 100);

        this.previousTimestampMs = timestampMs;

        // TODO: Implement a fixed time step accumulator rather than running one update and render
        // each animation frame callback.

        // Advance game simulation render.
        {
            this.debugMetrics.onGameUpdateStart();
            this.screenManager.update(deltaTimeMs / 1000, this.input);
            this.debugMetrics.onGameUpdateComplete();
        }

        // Render the game.
        {
            this.debugMetrics.onGameRenderStart();
            this.screenManager.render(this.canvasContext); // TODO: clear the canvas each frame.
            this.debugMetrics.onGameRenderComplete();
        }

        this.debugOverlay.update(this.input);
        this.debugOverlay.render(this.canvasContext, this.debugMetrics);

        // Post frame clean up.
        this.input.endFrame();
        requestAnimationFrame((timestamp) => this.frame(timestamp));
    }
}
