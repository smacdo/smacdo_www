import { vi } from "vitest";

import type { ScreenRenderer } from "./renderer.ts";

export function createScreenRenderer(context = {} as CanvasRenderingContext2D) {
    return {
        logicalWidth: 512,
        logicalHeight: 512,
        drawText: vi.fn<ScreenRenderer["drawText"]>(),
        fillRect: vi.fn<ScreenRenderer["fillRect"]>(),
        drawSprite: vi.fn<ScreenRenderer["drawSprite"]>(),
        canvasContext_TEMP: context,
    } satisfies ScreenRenderer;
}
