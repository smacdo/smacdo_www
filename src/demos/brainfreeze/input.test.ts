// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Input } from "./input.ts";

function dispatchKey(type: "keydown" | "keyup", key: string, repeat = false) {
    window.dispatchEvent(new KeyboardEvent(type, { key, repeat }));
}

describe("Input", () => {
    let input: Input;
    let removeListeners: () => void;

    beforeEach(() => {
        // Input has no disposal API yet. Track its real listeners so each test gets
        // independent state without leaving handlers attached to window.
        const addListener = vi.spyOn(window, "addEventListener");
        input = new Input();
        const registrations = [...addListener.mock.calls];
        addListener.mockRestore();

        removeListeners = () => {
            for (const [type, listener, options] of registrations) {
                window.removeEventListener(type, listener, options);
            }
        };
    });

    afterEach(() => {
        removeListeners();
    });

    it("starts with no held keys or edges, including on an empty first tick", () => {
        expect(input.isKeyDown("w")).toBe(false);
        expect(input.wasKeyPressed("w")).toBe(false);
        expect(input.wasKeyReleased("w")).toBe(false);

        input.beginFixedUpdate();

        expect(input.isKeyDown("w")).toBe(false);
        expect(input.wasKeyPressed("w")).toBe(false);
        expect(input.wasKeyReleased("w")).toBe(false);
    });

    it("holds a press pending until the next fixed update publishes it", () => {
        dispatchKey("keydown", "w");

        expect(input.wasKeyPressed("w")).toBe(false);
        expect(input.wasKeyReleased("w")).toBe(false);

        input.beginFixedUpdate();

        expect(input.isKeyDown("w")).toBe(true);
        expect(input.wasKeyPressed("w")).toBe(true);
        expect(input.wasKeyReleased("w")).toBe(false);
    });

    it("lets multiple consumers observe the same press without consuming it", () => {
        dispatchKey("keydown", "w");
        input.beginFixedUpdate();

        expect(input.wasKeyPressed("w")).toBe(true);
        expect(input.wasKeyPressed("w")).toBe(true);
    });

    it("keeps a held key down without replaying its press on catch-up ticks", () => {
        dispatchKey("keydown", "w");
        input.beginFixedUpdate();
        expect(input.wasKeyPressed("w")).toBe(true);

        for (let tick = 0; tick < 3; tick++) {
            input.beginFixedUpdate();

            expect(input.isKeyDown("w")).toBe(true);
            expect(input.wasKeyPressed("w")).toBe(false);
            expect(input.wasKeyReleased("w")).toBe(false);
        }
    });

    it.each([false, true])(
        "ignores repeated keydown events for a held key (event.repeat=%s)",
        (repeat) => {
            dispatchKey("keydown", "w");
            input.beginFixedUpdate();
            expect(input.wasKeyPressed("w")).toBe(true);

            dispatchKey("keydown", "w", repeat);
            dispatchKey("keydown", "w", repeat);
            input.beginFixedUpdate();

            expect(input.isKeyDown("w")).toBe(true);
            expect(input.wasKeyPressed("w")).toBe(false);
            expect(input.wasKeyReleased("w")).toBe(false);
        },
    );

    it("preserves the initial press when auto-repeat arrives before the first tick", () => {
        dispatchKey("keydown", "w");
        dispatchKey("keydown", "w", true);
        input.beginFixedUpdate();

        expect(input.isKeyDown("w")).toBe(true);
        expect(input.wasKeyPressed("w")).toBe(true);
    });

    it("publishes a release for one tick and leaves the key up on later ticks", () => {
        dispatchKey("keydown", "w");
        input.beginFixedUpdate();
        dispatchKey("keyup", "w");
        input.beginFixedUpdate();

        expect(input.isKeyDown("w")).toBe(false);
        expect(input.wasKeyPressed("w")).toBe(false);
        expect(input.wasKeyReleased("w")).toBe(true);
        expect(input.wasKeyReleased("w")).toBe(true);

        input.beginFixedUpdate();

        expect(input.isKeyDown("w")).toBe(false);
        expect(input.wasKeyPressed("w")).toBe(false);
        expect(input.wasKeyReleased("w")).toBe(false);
    });

    it("preserves both edges of a tap completed between ticks", () => {
        dispatchKey("keydown", "w");
        dispatchKey("keyup", "w");

        expect(input.wasKeyPressed("w")).toBe(false);
        expect(input.wasKeyReleased("w")).toBe(false);

        input.beginFixedUpdate();

        expect(input.isKeyDown("w")).toBe(false);
        expect(input.wasKeyPressed("w")).toBe(true);
        expect(input.wasKeyReleased("w")).toBe(true);

        input.beginFixedUpdate();

        expect(input.isKeyDown("w")).toBe(false);
        expect(input.wasKeyPressed("w")).toBe(false);
        expect(input.wasKeyReleased("w")).toBe(false);
    });

    it("records a new press when a held key is released and pressed again between ticks", () => {
        dispatchKey("keydown", "w");
        input.beginFixedUpdate();
        dispatchKey("keyup", "w");
        dispatchKey("keydown", "w");
        input.beginFixedUpdate();

        expect(input.isKeyDown("w")).toBe(true);
        expect(input.wasKeyPressed("w")).toBe(true);
        expect(input.wasKeyReleased("w")).toBe(true);
    });

    it("coalesces multiple complete taps into one tick of press and release flags", () => {
        dispatchKey("keydown", "w");
        dispatchKey("keyup", "w");
        dispatchKey("keydown", "w");
        dispatchKey("keyup", "w");
        input.beginFixedUpdate();

        expect(input.isKeyDown("w")).toBe(false);
        expect(input.wasKeyPressed("w")).toBe(true);
        expect(input.wasKeyReleased("w")).toBe(true);

        input.beginFixedUpdate();

        expect(input.wasKeyPressed("w")).toBe(false);
        expect(input.wasKeyReleased("w")).toBe(false);
    });

    it("keeps published edges unchanged while new events wait for the following tick", () => {
        dispatchKey("keydown", "w");
        input.beginFixedUpdate();

        dispatchKey("keyup", "w");
        dispatchKey("keydown", "d");

        expect(input.wasKeyPressed("w")).toBe(true);
        expect(input.wasKeyReleased("w")).toBe(false);
        expect(input.wasKeyPressed("d")).toBe(false);

        input.beginFixedUpdate();

        expect(input.isKeyDown("w")).toBe(false);
        expect(input.wasKeyPressed("w")).toBe(false);
        expect(input.wasKeyReleased("w")).toBe(true);
        expect(input.isKeyDown("d")).toBe(true);
        expect(input.wasKeyPressed("d")).toBe(true);
        expect(input.wasKeyReleased("d")).toBe(false);
    });

    it("tracks simultaneous keys independently when one is released", () => {
        dispatchKey("keydown", "w");
        dispatchKey("keydown", "d");
        input.beginFixedUpdate();

        expect(input.isKeyDown("w")).toBe(true);
        expect(input.isKeyDown("d")).toBe(true);
        expect(input.wasKeyPressed("w")).toBe(true);
        expect(input.wasKeyPressed("d")).toBe(true);

        dispatchKey("keyup", "w");
        input.beginFixedUpdate();

        expect(input.isKeyDown("w")).toBe(false);
        expect(input.wasKeyReleased("w")).toBe(true);
        expect(input.isKeyDown("d")).toBe(true);
        expect(input.wasKeyPressed("d")).toBe(false);
        expect(input.wasKeyReleased("d")).toBe(false);
    });

    it("discards pending presses and releases on focus loss and clears held keys", () => {
        dispatchKey("keydown", "w");
        dispatchKey("keyup", "w");
        dispatchKey("keydown", "d");

        window.dispatchEvent(new Event("blur"));

        expect(input.isKeyDown("w")).toBe(false);
        expect(input.isKeyDown("d")).toBe(false);

        input.beginFixedUpdate();

        for (const key of ["w", "d"]) {
            expect(input.wasKeyPressed(key)).toBe(false);
            expect(input.wasKeyReleased(key)).toBe(false);
        }
    });

    it("does not replay published edges on the first tick after focus loss", () => {
        dispatchKey("keydown", "w");
        dispatchKey("keyup", "w");
        dispatchKey("keydown", "d");
        input.beginFixedUpdate();
        expect(input.wasKeyPressed("w")).toBe(true);
        expect(input.wasKeyReleased("w")).toBe(true);
        expect(input.isKeyDown("d")).toBe(true);

        window.dispatchEvent(new Event("blur"));
        input.beginFixedUpdate();

        for (const key of ["w", "d"]) {
            expect(input.isKeyDown(key)).toBe(false);
            expect(input.wasKeyPressed(key)).toBe(false);
            expect(input.wasKeyReleased(key)).toBe(false);
        }
    });

    it("accepts a fresh press after focus loss even if no keyup was received", () => {
        dispatchKey("keydown", "w");
        input.beginFixedUpdate();
        window.dispatchEvent(new Event("blur"));
        input.beginFixedUpdate();

        dispatchKey("keydown", "w");
        input.beginFixedUpdate();

        expect(input.isKeyDown("w")).toBe(true);
        expect(input.wasKeyPressed("w")).toBe(true);
        expect(input.wasKeyReleased("w")).toBe(false);
    });
});
