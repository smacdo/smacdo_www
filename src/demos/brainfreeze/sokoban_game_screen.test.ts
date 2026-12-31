import { afterEach, describe, expect, it, vi } from "vitest";

import type { FixedInput } from "./input.ts";
import type { Level } from "./level.ts";
import { LevelPack } from "./level_pack.ts";
import { createScreenRenderer } from "./screen_renderer.fixture.ts";
import { sokobanAtlasFixture } from "./sokoban_atlas.fixture.ts";
import { SokobanGame, TILE_WALL } from "./sokoban_game.ts";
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

function createGameScreen(levelPack: LevelPack): SokobanGameScreen {
    return new SokobanGameScreen(levelPack, sokobanAtlasFixture);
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
        drawImage: vi.fn(),
        strokeStyle: "",
        lineWidth: 0,
        strokeRect: vi.fn(),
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
        const screen = createGameScreen(new LevelPack([createLevel()]));

        screen.fixedUpdate(0, createInput(key));

        expect(move).toHaveBeenCalledOnce();
        expect(move).toHaveBeenCalledWith(expectedDx, expectedDy);
    });

    it("maps r to restart", () => {
        const restart = vi.spyOn(SokobanGame.prototype, "restart");
        const move = vi.spyOn(SokobanGame.prototype, "move");
        const screen = createGameScreen(new LevelPack([createLevel()]));

        screen.fixedUpdate(0, createInput("r"));

        expect(restart).toHaveBeenCalledOnce();
        expect(move).not.toHaveBeenCalled();
    });

    it("maps z to undo", () => {
        const undo = vi.spyOn(SokobanGame.prototype, "undo");
        const move = vi.spyOn(SokobanGame.prototype, "move");
        const screen = createGameScreen(new LevelPack([createLevel()]));

        screen.fixedUpdate(0, createInput("z"));

        expect(undo).toHaveBeenCalledOnce();
        expect(move).not.toHaveBeenCalled();
    });

    it("prioritizes restart and performs at most one action per update", () => {
        const restart = vi.spyOn(SokobanGame.prototype, "restart");
        const undo = vi.spyOn(SokobanGame.prototype, "undo");
        const move = vi.spyOn(SokobanGame.prototype, "move");
        const screen = createGameScreen(new LevelPack([createLevel()]));

        screen.fixedUpdate(0, createInput("r", "z", "w"));

        expect(restart).toHaveBeenCalledOnce();
        expect(undo).not.toHaveBeenCalled();
        expect(move).not.toHaveBeenCalled();
    });

    it("does not advance before the current level is complete", () => {
        const firstLevel = createLevel();
        const levelPack = new LevelPack([firstLevel, createLevel(2)]);
        const screen = createGameScreen(levelPack);

        screen.fixedUpdate(0, createInput("Enter"));

        expect(levelPack.currentLevel).toBe(firstLevel);
    });

    it("advances from a completed level and starts the next level", () => {
        const secondLevel = createLevel(2);
        const levelPack = new LevelPack([createLevel(), secondLevel]);
        const screen = createGameScreen(levelPack);

        completeLevel(screen);
        screen.fixedUpdate(0, createInput("Enter"));

        const context = createCanvasContext();
        const renderer = createScreenRenderer(context);
        screen.render(renderer, 0.5);

        expect(levelPack.currentLevel).toBe(secondLevel);
        expect(context.drawImage).toHaveBeenCalledWith(
            sokobanAtlasFixture.image,
            224,
            8,
            42,
            50,
            75,
            135,
            42,
            50,
        );
        expect(renderer.fillRect).not.toHaveBeenCalled();
        expect(renderer.drawText).not.toHaveBeenCalled();
    });

    it("does not advance past the final completed level", () => {
        const onlyLevel = createLevel();
        const levelPack = new LevelPack([onlyLevel]);
        const screen = createGameScreen(levelPack);

        completeLevel(screen);
        screen.fixedUpdate(0, createInput("Enter"));

        expect(levelPack.currentLevel).toBe(onlyLevel);
    });

    it.each(["w", "s", "a", "d"])("blocks %s movement while a modal is active", (key) => {
        const move = vi.spyOn(SokobanGame.prototype, "move");
        const screen = createGameScreen(new LevelPack([createLevel(), createLevel(2)]));
        completeLevel(screen);
        move.mockClear();

        screen.fixedUpdate(0, createInput(key));

        expect(move).not.toHaveBeenCalled();
    });

    it("allows restart from a completion modal and dismisses it", () => {
        const restart = vi.spyOn(SokobanGame.prototype, "restart");
        const screen = createGameScreen(new LevelPack([createLevel(), createLevel(2)]));
        completeLevel(screen);

        screen.fixedUpdate(0, createInput("r"));
        const renderer = createScreenRenderer(createCanvasContext());
        screen.render(renderer, 0.5);

        expect(restart).toHaveBeenCalledOnce();
        expect(renderer.fillRect).not.toHaveBeenCalled();
        expect(renderer.drawText).not.toHaveBeenCalled();
    });

    it("allows undo from the final completion modal and dismisses it", () => {
        const undo = vi.spyOn(SokobanGame.prototype, "undo");
        const screen = createGameScreen(new LevelPack([createLevel()]));
        completeLevel(screen);

        screen.fixedUpdate(0, createInput("z"));
        const renderer = createScreenRenderer(createCanvasContext());
        screen.render(renderer, 0.5);

        expect(undo).toHaveBeenCalledOnce();
        expect(renderer.fillRect).not.toHaveBeenCalled();
        expect(renderer.drawText).not.toHaveBeenCalled();
    });

    it("does not advance when restart and Enter are pressed together on a completion modal", () => {
        const firstLevel = createLevel();
        const levelPack = new LevelPack([firstLevel, createLevel(2)]);
        const screen = createGameScreen(levelPack);
        completeLevel(screen);

        screen.fixedUpdate(0, createInput("r", "Enter"));

        expect(levelPack.currentLevel).toBe(firstLevel);
    });

    it("returns no screen transition while gameplay remains active", () => {
        const screen = createGameScreen(new LevelPack([createLevel()]));

        expect(screen.fixedUpdate(0, createInput())).toBeNull();
    });

    it("does not move from held input without a press edge", () => {
        const move = vi.spyOn(SokobanGame.prototype, "move");
        const screen = createGameScreen(new LevelPack([createLevel()]));
        const input = createInput();
        input.isKeyDown = (key) => key === "d";

        screen.frameUpdate(0.008, input);
        screen.fixedUpdate(1 / 60, input);

        expect(move).not.toHaveBeenCalled();
    });

    it("chooses one movement when several direction presses arrive in a tick", () => {
        const move = vi.spyOn(SokobanGame.prototype, "move").mockReturnValue(true);
        const screen = createGameScreen(new LevelPack([createLevel()]));

        screen.fixedUpdate(1 / 60, createInput("w", "d"));

        expect(move).toHaveBeenCalledExactlyOnceWith(0, -1);
    });

    it("does not accept the completion modal in the same tick as the winning move", () => {
        const firstLevel = createLevel();
        const pack = new LevelPack([firstLevel, createLevel(2)]);
        const screen = createGameScreen(pack);
        const renderer = createScreenRenderer(createCanvasContext());

        screen.fixedUpdate(1 / 60, createInput("d", "Enter"));
        screen.render(renderer, 0.5);

        expect(pack.currentLevel).toBe(firstLevel);
        expect(renderer.fillRect).toHaveBeenCalledOnce();
    });

    it("accepts the completion modal even when a direction is pressed too", () => {
        const secondLevel = createLevel(2);
        const pack = new LevelPack([createLevel(), secondLevel]);
        const screen = createGameScreen(pack);
        completeLevel(screen);
        const move = vi.spyOn(SokobanGame.prototype, "move");

        screen.fixedUpdate(1 / 60, createInput("w", "Enter"));

        expect(pack.currentLevel).toBe(secondLevel);
        expect(move).not.toHaveBeenCalled();
    });
});

