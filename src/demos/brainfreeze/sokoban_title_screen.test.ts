import { describe, expect, it, vi } from "vitest";

import type { FixedInput } from "./input.ts";
import { ScreenManager, type Screen } from "./screen_manager.ts";
import { createScreenRenderer } from "./screen_renderer.fixture.ts";
import { sokobanAtlasFixture } from "./sokoban_atlas.fixture.ts";
import { SokobanTitleScreen } from "./sokoban_title_screen.ts";

function createInput(...pressedKeys: string[]): FixedInput {
    return {
        isKeyDown: (key) => pressedKeys.includes(key),
        wasKeyPressed: (key) => pressedKeys.includes(key),
        wasKeyReleased: () => false,
    };
}

describe("SokobanTitleScreen", () => {
    it("stays on the title until a fixed update sees Enter, then renders gameplay", () => {
        const gameScreen = {
            frameUpdate: vi.fn<Screen["frameUpdate"]>(),
            fixedUpdate: vi.fn<Screen["fixedUpdate"]>().mockReturnValue(null),
            render: vi.fn<Screen["render"]>(),
        } satisfies Screen;
        const titleScreen = new SokobanTitleScreen(gameScreen, sokobanAtlasFixture);
        const manager = new ScreenManager(titleScreen);
        const renderer = createScreenRenderer({} as CanvasRenderingContext2D);

        manager.frameUpdate(0.008, createInput("Enter"));
        manager.fixedUpdate(1 / 60, createInput("w"));
        manager.render(renderer, 0.5);

        expect(manager.activeScreen).toBe(titleScreen);
        expect(renderer.drawText).toHaveBeenCalledWith(
            "Brainfreeze",
            expect.any(Number),
            expect.any(Number),
            expect.objectContaining({ anchor: "center", fontWeight: "bold" }),
        );
        expect(gameScreen.render).not.toHaveBeenCalled();

        manager.fixedUpdate(1 / 60, createInput("Enter"));
        manager.render(renderer, 0.25);

        expect(manager.activeScreen).toBe(gameScreen);
        expect(gameScreen.fixedUpdate).not.toHaveBeenCalled();
        expect(gameScreen.render).toHaveBeenCalledExactlyOnceWith(renderer, 0.25);
    });

    it("does not start again from held Enter without a new press", () => {
        const gameScreen: Screen = {
            frameUpdate: vi.fn(),
            fixedUpdate: vi.fn().mockReturnValue(null),
            render: vi.fn(),
        };
        const titleScreen = new SokobanTitleScreen(gameScreen, sokobanAtlasFixture);
        const input = createInput();
        input.isKeyDown = () => true;

        expect(titleScreen.fixedUpdate(1 / 60, input)).toBeNull();
    });
});
