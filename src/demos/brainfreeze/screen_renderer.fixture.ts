import type { ScreenRenderer } from "./renderer.ts";

export function createScreenRenderer(context: CanvasRenderingContext2D): ScreenRenderer {
    return {
        logicalWidth: 512,
        logicalHeight: 512,
        canvasContext_TEMP: context,
    };
}