describe("SokobanGameScreen.render", () => {
    it("draws wall and floor tiles with their atlas crops", () => {
        const level = createLevel();
        level.tiles.set(0, 0, TILE_WALL);
        const screen = createGameScreen(new LevelPack([level]));
        const context = createCanvasContext();
        const { image } = sokobanAtlasFixture;

        screen.render(createScreenRenderer(context), 0.5);

        expect(context.drawImage).toHaveBeenCalledWith(image, 0, 0, 64, 64, 0, 0, 64, 64);
        expect(context.drawImage).toHaveBeenCalledWith(image, 64, 0, 64, 64, 64, 0, 64, 64);
    });

    it("centers goal, crate, and player sprites over their board tiles", () => {
        const level = createLevel();
        const screen = createGameScreen(new LevelPack([level]));
        const context = createCanvasContext();
        const { image } = sokobanAtlasFixture;

        screen.render(createScreenRenderer(context), 0.5);

        const drawsAfterTerrain = vi.mocked(context.drawImage).mock.calls.slice(level.tiles.length);
        expect(drawsAfterTerrain).toEqual(
            expect.arrayContaining([
                [image, 128, 8, 20, 16, 214, 88, 20, 16], // Goal at (3, 1)
                [image, 152, 0, 64, 64, 128, 64, 64, 64], // Crate at (2, 1)
                [image, 224, 8, 42, 50, 75, 71, 42, 50], // Player at (1, 1)
            ]),
        );
    });

    it("uses the outlined crate on a goal and restores the regular crate after undo", () => {
        const screen = createGameScreen(new LevelPack([createLevel()]));
        const context = createCanvasContext();
        const renderer = createScreenRenderer(context);
        const { image } = sokobanAtlasFixture;
        completeLevel(screen);

        screen.render(renderer, 0.5);

        expect(context.drawImage).toHaveBeenCalledWith(image, 288, 0, 64, 64, 192, 64, 64, 64);

        vi.mocked(context.drawImage).mockClear();
        screen.fixedUpdate(0, createInput("z"));
        screen.render(renderer, 0.5);

        expect(context.drawImage).toHaveBeenCalledWith(image, 152, 0, 64, 64, 128, 64, 64, 64);
    });

    it.each([
        {
            stage: "final",
            levels: [createLevel()],
            messages: ["All puzzles solved!"],
        },
        {
            stage: "non-final",
            levels: [createLevel(), createLevel(2)],
            messages: ["Level complete!", "Press enter for the next level"],
        },
    ])("draws the $stage completion panel over the solved board", ({ levels, messages }) => {
        const context = createCanvasContext();
        const renderer = createScreenRenderer(context);
        const screen = createGameScreen(new LevelPack(levels));
        completeLevel(screen);

        screen.render(renderer, 0.5);

        expect(renderer.fillRect).toHaveBeenCalledOnce();
        expect(renderer.drawText.mock.calls.map(([text]) => text)).toEqual(messages);

        const panelDraw = renderer.fillRect.mock.invocationCallOrder[0];
        expect(panelDraw).toBeGreaterThan(
            vi.mocked(context.drawImage).mock.invocationCallOrder.at(-1)!,
        );
        expect(panelDraw).toBeLessThan(renderer.drawText.mock.invocationCallOrder[0]);
    });

    it("does not draw the completion panel before the level is solved", () => {
        const renderer = createScreenRenderer(createCanvasContext());
        const screen = createGameScreen(new LevelPack([createLevel()]));

        screen.render(renderer, 0.5);

        expect(renderer.fillRect).not.toHaveBeenCalled();
        expect(renderer.drawText).not.toHaveBeenCalled();
    });
});
