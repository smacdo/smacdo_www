import { describe, expect, it, vi } from "vitest";

import { DebugMetrics } from "./debug_metrics.ts";
import { DebugOverlay } from "./debug_overlay.ts";
import type { FixedInput } from "./input.ts";
import { createScreenRenderer } from "./screen_renderer.fixture.ts";

function createInput(...pressed: string[]): FixedInput {
    return {
        isKeyDown: () => false,
        wasKeyPressed: (key) => pressed.includes(key),
        wasKeyReleased: () => false,
    };
}

function createContext(): CanvasRenderingContext2D {
    return {
        fillRect: vi.fn(),
        fillText: vi.fn(),
    } as unknown as CanvasRenderingContext2D;
}

function createMetrics(): DebugMetrics {
    const metrics = new DebugMetrics();
    metrics.onAnimationFrameStarted(0);
    metrics.onAnimationFrameStarted(20);
    metrics.onAnimationFrameStarted(60);
    return metrics;
}

function row(context: CanvasRenderingContext2D, name: string): string[] {
    const text = vi.mocked(context.fillText).mock.calls.map(([value]) => value);
    const index = text.indexOf(name);
    return text.slice(index, index + 4);
}

describe("DebugOverlay", () => {
    it("starts hidden and ignores unrelated presses and held backtick without a press edge", () => {
        const overlay = new DebugOverlay();
        const context = createContext();
        const renderer = createScreenRenderer(context);
        const metrics = createMetrics();
        overlay.render(renderer, metrics);
        const input = createInput("w");
        input.isKeyDown = (key) => key === "`";

        overlay.inputUpdate(input);
        overlay.render(renderer, metrics);

        expect(context.fillRect).not.toHaveBeenCalled();
        expect(context.fillText).not.toHaveBeenCalled();
    });

    it("stays visible across empty ticks and renders until a new toggle press", () => {
        const overlay = new DebugOverlay();
        const context = createContext();
        const renderer = createScreenRenderer(context);
        const metrics = createMetrics();
        overlay.inputUpdate(createInput("`"));
        overlay.render(renderer, metrics);
        expect(context.fillRect).toHaveBeenCalledOnce();
        expect(context.fillText).toHaveBeenCalledWith(
            "Debug Stats",
            expect.any(Number),
            expect.any(Number),
        );

        vi.mocked(context.fillText).mockClear();
        overlay.inputUpdate(createInput());
        overlay.render(renderer, metrics);
        expect(context.fillText).toHaveBeenCalledWith(
            "Debug Stats",
            expect.any(Number),
            expect.any(Number),
        );

        vi.mocked(context.fillText).mockClear();
        vi.mocked(context.fillRect).mockClear();
        overlay.inputUpdate(createInput("`"));
        overlay.render(renderer, metrics);
        expect(context.fillRect).not.toHaveBeenCalled();
        expect(context.fillText).not.toHaveBeenCalled();
    });

    it("formats measured statistics and reverses interval extrema for the FPS row", () => {
        const overlay = new DebugOverlay();
        const metrics = createMetrics();
        metrics.renderTimeMetric.push(2, 100);
        metrics.renderTimeMetric.push(4, 120);
        metrics.fixedUpdateStepTimeMetric.push(1, 100);
        metrics.fixedUpdateStepTimeMetric.push(3, 120);
        const context = createContext();
        overlay.inputUpdate(createInput("`"));

        overlay.render(createScreenRenderer(context), metrics);

        expect(row(context, "FPS")).toEqual(["FPS", "33.33", "25.00", "50.00"]);
        expect(row(context, "Frame ms")).toEqual(["Frame ms", "30.00", "20.00", "40.00"]);
        expect(row(context, "Render ms")).toEqual(["Render ms", "3.00", "2.00", "4.00"]);
        expect(row(context, "Update ms")).toEqual(["Update ms", "2.00", "1.00", "3.00"]);
    });

    it("shows N/A for render and simulation metrics that have no samples", () => {
        const overlay = new DebugOverlay();
        const metrics = createMetrics();
        const context = createContext();
        overlay.inputUpdate(createInput("`"));

        overlay.render(createScreenRenderer(context), metrics);

        expect(row(context, "Render ms")).toEqual(["Render ms", "N/A", "N/A", "N/A"]);
        expect(row(context, "Update ms")).toEqual(["Update ms", "N/A", "N/A", "N/A"]);
    });
});
