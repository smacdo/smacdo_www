// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";

import { GameLoop } from "./game_loop.ts";
import { Input } from "./input.ts";
import type { FrameRenderer, ScreenRenderer } from "./renderer.ts";
import type { Screen } from "./screen_manager.ts";
import { createScreenRenderer } from "./screen_renderer.fixture.ts";
import { sokobanAtlasFixture } from "./sokoban_atlas.fixture.ts";
import { SokobanTitleScreen } from "./sokoban_title_screen.ts";
import { SokobanGameScreen } from "./sokoban_game_screen.ts";
import { SokobanGame } from "./sokoban_game.ts";
import { LevelPack } from "./level_pack.ts";
import { Grid } from "./grid.ts";

// Binary-exact durations keep boundary tests independent of decimal rounding.
const FIXED_DT = 1 / 64;
const STEP_MS = FIXED_DT * 1000;

function createScreen(nextScreen: Screen | null = null) {
    return {
        frameUpdate: vi.fn<Screen["frameUpdate"]>(),
        fixedUpdate: vi.fn<Screen["fixedUpdate"]>().mockReturnValue(nextScreen),
        render: vi.fn<Screen["render"]>(),
    } satisfies Screen;
}

function createCanvasContext(): CanvasRenderingContext2D {
    return {
        drawImage: vi.fn(),
        fillRect: vi.fn(),
        strokeRect: vi.fn(),
        fillText: vi.fn(),
    } as unknown as CanvasRenderingContext2D;
}

function tap(...keys: string[]) {
    for (const key of keys) {
        window.dispatchEvent(new KeyboardEvent("keydown", { key }));
        window.dispatchEvent(new KeyboardEvent("keyup", { key }));
    }
}

