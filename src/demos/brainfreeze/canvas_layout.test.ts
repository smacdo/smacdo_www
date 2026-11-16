import { describe, expect, it } from "vitest";

import { calculateCanvasLayout } from "./canvas_layout.ts";

describe("calculateCanvasLayout", () => {
    it("preserves a matching logical and CSS size at standard DPI", () => {
        expect(calculateCanvasLayout(512, 512, 512, 512, 1)).toEqual({
            bitmapWidth: 512,
            bitmapHeight: 512,
            scale: 1,
            outputX: 0,
            outputY: 0,
            outputWidth: 512,
            outputHeight: 512,
        });
    });

    it("fits a square game to the width of a portrait output and centers it vertically", () => {
        const layout = calculateCanvasLayout(512, 512, 444, 654, 2);

        expect(layout).not.toBeNull();
        expect(layout?.bitmapWidth).toBe(888);
        expect(layout?.bitmapHeight).toBe(1308);
        expect(layout?.scale).toBeCloseTo(0.8671875);
        expect(layout?.outputX).toBeCloseTo(0);
        expect(layout?.outputY).toBeCloseTo(105);
        expect(layout?.outputWidth).toBeCloseTo(444);
        expect(layout?.outputHeight).toBeCloseTo(444);
    });

    it("fits an arbitrary logical aspect ratio without stretching", () => {
        const layout = calculateCanvasLayout(640, 512, 444, 654, 2);

        expect(layout).not.toBeNull();
        expect(layout?.scale).toBeCloseTo(0.69375);
        expect(layout?.outputX).toBeCloseTo(0);
        expect(layout?.outputY).toBeCloseTo(149.4);
        expect(layout?.outputWidth).toBeCloseTo(444);
        expect(layout?.outputHeight).toBeCloseTo(355.2);
    });

    it("fits to the height of a landscape output and centers it horizontally", () => {
        const layout = calculateCanvasLayout(512, 512, 1440, 1000, 1.5);

        expect(layout).not.toBeNull();
        expect(layout?.bitmapWidth).toBe(2160);
        expect(layout?.bitmapHeight).toBe(1500);
        expect(layout?.scale).toBeCloseTo(1.953125);
        expect(layout?.outputX).toBeCloseTo(220);
        expect(layout?.outputY).toBeCloseTo(0);
        expect(layout?.outputWidth).toBeCloseTo(1000);
        expect(layout?.outputHeight).toBeCloseTo(1000);
    });

    it("rounds fractional backing-bitmap dimensions to whole pixels", () => {
        const layout = calculateCanvasLayout(100, 100, 101.25, 50.75, 1.5);

        expect(layout).not.toBeNull();
        expect(layout?.bitmapWidth).toBe(152);
        expect(layout?.bitmapHeight).toBe(76);
        expect(layout?.scale).toBeCloseTo(0.5075);
        expect(layout?.outputX).toBeCloseTo(25.25);
        expect(layout?.outputY).toBeCloseTo(0);
    });

    it.each([
        { dimension: "width", cssWidth: 0, cssHeight: 100 },
        { dimension: "height", cssWidth: 100, cssHeight: 0 },
        { dimension: "width and height", cssWidth: 0, cssHeight: 0 },
    ])("returns null for a zero CSS $dimension", ({ cssWidth, cssHeight }) => {
        expect(calculateCanvasLayout(512, 512, cssWidth, cssHeight, 2)).toBeNull();
    });

    it.each([
        {
            argument: "logicalWidth",
            values: [0, -1, Number.NaN, Number.POSITIVE_INFINITY],
            expectedError: /logicalWidth must be a positive finite number/,
        },
        {
            argument: "logicalHeight",
            values: [0, -1, Number.NaN, Number.POSITIVE_INFINITY],
            expectedError: /logicalHeight must be a positive finite number/,
        },
        {
            argument: "cssWidth",
            values: [-1, Number.NaN, Number.POSITIVE_INFINITY],
            expectedError: /cssWidth must be a non-negative finite number/,
        },
        {
            argument: "cssHeight",
            values: [-1, Number.NaN, Number.POSITIVE_INFINITY],
            expectedError: /cssHeight must be a non-negative finite number/,
        },
        {
            argument: "devicePixelRatio",
            values: [0, -1, Number.NaN, Number.POSITIVE_INFINITY],
            expectedError: /devicePixelRatio must be a positive finite number/,
        },
    ])("rejects invalid $argument values", ({ argument, values, expectedError }) => {
        const validArguments = {
            logicalWidth: 512,
            logicalHeight: 512,
            cssWidth: 512,
            cssHeight: 512,
            devicePixelRatio: 1,
        };

        for (const value of values) {
            const argumentsWithInvalidValue = { ...validArguments, [argument]: value };

            expect(() =>
                calculateCanvasLayout(
                    argumentsWithInvalidValue.logicalWidth,
                    argumentsWithInvalidValue.logicalHeight,
                    argumentsWithInvalidValue.cssWidth,
                    argumentsWithInvalidValue.cssHeight,
                    argumentsWithInvalidValue.devicePixelRatio,
                ),
            ).toThrow(expectedError);
        }
    });
});
