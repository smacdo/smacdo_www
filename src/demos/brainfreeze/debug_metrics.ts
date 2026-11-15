import { Stopwatch, TimeSampleAccumulator } from "./debug.ts";

const DEFAULT_SAMPLE_TIME_MS = 5000;
const DEFAULT_MAX_FAMES_PER_SEC = 500;

/** Centralized tracking of game engine metrics. */
export class DebugMetrics {
    private _previousFrameTimestampMs: number | null;

    private _renderTimer: Stopwatch;
    private _fixedUpdateStepTimer: Stopwatch;
    private _fixedUpdateBatchTimer: Stopwatch;

    /** Measures the latency between requestAnimationFrame callbacks. */
    frameTimeMetric: TimeSampleAccumulator;

    /** Measures game specific render time, eg time spent in ScreenManager. */
    renderTimeMetric: TimeSampleAccumulator;

    /** Measures game specific update time, eg time spent in ScreenManager. */
    fixedUpdateStepTimeMetric: TimeSampleAccumulator;

    /** Measures the amount of time spent per-frame running fixed update steps. */
    fixedUpdateBatchTimeMetric: TimeSampleAccumulator;

    /** Measures the number of fixed update steps taken per frame. */
    fixedUpdateStepCountMetric: TimeSampleAccumulator;

    /** Measures the amount of dropped time per frame. */
    droppedTimeMetric: TimeSampleAccumulator;

    constructor() {
        this._previousFrameTimestampMs = null;

        this._renderTimer = new Stopwatch();
        this._fixedUpdateStepTimer = new Stopwatch();
        this._fixedUpdateBatchTimer = new Stopwatch();

        this.frameTimeMetric = new TimeSampleAccumulator(
            DEFAULT_SAMPLE_TIME_MS,
            DEFAULT_MAX_FAMES_PER_SEC,
        );
        this.renderTimeMetric = new TimeSampleAccumulator(
            DEFAULT_SAMPLE_TIME_MS,
            DEFAULT_MAX_FAMES_PER_SEC,
        );
        this.fixedUpdateStepTimeMetric = new TimeSampleAccumulator(
            DEFAULT_SAMPLE_TIME_MS,
            DEFAULT_MAX_FAMES_PER_SEC,
        );
        this.fixedUpdateBatchTimeMetric = new TimeSampleAccumulator(
            DEFAULT_SAMPLE_TIME_MS,
            DEFAULT_MAX_FAMES_PER_SEC,
        );
        this.fixedUpdateStepCountMetric = new TimeSampleAccumulator(
            DEFAULT_SAMPLE_TIME_MS,
            DEFAULT_MAX_FAMES_PER_SEC,
        );
        this.droppedTimeMetric = new TimeSampleAccumulator(
            DEFAULT_SAMPLE_TIME_MS,
            DEFAULT_MAX_FAMES_PER_SEC,
        );
    }

    /**
     * Called at the start of an `requestAnimationFrame` callback to monitor the rate at which
     * animation frames are generated.
     */
    onAnimationFrameStarted(nowTimeMs: number) {
        if (this._previousFrameTimestampMs !== null) {
            const frameTimeDeltaMs = nowTimeMs - this._previousFrameTimestampMs;
            this.frameTimeMetric.push(frameTimeDeltaMs, nowTimeMs);
        }

        this._previousFrameTimestampMs = nowTimeMs;
    }

    onGameRenderStart() {
        this._renderTimer.start();
    }

    onGameRenderComplete() {
        this.renderTimeMetric.push(this._renderTimer.stop(), performance.now());
    }

    onGameFixedUpdateBatchStart() {
        this._fixedUpdateBatchTimer.start();
    }

    onGameFixedUpdateBatchComplete() {
        this.fixedUpdateBatchTimeMetric.push(this._fixedUpdateBatchTimer.stop(), performance.now());
    }

    onGameFixedUpdateStepStart() {
        this._fixedUpdateStepTimer.start();
    }

    onGameFixedUpdateSetComplete() {
        this.fixedUpdateStepTimeMetric.push(this._fixedUpdateStepTimer.stop(), performance.now());
    }

    recordFixedUpdateBatch(steps: number, droppedTime: number) {
        const now = performance.now();
        this.fixedUpdateStepCountMetric.push(steps, now);
        this.droppedTimeMetric.push(droppedTime, now);
    }
}