describe("GameLoop", () => {
    let input: Input;
    let context: CanvasRenderingContext2D;
    let screenRenderer: ScreenRenderer;
    let beginFrame: Mock<FrameRenderer["beginFrame"]>;
    let screen: ReturnType<typeof createScreen>;
    let loop: GameLoop;
    let requestFrame: ReturnType<typeof vi.fn>;
    let removeListeners: () => void;

    beforeEach(() => {
        const addListener = vi.spyOn(window, "addEventListener");
        input = new Input();
        const registrations = [...addListener.mock.calls];
        addListener.mockRestore();
        removeListeners = () => {
            for (const [type, listener, options] of registrations) {
                window.removeEventListener(type, listener, options);
            }
        };

        context = createCanvasContext();
        screenRenderer = createScreenRenderer(context);
        beginFrame = vi.fn<FrameRenderer["beginFrame"]>().mockReturnValue(screenRenderer);
        screen = createScreen();
        loop = new GameLoop({ beginFrame }, input, screen);
        loop.fixedTimestepSec = FIXED_DT;
        requestFrame = vi.fn().mockReturnValue(1);
        vi.stubGlobal("requestAnimationFrame", requestFrame);
    });

    afterEach(() => {
        removeListeners();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it("starts by scheduling a callback without updating or rendering immediately", () => {
        vi.spyOn(console, "log").mockImplementation(() => {});

        loop.start();

        expect(requestFrame).toHaveBeenCalledExactlyOnceWith(expect.any(Function));
        expect(screen.frameUpdate).not.toHaveBeenCalled();
        expect(screen.fixedUpdate).not.toHaveBeenCalled();
        expect(screen.render).not.toHaveBeenCalled();

        requestFrame.mock.calls[0][0](1_000);

        expect(screen.render).toHaveBeenCalledOnce();
        expect(requestFrame).toHaveBeenCalledTimes(2);
    });

    it("establishes the clock on the first frame without publishing or advancing input", () => {
        const publish = vi.spyOn(input, "beginFixedUpdate");

        loop.frame(1_000);

        expect(screen.frameUpdate).toHaveBeenCalledExactlyOnceWith(0, input);
        expect(publish).not.toHaveBeenCalled();
        expect(screen.fixedUpdate).not.toHaveBeenCalled();
        expect(screen.render).toHaveBeenCalledExactlyOnceWith(screenRenderer, 0);
        expect(loop.debugMetrics.frameTimeMetric.sampleCount).toBe(0);
        expect(loop.debugMetrics.fixedUpdateStepCountMetric.averageValue).toBe(0);
    });

    it("defaults to 60 Hz simulation with a five-step catch-up budget", () => {
        loop = new GameLoop({ beginFrame }, input, screen);
        loop.frame(0);

        loop.frame(1_000);

        expect(screen.fixedUpdate).toHaveBeenCalledTimes(5);
        for (const args of screen.fixedUpdate.mock.calls) {
            expect(args).toEqual([1 / 60, input]);
        }
        expect(loop.debugMetrics.droppedTimeMetric.maxValue).toBeCloseTo(1 - 5 / 60);
        const alpha = screen.render.mock.lastCall?.[1];
        expect(alpha).toBeGreaterThanOrEqual(0);
        expect(alpha).toBeLessThan(1);
    });

    it("carries sub-step time across frames and renders even when no tick is due", () => {
        loop.frame(0);
        loop.frame(STEP_MS / 4);
        loop.frame((STEP_MS * 3) / 4);

        expect(screen.fixedUpdate).not.toHaveBeenCalled();
        expect(screen.render).toHaveBeenLastCalledWith(screenRenderer, 0.75);

        loop.frame(STEP_MS * 1.25);

        expect(screen.frameUpdate).toHaveBeenCalledTimes(4);
        expect(screen.fixedUpdate).toHaveBeenCalledExactlyOnceWith(FIXED_DT, input);
        expect(screen.render).toHaveBeenCalledTimes(4);
        expect(screen.render).toHaveBeenLastCalledWith(screenRenderer, 0.25);
        expect(requestFrame).toHaveBeenCalledTimes(4);
    });

    it("runs constant-sized catch-up ticks but updates and renders the frame only once", () => {
        loop.frame(0);
        screen.frameUpdate.mockClear();
        screen.render.mockClear();

        loop.frame(STEP_MS * 3.5);

        expect(screen.frameUpdate).toHaveBeenCalledExactlyOnceWith(FIXED_DT * 3.5, input);
        expect(screen.fixedUpdate).toHaveBeenCalledTimes(3);
        for (const args of screen.fixedUpdate.mock.calls) {
            expect(args).toEqual([FIXED_DT, input]);
        }
        expect(screen.render).toHaveBeenCalledExactlyOnceWith(screenRenderer, 0.5);
        expect(loop.debugMetrics.fixedUpdateStepTimeMetric.sampleCount).toBe(3);
        expect(loop.debugMetrics.fixedUpdateStepCountMetric.maxValue).toBe(3);
    });

    it("publishes input before both consumers and draws the overlay after timing the game render", () => {
        const calls: string[] = [];
        loop.frame(0);
        const nextScreenRenderer = createScreenRenderer(context);
        beginFrame.mockImplementation(() => {
            calls.push("begin-frame");
            return nextScreenRenderer;
        });
        const publish = input.beginFixedUpdate.bind(input);
        vi.spyOn(input, "beginFixedUpdate").mockImplementation(() => {
            calls.push("input");
            publish();
        });
        vi.spyOn(loop.debugOverlay, "inputUpdate").mockImplementation(() => {
            calls.push("overlay-input");
        });
        screen.frameUpdate.mockImplementation(() => {
            calls.push("frame");
        });
        screen.fixedUpdate.mockImplementation(() => {
            calls.push("fixed");
            return null;
        });
        screen.render.mockImplementation(() => {
            calls.push("render");
        });
        const finishRender = vi.spyOn(loop.debugMetrics, "onGameRenderComplete");
        const renderOverlay = vi.spyOn(loop.debugOverlay, "render").mockImplementation(() => {
            calls.push("overlay-render");
        });

        loop.frame(STEP_MS * 2.5);

        expect(calls).toEqual([
            "frame",
            "input",
            "overlay-input",
            "fixed",
            "input",
            "overlay-input",
            "fixed",
            "begin-frame",
            "render",
            "overlay-render",
        ]);
        expect(screen.render.mock.lastCall?.[0]).toBe(nextScreenRenderer);
        expect(renderOverlay.mock.lastCall?.[0]).toBe(nextScreenRenderer);
        expect(renderOverlay.mock.lastCall?.[1]).toBe(loop.debugMetrics);
        expect(screen.render).toHaveBeenCalledBefore(finishRender);
        expect(finishRender).toHaveBeenCalledBefore(renderOverlay);
    });

    it("continues updating while drawing is unavailable and resumes when a renderer returns", () => {
        beginFrame.mockReturnValueOnce(null).mockReturnValueOnce(null);
        const renderOverlay = vi.spyOn(loop.debugOverlay, "render");

        loop.frame(0);
        loop.frame(STEP_MS * 1.5);

        expect(screen.frameUpdate).toHaveBeenCalledTimes(2);
        expect(screen.fixedUpdate).toHaveBeenCalledExactlyOnceWith(FIXED_DT, input);
        expect(screen.render).not.toHaveBeenCalled();
        expect(renderOverlay).not.toHaveBeenCalled();
        expect(requestFrame).toHaveBeenCalledTimes(2);

        loop.frame(STEP_MS * 2);

        expect(screen.fixedUpdate).toHaveBeenCalledTimes(2);
        expect(screen.render).toHaveBeenCalledExactlyOnceWith(screenRenderer, 0);
        expect(renderOverlay).toHaveBeenCalledExactlyOnceWith(screenRenderer, loop.debugMetrics);
    });

    it("clamps variable updates and accumulation while retaining the raw frame interval", () => {
        loop.maxStepsPerFrame = 20;
        const record = vi.spyOn(loop.debugMetrics, "recordFixedUpdateBatch");
        loop.frame(0);

        loop.frame(1_000);

        expect(screen.frameUpdate).toHaveBeenLastCalledWith(0.1, input);
        expect(screen.fixedUpdate).toHaveBeenCalledTimes(6);
        expect(record).toHaveBeenLastCalledWith(6, 0.9);
        expect(screen.render.mock.lastCall?.[1]).toBeCloseTo(0.4);
        expect(loop.debugMetrics.frameTimeMetric.averageValue).toBe(1_000);
    });

    it("bounds catch-up work, reports all dropped time, and retains the fractional remainder", () => {
        loop.maxStepsPerFrame = 3;
        const record = vi.spyOn(loop.debugMetrics, "recordFixedUpdateBatch");
        loop.frame(0);

        loop.frame(1_000);

        expect(screen.fixedUpdate).toHaveBeenCalledTimes(3);
        expect(record).toHaveBeenLastCalledWith(3, expect.closeTo(0.9 + 3 * FIXED_DT));
        expect(screen.render.mock.lastCall?.[1]).toBeCloseTo(0.4);

        // Dropped whole ticks must not reappear on a later frame.
        loop.frame(1_000 + 2 * STEP_MS);

        expect(screen.fixedUpdate).toHaveBeenCalledTimes(5);
        expect(record).toHaveBeenLastCalledWith(2, 0);
        expect(screen.render.mock.lastCall?.[1]).toBeCloseTo(0.4);
    });

    it("preserves a short tap across zero-tick frames and exposes it only to the first catch-up tick", () => {
        const observations: boolean[][] = [];
        screen.fixedUpdate.mockImplementation((_dt, snapshot) => {
            observations.push([
                snapshot.isKeyDown("w"),
                snapshot.wasKeyPressed("w"),
                snapshot.wasKeyReleased("w"),
            ]);
            return null;
        });
        loop.frame(0);
        tap("w");

        loop.frame(STEP_MS / 4);
        loop.frame(STEP_MS / 2);
        expect(observations).toEqual([]);

        loop.frame(STEP_MS * 3.5);

        expect(observations).toEqual([
            [false, true, true],
            [false, false, false],
            [false, false, false],
        ]);
    });

    it("transitions from title during catch-up without forwarding Enter to the new screen", () => {
        const receivedEnter: boolean[] = [];
        screen.fixedUpdate.mockImplementation((_dt, snapshot) => {
            receivedEnter.push(snapshot.wasKeyPressed("Enter"));
            return null;
        });
        loop.screenManager.replace(new SokobanTitleScreen(screen, sokobanAtlasFixture));
        loop.frame(0);
        tap("Enter");

        loop.frame(STEP_MS * 3.5);

        expect(loop.screenManager.activeScreen).toBe(screen);
        expect(screen.fixedUpdate).toHaveBeenCalledTimes(2);
        expect(receivedEnter).toEqual([false, false]);
        expect(screen.frameUpdate).not.toHaveBeenCalled();
        expect(screen.render).toHaveBeenCalledExactlyOnceWith(screenRenderer, 0.5);
        expect(input.wasKeyPressed("Enter")).toBe(false);
    });

    it("applies one gameplay move for a tap even when several simulation ticks run", () => {
        const move = vi.spyOn(SokobanGame.prototype, "move");
        const game = new SokobanGameScreen(
            new LevelPack([
                {
                    tiles: new Grid(Array<number>(20).fill(0), 5),
                    player: { kind: "player", x: 1, y: 1 },
                    boxes: [{ kind: "box", x: 2, y: 1 }],
                    goals: [{ kind: "goal", x: 3, y: 1 }],
                },
            ]),
            sokobanAtlasFixture,
        );
        loop.screenManager.replace(game);
        loop.frame(0);
        tap("d");

        loop.frame(STEP_MS / 2);
        expect(move).not.toHaveBeenCalled();
        loop.frame(STEP_MS * 3.5);

        expect(move).toHaveBeenCalledExactlyOnceWith(1, 0);
        expect(screenRenderer.drawText).toHaveBeenCalledWith(
            "All puzzles solved!",
            expect.any(Number),
            expect.any(Number),
            expect.objectContaining({ anchor: "center" }),
        );
    });

    it("toggles the overlay once per press and keeps rendering it on zero-tick frames", () => {
        loop.frame(0);
        expect(context.fillText).not.toHaveBeenCalled();
        tap("`");
        loop.frame(STEP_MS / 2);
        expect(context.fillText).not.toHaveBeenCalled();

        loop.frame(STEP_MS * 3.5);
        expect(context.fillText).toHaveBeenCalledWith(
            "Debug Stats",
            expect.any(Number),
            expect.any(Number),
        );

        vi.mocked(context.fillText).mockClear();
        loop.frame(STEP_MS * 3.75);
        expect(context.fillText).toHaveBeenCalledWith(
            "Debug Stats",
            expect.any(Number),
            expect.any(Number),
        );

        vi.mocked(context.fillText).mockClear();
        tap("`");
        loop.frame(STEP_MS * 5.5);
        expect(context.fillText).not.toHaveBeenCalled();
    });
});
