// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";

function createMediaQueryList(media: string) {
    return {
        matches: true,
        media,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn().mockReturnValue(true),
    } satisfies MediaQueryList;
}

function getChangeListener(mediaQueryList: ReturnType<typeof createMediaQueryList>) {
    const listener = mediaQueryList.addEventListener.mock.calls.find(
        ([eventType]) => eventType === "change",
    )?.[1];

    if (typeof listener !== "function") {
        throw new Error("media query change listener was not registered");
    }

    return listener;
}

afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.resetModules();
});

describe("Brainfreeze demo bootstrap", () => {
    it("tracks initial, CSS-size, and device-pixel-ratio changes", async () => {
        document.body.innerHTML = '<canvas id="game-canvas"></canvas>';
        const canvas = document.querySelector<HTMLCanvasElement>("#game-canvas");
        if (canvas == null) {
            throw new Error("test canvas was not created");
        }

        let cssWidth = 444;
        let cssHeight = 654;
        let devicePixelRatio = 2;
        const getBoundingClientRect = vi.spyOn(canvas, "getBoundingClientRect").mockImplementation(
            () =>
                ({
                    width: cssWidth,
                    height: cssHeight,
                }) as DOMRect,
        );
        vi.spyOn(window, "devicePixelRatio", "get").mockImplementation(() => devicePixelRatio);

        const observe = vi.fn();
        const resizeCallbacks: ResizeObserverCallback[] = [];
        class ResizeObserverStub {
            constructor(callback: ResizeObserverCallback) {
                resizeCallbacks.push(callback);
            }

            observe = observe;
            unobserve = vi.fn();
            disconnect = vi.fn();
        }
        vi.stubGlobal("ResizeObserver", ResizeObserverStub);

        const mediaQueryLists: ReturnType<typeof createMediaQueryList>[] = [];
        const matchMedia = vi.fn((query: string) => {
            const mediaQueryList = createMediaQueryList(query);
            mediaQueryLists.push(mediaQueryList);
            return mediaQueryList;
        });
        vi.stubGlobal("matchMedia", matchMedia);

        const context = {} as CanvasRenderingContext2D;
        vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context);
        const requestFrame = vi.fn().mockReturnValue(1);
        vi.stubGlobal("requestAnimationFrame", requestFrame);
        vi.spyOn(console, "log").mockImplementation(() => {});

        await import("./demo.js");

        expect(canvas.width).toBe(888);
        expect(canvas.height).toBe(1308);
        expect(getBoundingClientRect).toHaveBeenCalledOnce();
        expect(observe).toHaveBeenCalledExactlyOnceWith(canvas);
        expect(matchMedia).toHaveBeenCalledExactlyOnceWith("(resolution: 2dppx)");
        expect(requestFrame).toHaveBeenCalledOnce();

        // A CSS-box resize updates the bitmap but does not replace the DPR watcher.
        cssWidth = 640;
        cssHeight = 360;
        const resizeCallback = resizeCallbacks[0];
        if (resizeCallback == null) {
            throw new Error("resize observer callback was not registered");
        }

        resizeCallback([], {} as ResizeObserver);

        expect(canvas.width).toBe(1280);
        expect(canvas.height).toBe(720);
        expect(getBoundingClientRect).toHaveBeenCalledTimes(2);
        expect(matchMedia).toHaveBeenCalledOnce();

        // A DPR-only change updates the bitmap and replaces the media query for the new DPR.
        const initialDprQuery = mediaQueryLists[0];
        if (initialDprQuery == null) {
            throw new Error("initial DPR media query was not created");
        }
        const initialDprListener = getChangeListener(initialDprQuery);
        devicePixelRatio = 1;

        initialDprListener(new Event("change"));

        expect(canvas.width).toBe(640);
        expect(canvas.height).toBe(360);
        expect(initialDprQuery.removeEventListener).toHaveBeenCalledExactlyOnceWith(
            "change",
            initialDprListener,
        );
        expect(matchMedia).toHaveBeenNthCalledWith(2, "(resolution: 1dppx)");

        // The replacement watcher handles a later change back to the original DPR.
        const replacementDprQuery = mediaQueryLists[1];
        if (replacementDprQuery == null) {
            throw new Error("replacement DPR media query was not created");
        }
        const replacementDprListener = getChangeListener(replacementDprQuery);
        devicePixelRatio = 2;

        replacementDprListener(new Event("change"));

        expect(canvas.width).toBe(1280);
        expect(canvas.height).toBe(720);
        expect(replacementDprQuery.removeEventListener).toHaveBeenCalledExactlyOnceWith(
            "change",
            replacementDprListener,
        );
        expect(matchMedia).toHaveBeenNthCalledWith(3, "(resolution: 2dppx)");
        expect(getBoundingClientRect).toHaveBeenCalledTimes(4);
    });
});
