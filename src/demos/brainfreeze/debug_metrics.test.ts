import { afterEach, describe, expect, it, vi } from "vitest";

import { DebugMetrics } from "./debug_metrics.ts";

afterEach(() => {
    vi.restoreAllMocks();
});

describe("DebugMetrics", () => {
    it("skips the initial frame interval and records later intervals without clamping", () => {
        const metrics = new DebugMetrics();

        metrics.onAnimationFrameStarted(1_000);
        expect(metrics.frameTimeMetric.sampleCount).toBe(0);

        metrics.onAnimationFrameStarted(1_050);
        metrics.onAnimationFrameStarted(1_600);

        expect(metrics.frameTimeMetric.sampleCount).toBe(2);
        expect(metrics.frameTimeMetric.averageValue).toBe(300);
        expect(metrics.frameTimeMetric.minValue).toBe(50);
        expect(metrics.frameTimeMetric.maxValue).toBe(550);
    });

    it("measures individual steps independently of their enclosing batch and render", () => {
        const metrics = new DebugMetrics();
        const clock = vi.spyOn(performance, "now").mockReturnValue(100);
        metrics.onGameFixedUpdateBatchStart();

        clock.mockReturnValue(101);
        metrics.onGameFixedUpdateStepStart();
        clock.mockReturnValue(104);
        metrics.onGameFixedUpdateSetComplete();

        clock.mockReturnValue(106);
        metrics.onGameFixedUpdateStepStart();
        clock.mockReturnValue(111);
        metrics.onGameFixedUpdateSetComplete();
        clock.mockReturnValue(114);
        metrics.onGameFixedUpdateBatchComplete();

        clock.mockReturnValue(120);
        metrics.onGameRenderStart();
        clock.mockReturnValue(124);
        metrics.onGameRenderComplete();

        expect(metrics.fixedUpdateStepTimeMetric.sampleCount).toBe(2);
        expect(metrics.fixedUpdateStepTimeMetric.averageValue).toBe(4);
        expect(metrics.fixedUpdateStepTimeMetric.minValue).toBe(3);
        expect(metrics.fixedUpdateStepTimeMetric.maxValue).toBe(5);
        expect(metrics.fixedUpdateBatchTimeMetric.sampleCount).toBe(1);
        expect(metrics.fixedUpdateBatchTimeMetric.averageValue).toBe(14);
        expect(metrics.renderTimeMetric.sampleCount).toBe(1);
        expect(metrics.renderTimeMetric.averageValue).toBe(4);
    });

    it("starts a fresh timing measurement for each batch and render", () => {
        const metrics = new DebugMetrics();
        const clock = vi.spyOn(performance, "now").mockReturnValue(100);
        metrics.onGameFixedUpdateBatchStart();
        clock.mockReturnValue(102);
        metrics.onGameFixedUpdateBatchComplete();
        metrics.onGameRenderStart();
        clock.mockReturnValue(105);
        metrics.onGameRenderComplete();

        clock.mockReturnValue(200);
        metrics.onGameFixedUpdateBatchStart();
        clock.mockReturnValue(204);
        metrics.onGameFixedUpdateBatchComplete();
        metrics.onGameRenderStart();
        clock.mockReturnValue(209);
        metrics.onGameRenderComplete();

        expect(metrics.fixedUpdateBatchTimeMetric.sampleCount).toBe(2);
        expect(metrics.fixedUpdateBatchTimeMetric.averageValue).toBe(3);
        expect(metrics.renderTimeMetric.sampleCount).toBe(2);
        expect(metrics.renderTimeMetric.averageValue).toBe(4);
        expect(metrics.fixedUpdateStepTimeMetric.sampleCount).toBe(0);
    });

    it("includes zero-tick frames in update counts and dropped-time statistics", () => {
        const metrics = new DebugMetrics();
        vi.spyOn(performance, "now").mockReturnValue(100);

        metrics.recordFixedUpdateBatch(0, 0);
        metrics.recordFixedUpdateBatch(3, 0.025);

        expect(metrics.fixedUpdateStepCountMetric.sampleCount).toBe(2);
        expect(metrics.fixedUpdateStepCountMetric.averageValue).toBe(1.5);
        expect(metrics.fixedUpdateStepCountMetric.minValue).toBe(0);
        expect(metrics.fixedUpdateStepCountMetric.maxValue).toBe(3);
        expect(metrics.droppedTimeMetric.sampleCount).toBe(2);
        expect(metrics.droppedTimeMetric.averageValue).toBe(0.0125);
        expect(metrics.droppedTimeMetric.minValue).toBe(0);
        expect(metrics.droppedTimeMetric.maxValue).toBe(0.025);
    });
});
