import { describe, expect, it, vi } from "vitest";

import { CanvasRenderer } from "./canvas_renderer.ts";

function createContext() {
    const resetTransform = vi.fn();
    const clearRect = vi.fn();
    const setTransform = vi.fn();
    const context = {
        resetTransform,
        clearRect,
        setTransform,
        imageSmoothingEnabled: true,
    } as unknown as CanvasRenderingContext2D;

    return { context, resetTransform, clearRect, setTransform };
}

function createHarness(logicalWidth = 512, logicalHeight = 512) {
    const context = createContext();
    const widthAssignments = vi.fn();
    const heightAssignments = vi.fn();
    let bitmapWidth = 300;
    let bitmapHeight = 150;

    const canvas = {
        get width() {
            return bitmapWidth;
        },
        set width(value: number) {
            widthAssignments(value);
            bitmapWidth = value;
        },
        get height() {
            return bitmapHeight;
        },
        set height(value: number) {
            heightAssignments(value);
            bitmapHeight = value;
        },
        getContext: vi.fn().mockReturnValue(context.context),
    } as unknown as HTMLCanvasElement;

    return {
        canvas,
        context,
        widthAssignments,
        heightAssignments,
        renderer: new CanvasRenderer(canvas, logicalWidth, logicalHeight),
    };
}

describe("CanvasRenderer", () => {
    it("rejects a canvas without a 2D rendering context", () => {
        const canvas = {
            getContext: vi.fn().mockReturnValue(null),
        } as unknown as HTMLCanvasElement;

        expect(() => new CanvasRenderer(canvas, 512, 512)).toThrow(
            "cannot get 2d context from canvas element",
        );
    });

    it("updates the backing bitmap for the CSS size and device pixel ratio", () => {
        const { canvas, renderer, widthAssignments, heightAssignments } = createHarness();

        renderer.resize(444, 654, 2);

        expect(canvas.width).toBe(888);
        expect(canvas.height).toBe(1308);
        expect(widthAssignments).toHaveBeenCalledExactlyOnceWith(888);
        expect(heightAssignments).toHaveBeenCalledExactlyOnceWith(1308);
    });

    it("does not reassign unchanged bitmap dimensions", () => {
        const { renderer, widthAssignments, heightAssignments } = createHarness();
        renderer.resize(444, 654, 2);
        widthAssignments.mockClear();
        heightAssignments.mockClear();

        renderer.resize(444, 654, 2);

        expect(widthAssignments).not.toHaveBeenCalled();
        expect(heightAssignments).not.toHaveBeenCalled();

        renderer.resize(444, 700, 2);

        expect(widthAssignments).not.toHaveBeenCalled();
        expect(heightAssignments).toHaveBeenCalledExactlyOnceWith(1400);
    });

    it("returns null before the renderer has a drawable layout", () => {
        const { renderer, context } = createHarness();

        expect(renderer.beginFrame()).toBeNull();
        expect(context.resetTransform).not.toHaveBeenCalled();
        expect(context.clearRect).not.toHaveBeenCalled();
        expect(context.setTransform).not.toHaveBeenCalled();
    });

    it("clears in bitmap coordinates before applying the logical game transform", () => {
        const { renderer, context } = createHarness();
        renderer.resize(444, 654, 2);

        const result = renderer.beginFrame();

        expect(result).toBe(context.context);
        expect(context.resetTransform).toHaveBeenCalledOnce();
        expect(context.clearRect).toHaveBeenCalledExactlyOnceWith(0, 0, 888, 1308);
        expect(context.setTransform).toHaveBeenCalledExactlyOnceWith(
            1.734375,
            0,
            0,
            1.734375,
            0,
            210,
        );
        expect(context.context.imageSmoothingEnabled).toBe(false);
        expect(context.resetTransform.mock.invocationCallOrder[0]).toBeLessThan(
            context.clearRect.mock.invocationCallOrder[0],
        );
        expect(context.clearRect.mock.invocationCallOrder[0]).toBeLessThan(
            context.setTransform.mock.invocationCallOrder[0],
        );
    });

    it("suspends rendering at zero CSS size and recovers after a later resize", () => {
        const { renderer, context } = createHarness();
        renderer.resize(512, 512, 1);
        expect(renderer.beginFrame()).toBe(context.context);
        context.resetTransform.mockClear();
        context.clearRect.mockClear();
        context.setTransform.mockClear();

        renderer.resize(0, 512, 1);

        expect(renderer.beginFrame()).toBeNull();
        expect(context.resetTransform).not.toHaveBeenCalled();
        expect(context.clearRect).not.toHaveBeenCalled();
        expect(context.setTransform).not.toHaveBeenCalled();

        renderer.resize(256, 512, 2);

        expect(renderer.beginFrame()).toBe(context.context);
        expect(context.clearRect).toHaveBeenCalledExactlyOnceWith(0, 0, 512, 1024);
        expect(context.setTransform).toHaveBeenCalledExactlyOnceWith(1, 0, 0, 1, 0, 256);
    });
});
