import { afterEach, describe, expect, it, vi } from "vitest";

import type { FixedInput } from "./input.ts";
import type { Level } from "./level.ts";
import { LevelPack } from "./level_pack.ts";
import { SokobanGame } from "./sokoban_game.ts";
import { SokobanGameScreen } from "./sokoban_game_screen.ts";
import { Grid } from "./grid.ts";

function createLevel(row = 1): Level {
    return {
        tiles: new Grid(Array<number>(20).fill(0), 5),
        player: { kind: "player", x: 1, y: row },
        boxes: [{ kind: "box", x: 2, y: row }],
        goals: [{ kind: "goal", x: 3, y: row }],
    };
}

function createInput(...pressedKeys: string[]): FixedInput {
    const pressed = new Set(pressedKeys);

    return {
        wasKeyPressed: vi.fn((key: string) => pressed.has(key)),
        wasKeyReleased: () => false,
        isKeyDown: (key: string) => pressed.has(key),
    };
}

function createCanvasContext(): CanvasRenderingContext2D {
    return {
        fillStyle: "",
        strokeStyle: "",
        lineWidth: 0,
        font: "",
        fillRect: vi.fn(),
        strokeRect: vi.fn(),
        fillText: vi.fn(),
    } as unknown as CanvasRenderingContext2D;
}

function completeLevel(screen: SokobanGameScreen) {
    screen.fixedUpdate(0, createInput("d"));
}

afterEach(() => {
    vi.restoreAllMocks();
});

