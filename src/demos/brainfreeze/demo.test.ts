// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sokobanAtlasFixture } from "./sokoban_atlas.fixture.ts";
import type { loadTextureAtlas, TextureAtlas } from "./texture_atlas.ts";

const { loadAtlas } = vi.hoisted(() => ({ loadAtlas: vi.fn<typeof loadTextureAtlas>() }));
vi.mock(import("./texture_atlas.ts"), async (importOriginal) => ({
    ...(await importOriginal()),
    loadTextureAtlas: loadAtlas,
}));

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

function stubBrowser() {
    const canvas = document.createElement("canvas");
    canvas.id = "game-canvas";
    document.body.append(canvas);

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

    const context = {
        resetTransform: vi.fn(),
        clearRect: vi.fn(),
        setTransform: vi.fn(),
        save: vi.fn(),
        restore: vi.fn(),
        fillText: vi.fn(),
    };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
        context as unknown as CanvasRenderingContext2D,
    );
    const requestFrame = vi.fn<typeof requestAnimationFrame>().mockReturnValue(1);
    vi.stubGlobal("requestAnimationFrame", requestFrame);
    vi.spyOn(console, "log").mockImplementation(() => {});

    return { canvas, context, observe, resizeCallbacks, matchMedia, mediaQueryLists, requestFrame };
}

beforeEach(() => {
    vi.spyOn(window, "addEventListener");
});

afterEach(() => {
    for (const [type, listener, options] of vi.mocked(window.addEventListener).mock.calls) {
        if (type === "keydown" || type === "keyup" || type === "blur") {
            window.removeEventListener(type, listener, options);
        }
    }
    document.body.replaceChildren();
    loadAtlas.mockReset();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.resetModules();
});

describe("Brainfreeze demo bootstrap", () => {
    it("draws the title on the first frame after the atlas is ready", async () => {
        const { canvas, context, requestFrame } = stubBrowser();
        vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({
            width: 512,
            height: 512,
        } as DOMRect);
        let finishLoading!: (atlas: TextureAtlas) => void;
        const pendingAtlas = new Promise<TextureAtlas>((resolve) => {
            finishLoading = resolve;
        });
        loadAtlas.mockReturnValueOnce(pendingAtlas);

        await import("./demo.js");

        expect(loadAtlas).toHaveBeenCalledExactlyOnceWith("/img/sokoban_atlas.json");
        expect(requestFrame).not.toHaveBeenCalled();

        finishLoading(sokobanAtlasFixture);

        await vi.waitFor(() => {
            expect(requestFrame).toHaveBeenCalledExactlyOnceWith(expect.any(Function));
        });

        requestFrame.mock.calls[0][0](0);

        expect(context.fillText.mock.calls.map(([text]) => text)).toEqual([
            "Brainfreeze",
            "Press enter to start",
        ]);
    });

    it("reports atlas load failure without starting the game loop", async () => {
        const { requestFrame } = stubBrowser();
        const failure = new Error("atlas unavailable");
        loadAtlas.mockRejectedValueOnce(failure);
        const reportError = vi.spyOn(console, "error").mockImplementation(() => {});

        await import("./demo.js");

        await vi.waitFor(() => {
            expect(reportError).toHaveBeenCalledExactlyOnceWith(expect.any(String), failure);
        });
        expect(requestFrame).not.toHaveBeenCalled();
    });

    it("tracks initial, CSS-size, and device-pixel-ratio changes", async () => {
        const { canvas, observe, resizeCallbacks, matchMedia, mediaQueryLists, requestFrame } =
            stubBrowser();
        loadAtlas.mockResolvedValueOnce(sokobanAtlasFixture);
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

        await import("./demo.js");
        await vi.waitFor(() => expect(requestFrame).toHaveBeenCalledOnce());

        expect(canvas.width).toBe(888);
        expect(canvas.height).toBe(1308);
        expect(getBoundingClientRect).toHaveBeenCalledOnce();
        expect(observe).toHaveBeenCalledExactlyOnceWith(canvas);
        expect(matchMedia).toHaveBeenCalledExactlyOnceWith("(resolution: 2dppx)");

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
