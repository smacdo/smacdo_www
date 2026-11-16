import { Input } from "./input.ts";
import { Screen, ScreenManager } from "./screen_manager.ts";
import { DebugMetrics } from "./debug_metrics.ts";
import { DebugOverlay } from "./debug_overlay.ts";

// TODO: rename private members to underscore to match convention. also mark as private!
// TODO: Detect suspend/resume events and then consider resetting loop timer, eg:
//        previousTimestampMs = null
//        accumulatorFixedStep = 0

const DEFAULT_FIXED_TIMESTEP_SEC = 1 / 60;
const DEFAULT_MAX_STEPS_PER_FRAME = 5;
const MAX_FRAME_DELTA_SEC = 0.1;

export class GameLoop {
    /** The amount of time (in fractions of a seconds) per simulation update. */
    fixedTimestepSec: number;

    /** The maximum number of updates allowed per frame. */
    maxStepsPerFrame: number;

    /**  Tracks the amount of time that has passed since the last simulation update. */
    frameAccumulatorSec: number;

    renderer: FrameRenderer;
    input: Input;
    previousTimestampMs: number | null;
    screenManager: ScreenManager;
    debugMetrics: DebugMetrics;
    debugOverlay: DebugOverlay;

    constructor(renderer: FrameRenderer, input: Input, initialScreen: Screen) {
        this.renderer = renderer;
        this.input = input;

        this.fixedTimestepSec = DEFAULT_FIXED_TIMESTEP_SEC;
        this.maxStepsPerFrame = DEFAULT_MAX_STEPS_PER_FRAME;
        this.frameAccumulatorSec = 0;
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
        // The first frame establishes the clock and will not advance the simulation.
        const frameDeltaSec =
            this.previousTimestampMs === null ? 0 : (timestampMs - this.previousTimestampMs) / 1000;
        const clampedDeltaSec = Math.min(frameDeltaSec, MAX_FRAME_DELTA_SEC); // Protect against unusually large gaps.

        this.previousTimestampMs = timestampMs;

        // Perform variable rate updates (input processing, ui, animation etc) exactly once per frame.
        {
            // TODO: track variable rate update time
            this.screenManager.frameUpdate(clampedDeltaSec, this.input);
        }

        // Advance game state by consiuming accumulated time to run zero or more fixed updates. The
        // number of fixed steps is clamped to prevent simulation runaway.
        this.debugMetrics.onGameFixedUpdateBatchStart();

        this.frameAccumulatorSec += clampedDeltaSec;

        let droppedTimeSec = frameDeltaSec - clampedDeltaSec;
        let steps = 0;

        while (this.frameAccumulatorSec >= this.fixedTimestepSec && steps < this.maxStepsPerFrame) {
            this.input.beginFixedUpdate();
            this.debugOverlay.inputUpdate(this.input);

            this.debugMetrics.onGameFixedUpdateStepStart();
            this.screenManager.fixedUpdate(this.fixedTimestepSec, this.input);
            this.debugMetrics.onGameFixedUpdateSetComplete();

            this.frameAccumulatorSec -= this.fixedTimestepSec;
            steps += 1;
        }

        this.debugMetrics.onGameFixedUpdateBatchComplete();

        // Overload policy: Drop overdue simulation time while retaining the fraction towards the
        // next fixed update.
        if (this.frameAccumulatorSec >= this.fixedTimestepSec) {
            const remainderSec = this.frameAccumulatorSec % this.fixedTimestepSec;
            droppedTimeSec += this.frameAccumulatorSec - remainderSec;

            this.frameAccumulatorSec = remainderSec;
        }

        this.debugMetrics.recordFixedUpdateBatch(steps, droppedTimeSec);

        // Render the game state.
        const alpha = this.frameAccumulatorSec / this.fixedTimestepSec;
        let canvasContext;

        {
            this.debugMetrics.onGameRenderStart();

            canvasContext = this.renderer.beginFrame();

            if (canvasContext != null) {
                this.screenManager.render(canvasContext, alpha);
            }

            this.debugMetrics.onGameRenderComplete();
        }

        // Render the debug overlay.
        if (canvasContext != null) {
            this.debugOverlay.render(canvasContext, this.debugMetrics);
        }

        // Post frame clean up. Clears per-frame input data, metrics etc.
        requestAnimationFrame((timestamp) => this.frame(timestamp));
    }
}

interface FrameRenderer {
    beginFrame(): CanvasRenderingContext2D | null;
}
