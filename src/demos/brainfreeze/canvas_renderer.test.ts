import { describe, expect, it, vi } from "vitest";

import { CanvasRenderer } from "./canvas_renderer.ts";
import { sokobanAtlasFixture } from "./sokoban_atlas.fixture.ts";
import { Sprite } from "./texture_atlas.ts";

type TextDrawingState = Pick<
    CanvasRenderingContext2D,
    "font" | "fillStyle" | "textAlign" | "textBaseline"
>;

function readTextState({ font, fillStyle, textAlign, textBaseline }: TextDrawingState) {
    return { font, fillStyle, textAlign, textBaseline };
}

function createContext() {
    const resetTransform = vi.fn();
    const clearRect = vi.fn();
    const setTransform = vi.fn();
    const drawImage = vi.fn();
    const context = {
        resetTransform,
        clearRect,
        setTransform,
        drawImage,
        imageSmoothingEnabled: true,
    } as unknown as CanvasRenderingContext2D;

    return { context, resetTransform, clearRect, setTransform, drawImage };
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
    it("draws the atlas crop at its native size in logical coordinates", () => {
        const { renderer, context } = createHarness();
        const sprite = Sprite.withAtlasRegionName(sokobanAtlasFixture, "player_front_frame_1");
        renderer.resize(512, 512, 2);

        renderer.beginFrame()?.drawSprite(sprite, 75, 71);

        expect(context.drawImage).toHaveBeenCalledExactlyOnceWith(
            sokobanAtlasFixture.image,
            224,
            8,
            42,
            50,
            75,
            71,
            42,
            50,
        );
    });

    it("draws a filled rectangle at the supplied coordinates using the requested color", () => {
        const fillRect = vi.fn(function (this: Pick<CanvasRenderingContext2D, "fillStyle">) {
            return this.fillStyle;
        });
        const context = { fillStyle: "#000000", fillRect };
        const canvas = { getContext: () => context } as unknown as HTMLCanvasElement;
        const renderer = new CanvasRenderer(canvas, 512, 512);

        renderer.fillRect(19, 43, 200, 80, "#1E1E2E");

        expect(fillRect).toHaveBeenCalledExactlyOnceWith(19, 43, 200, 80);
        expect(fillRect).toHaveReturnedWith("#1E1E2E");
    });

    it.each([
        {
            text: "Brainfreeze",
            x: 256,
            y: 150,
            anchor: "center",
            fontWeight: "bold",
            fontSize: 56,
            fontFamily: "Arial",
            color: "#89dceb",
            expectedFont: /^bold 56px Arial$/,
            textAlign: "center",
            textBaseline: "middle",
        },
        {
            text: "Next level",
            x: 125,
            y: 85,
            anchor: "top-left",
            fontWeight: undefined,
            fontSize: 24,
            fontFamily: "sans-serif",
            color: "#fab387",
            expectedFont: /^(?:normal )?24px sans-serif$/,
            textAlign: "left",
            textBaseline: "top",
        },
    ] as const)("draws $anchor text and preserves the caller's drawing state", (example) => {
        const initialState: TextDrawingState = {
            font: "italic 18px serif",
            fillStyle: "#000000",
            textAlign: "right",
            textBaseline: "alphabetic",
        };
        let savedState: TextDrawingState | undefined;
        const draws: ({ text: string; x: number; y: number } & TextDrawingState)[] = [];
        const context = {
            ...initialState,
            save() {
                savedState = readTextState(this);
            },
            restore() {
                Object.assign(this, savedState);
                savedState = undefined;
            },
            fillText(text: string, x: number, y: number) {
                draws.push({ text, x, y, ...readTextState(this), font: this.font.trim() });
            },
        };
        const canvas = { getContext: () => context } as unknown as HTMLCanvasElement;
        const renderer = new CanvasRenderer(canvas, 512, 512);

        renderer.drawText(example.text, example.x, example.y, {
            anchor: example.anchor,
            fontFamily: example.fontFamily,
            fontSize: example.fontSize,
            fontWeight: example.fontWeight,
            color: example.color,
        });

        expect(draws).toEqual([
            {
                text: example.text,
                x: example.x,
                y: example.y,
                font: expect.stringMatching(example.expectedFont),
                fillStyle: example.color,
                textAlign: example.textAlign,
                textBaseline: example.textBaseline,
            },
        ]);
        expect(readTextState(context)).toEqual(initialState);
    });

    it("rejects a canvas without a 2D rendering context", () => {
        const canvas = {
            getContext: vi.fn().mockReturnValue(null),
        } as unknown as HTMLCanvasElement;

        expect(() => new CanvasRenderer(canvas, 512, 512)).toThrow(
            "cannot get 2d context from canvas element",
        );
    });

    it("updates the backing bitmap for the CSS size and device pixel ratio", () => {
        const { canvas, renderer } = createHarness(640, 360);

        renderer.resize(444, 654, 2);

        expect(canvas.width).toBe(888);
        expect(canvas.height).toBe(1308);
        expect(renderer.logicalWidth).toBe(640);
        expect(renderer.logicalHeight).toBe(360);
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

        expect(result).toBe(renderer);
        expect(result?.canvasContext_TEMP).toBe(context.context);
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
        expect(renderer.beginFrame()).toBe(renderer);

        renderer.resize(0, 512, 1);

        expect(renderer.beginFrame()).toBeNull();
        expect(context.resetTransform).toHaveBeenCalledOnce();
        expect(context.clearRect).toHaveBeenCalledOnce();
        expect(context.setTransform).toHaveBeenCalledOnce();

        renderer.resize(256, 512, 2);

        expect(renderer.beginFrame()).toBe(renderer);
        expect(context.clearRect).toHaveBeenLastCalledWith(0, 0, 512, 1024);
        expect(context.setTransform).toHaveBeenLastCalledWith(1, 0, 0, 1, 0, 256);
    });
});
