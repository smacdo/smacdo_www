import { describe, expect, it, vi } from "vitest";

import type { FixedInput, HeldInput } from "./input.ts";
import { ScreenManager, type Screen } from "./screen_manager.ts";
import { createScreenRenderer } from "./screen_renderer.fixture.ts";

function createInput(): FixedInput {
    return {
        isKeyDown: vi.fn().mockReturnValue(false),
        wasKeyPressed: vi.fn().mockReturnValue(false),
        wasKeyReleased: vi.fn().mockReturnValue(false),
    };
}

function createScreen(nextScreen: Screen | null = null) {
    return {
        frameUpdate: vi.fn<Screen["frameUpdate"]>(),
        fixedUpdate: vi.fn<Screen["fixedUpdate"]>().mockReturnValue(nextScreen),
        render: vi.fn<Screen["render"]>(),
    } satisfies Screen;
}

describe("ScreenManager", () => {
    it("delegates frame updates with elapsed time and held input without advancing simulation", () => {
        const screen = createScreen();
        const input: HeldInput = { isKeyDown: vi.fn().mockReturnValue(true) };
        const manager = new ScreenManager(screen);

        manager.frameUpdate(0.008, input);

        expect(screen.frameUpdate).toHaveBeenCalledExactlyOnceWith(0.008, input);
        expect(screen.fixedUpdate).not.toHaveBeenCalled();
        expect(screen.render).not.toHaveBeenCalled();
        expect(manager.activeScreen).toBe(screen);
    });

    it("delegates fixed updates and keeps the active screen when no replacement is returned", () => {
        const screen = createScreen();
        const input = createInput();
        const manager = new ScreenManager(screen);

        manager.fixedUpdate(1 / 60, input);

        expect(screen.fixedUpdate).toHaveBeenCalledExactlyOnceWith(1 / 60, input);
        expect(screen.frameUpdate).not.toHaveBeenCalled();
        expect(manager.activeScreen).toBe(screen);
    });

    it("replaces a screen without updating the replacement again in the same tick", () => {
        const nextScreen = createScreen();
        const initialScreen = createScreen(nextScreen);
        const manager = new ScreenManager(initialScreen);
        const input = createInput();

        manager.fixedUpdate(1 / 60, input);

        expect(manager.activeScreen).toBe(nextScreen);
        expect(initialScreen.fixedUpdate).toHaveBeenCalledExactlyOnceWith(1 / 60, input);
        expect(nextScreen.fixedUpdate).not.toHaveBeenCalled();

        manager.fixedUpdate(1 / 60, input);

        expect(nextScreen.fixedUpdate).toHaveBeenCalledExactlyOnceWith(1 / 60, input);
        expect(initialScreen.fixedUpdate).toHaveBeenCalledOnce();
    });

    it("renders the replacement with the renderer and interpolation fraction", () => {
        const renderer = createScreenRenderer({} as CanvasRenderingContext2D);
        const initialScreen = createScreen();
        const nextScreen = createScreen();
        const manager = new ScreenManager(initialScreen);

        manager.replace(nextScreen);
        manager.render(renderer, 0.375);

        expect(manager.activeScreen).toBe(nextScreen);
        expect(initialScreen.render).not.toHaveBeenCalled();
        expect(nextScreen.render).toHaveBeenCalledExactlyOnceWith(renderer, 0.375);
        expect(nextScreen.fixedUpdate).not.toHaveBeenCalled();
    });
});
