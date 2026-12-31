import { vi } from "vitest";

import type { ScreenRenderer } from "./renderer.ts";

export function createScreenRenderer(context: CanvasRenderingContext2D) {
    return {
        logicalWidth: 512,
        logicalHeight: 512,
        drawText: vi.fn<ScreenRenderer["drawText"]>(),
        fillRect: vi.fn<ScreenRenderer["fillRect"]>(),
        canvasContext_TEMP: context,
    } satisfies ScreenRenderer;
}