describe("SokobanGameScreen.fixedUpdate", () => {
    it.each([
        { key: "w", expectedDx: 0, expectedDy: -1 },
        { key: "s", expectedDx: 0, expectedDy: 1 },
        { key: "a", expectedDx: -1, expectedDy: 0 },
        { key: "d", expectedDx: 1, expectedDy: 0 },
    ])("maps $key to its movement direction", ({ key, expectedDx, expectedDy }) => {
        const move = vi.spyOn(SokobanGame.prototype, "move").mockReturnValue(true);
        const screen = new SokobanGameScreen(new LevelPack([createLevel()]));

        screen.fixedUpdate(0, createInput(key));

        expect(move).toHaveBeenCalledOnce();
        expect(move).toHaveBeenCalledWith(expectedDx, expectedDy);
    });

    it("maps r to restart", () => {
        const restart = vi.spyOn(SokobanGame.prototype, "restart");
        const move = vi.spyOn(SokobanGame.prototype, "move");
        const screen = new SokobanGameScreen(new LevelPack([createLevel()]));

        screen.fixedUpdate(0, createInput("r"));

        expect(restart).toHaveBeenCalledOnce();
        expect(move).not.toHaveBeenCalled();
    });

    it("maps z to undo", () => {
        const undo = vi.spyOn(SokobanGame.prototype, "undo");
        const move = vi.spyOn(SokobanGame.prototype, "move");
        const screen = new SokobanGameScreen(new LevelPack([createLevel()]));

        screen.fixedUpdate(0, createInput("z"));

        expect(undo).toHaveBeenCalledOnce();
        expect(move).not.toHaveBeenCalled();
    });

    it("prioritizes restart and performs at most one action per update", () => {
        const restart = vi.spyOn(SokobanGame.prototype, "restart");
        const undo = vi.spyOn(SokobanGame.prototype, "undo");
        const move = vi.spyOn(SokobanGame.prototype, "move");
        const screen = new SokobanGameScreen(new LevelPack([createLevel()]));

        screen.fixedUpdate(0, createInput("r", "z", "w"));

        expect(restart).toHaveBeenCalledOnce();
        expect(undo).not.toHaveBeenCalled();
        expect(move).not.toHaveBeenCalled();
    });

    it("does not advance before the current level is complete", () => {
        const firstLevel = createLevel();
        const levelPack = new LevelPack([firstLevel, createLevel(2)]);
        const screen = new SokobanGameScreen(levelPack);

        screen.fixedUpdate(0, createInput("Enter"));

        expect(levelPack.currentLevel).toBe(firstLevel);
    });

    it("advances from a completed level and starts the next level", () => {
        const secondLevel = createLevel(2);
        const levelPack = new LevelPack([createLevel(), secondLevel]);
        const screen = new SokobanGameScreen(levelPack);

        completeLevel(screen);
        screen.fixedUpdate(0, createInput("Enter"));

        const context = createCanvasContext();
        screen.render(context, 0.5);

        expect(levelPack.currentLevel).toBe(secondLevel);
        expect(context.fillRect).toHaveBeenCalledWith(68, 132, 56, 56);
        expect(context.fillText).not.toHaveBeenCalled();
    });

    it("does not advance past the final completed level", () => {
        const onlyLevel = createLevel();
        const levelPack = new LevelPack([onlyLevel]);
        const screen = new SokobanGameScreen(levelPack);

        completeLevel(screen);
        screen.fixedUpdate(0, createInput("Enter"));

        expect(levelPack.currentLevel).toBe(onlyLevel);
    });

    it.each(["w", "s", "a", "d"])("blocks %s movement while a modal is active", (key) => {
        const move = vi.spyOn(SokobanGame.prototype, "move");
        const screen = new SokobanGameScreen(new LevelPack([createLevel(), createLevel(2)]));
        completeLevel(screen);
        move.mockClear();

        screen.fixedUpdate(0, createInput(key));

        expect(move).not.toHaveBeenCalled();
    });

    it("allows restart from a completion modal and dismisses it", () => {
        const restart = vi.spyOn(SokobanGame.prototype, "restart");
        const screen = new SokobanGameScreen(new LevelPack([createLevel(), createLevel(2)]));
        completeLevel(screen);

        screen.fixedUpdate(0, createInput("r"));
        const context = createCanvasContext();
        screen.render(context, 0.5);

        expect(restart).toHaveBeenCalledOnce();
        expect(context.fillText).not.toHaveBeenCalled();
    });

    it("allows undo from the final completion modal and dismisses it", () => {
        const undo = vi.spyOn(SokobanGame.prototype, "undo");
        const screen = new SokobanGameScreen(new LevelPack([createLevel()]));
        completeLevel(screen);

        screen.fixedUpdate(0, createInput("z"));
        const context = createCanvasContext();
        screen.render(context, 0.5);

        expect(undo).toHaveBeenCalledOnce();
        expect(context.fillText).not.toHaveBeenCalled();
    });

    it("does not advance when restart and Enter are pressed together on a completion modal", () => {
        const firstLevel = createLevel();
        const levelPack = new LevelPack([firstLevel, createLevel(2)]);
        const screen = new SokobanGameScreen(levelPack);
        completeLevel(screen);

        screen.fixedUpdate(0, createInput("r", "Enter"));

        expect(levelPack.currentLevel).toBe(firstLevel);
    });

    it("returns no screen transition while gameplay remains active", () => {
        const screen = new SokobanGameScreen(new LevelPack([createLevel()]));

        expect(screen.fixedUpdate(0, createInput())).toBeNull();
    });

    it("does not move from held input without a press edge", () => {
        const move = vi.spyOn(SokobanGame.prototype, "move");
        const screen = new SokobanGameScreen(new LevelPack([createLevel()]));
        const input = createInput();
        input.isKeyDown = (key) => key === "d";

        screen.frameUpdate(0.008, input);
        screen.fixedUpdate(1 / 60, input);

        expect(move).not.toHaveBeenCalled();
    });

    it("chooses one movement when several direction presses arrive in a tick", () => {
        const move = vi.spyOn(SokobanGame.prototype, "move").mockReturnValue(true);
        const screen = new SokobanGameScreen(new LevelPack([createLevel()]));

        screen.fixedUpdate(1 / 60, createInput("w", "d"));

        expect(move).toHaveBeenCalledExactlyOnceWith(0, -1);
    });

    it("does not accept the completion modal in the same tick as the winning move", () => {
        const firstLevel = createLevel();
        const pack = new LevelPack([firstLevel, createLevel(2)]);
        const screen = new SokobanGameScreen(pack);
        const context = createCanvasContext();

        screen.fixedUpdate(1 / 60, createInput("d", "Enter"));
        screen.render(context, 0.5);

        expect(pack.currentLevel).toBe(firstLevel);
        expect(context.fillText).toHaveBeenCalledWith("Level complete!", 80, 80);
    });

    it("accepts the completion modal even when a direction is pressed too", () => {
        const secondLevel = createLevel(2);
        const pack = new LevelPack([createLevel(), secondLevel]);
        const screen = new SokobanGameScreen(pack);
        completeLevel(screen);
        const move = vi.spyOn(SokobanGame.prototype, "move");

        screen.fixedUpdate(1 / 60, createInput("w", "Enter"));

        expect(pack.currentLevel).toBe(secondLevel);
        expect(move).not.toHaveBeenCalled();
    });
});

describe("SokobanGameScreen.render", () => {
    it("draws the final completion message when the last level is solved", () => {
        const context = createCanvasContext();
        const screen = new SokobanGameScreen(new LevelPack([createLevel()]));
        completeLevel(screen);

        screen.render(context, 0.5);

        expect(context.fillText).toHaveBeenCalledOnce();
        expect(context.fillText).toHaveBeenCalledWith("YOU ARE WINNER", 50, 100);
    });

    it("draws the next-level prompt when a non-final level is solved", () => {
        const context = createCanvasContext();
        const screen = new SokobanGameScreen(new LevelPack([createLevel(), createLevel(2)]));
        completeLevel(screen);

        screen.render(context, 0.5);

        expect(context.fillText).toHaveBeenCalledTimes(2);
        expect(context.fillText).toHaveBeenNthCalledWith(1, "Level complete!", 80, 80);
        expect(context.fillText).toHaveBeenNthCalledWith(
            2,
            "Press enter to go to the next level",
            100,
            110,
        );
    });

    it("does not draw a completion message before the level is solved", () => {
        const context = createCanvasContext();
        const screen = new SokobanGameScreen(new LevelPack([createLevel()]));

        screen.render(context, 0.5);

        expect(context.fillText).not.toHaveBeenCalled();
    });
});
