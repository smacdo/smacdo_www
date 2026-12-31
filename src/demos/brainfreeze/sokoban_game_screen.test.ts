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

function atlasSprite(regionName: string) {
    return {
        atlas: sokobanAtlasFixture,
        region: sokobanAtlasFixture.definition.regions[regionName],
    };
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

        const renderer = createScreenRenderer();
        screen.render(renderer, 0.5);

        expect(levelPack.currentLevel).toBe(secondLevel);
        expect(renderer.drawSprite).toHaveBeenCalledWith(
            atlasSprite("player_front_frame_1"),
            75,
            135,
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
        const renderer = createScreenRenderer();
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
        const renderer = createScreenRenderer();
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
        const renderer = createScreenRenderer();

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
    it("draws the wall and floor sprites at their tile origins", () => {
        const level = createLevel();
        level.tiles.set(0, 0, TILE_WALL);
        const screen = createGameScreen(new LevelPack([level]));
        const renderer = createScreenRenderer();

        screen.render(renderer, 0.5);

        expect(renderer.drawSprite).toHaveBeenCalledWith(atlasSprite("wall_gray_brick"), 0, 0);
        expect(renderer.drawSprite).toHaveBeenCalledWith(atlasSprite("floor_dark"), 64, 0);
    });

    it("centers goal, crate, and player sprites over their board tiles", () => {
        const level = createLevel();
        const screen = createGameScreen(new LevelPack([level]));
        const renderer = createScreenRenderer();

        screen.render(renderer, 0.5);

        const drawsAfterTerrain = renderer.drawSprite.mock.calls.slice(level.tiles.length);
        expect(drawsAfterTerrain).toEqual(
            expect.arrayContaining([
                [atlasSprite("marker_green"), 214, 88],
                [atlasSprite("crate_brown_with_base"), 128, 64],
                [atlasSprite("player_front_frame_1"), 75, 71],
            ]),
        );
    });

    it("uses the outlined crate on a goal and restores the regular crate after undo", () => {
        const screen = createGameScreen(new LevelPack([createLevel()]));
        const renderer = createScreenRenderer();
        completeLevel(screen);

        screen.render(renderer, 0.5);

        expect(renderer.drawSprite).toHaveBeenCalledWith(
            atlasSprite("crate_brown_outlined_with_base"),
            192,
            64,
        );

        renderer.drawSprite.mockClear();
        screen.fixedUpdate(0, createInput("z"));
        screen.render(renderer, 0.5);

        expect(renderer.drawSprite).toHaveBeenCalledWith(
            atlasSprite("crate_brown_with_base"),
            128,
            64,
        );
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
        const renderer = createScreenRenderer();
        const screen = createGameScreen(new LevelPack(levels));
        completeLevel(screen);

        screen.render(renderer, 0.5);

        expect(renderer.fillRect).toHaveBeenCalledOnce();
        expect(renderer.drawText.mock.calls.map(([text]) => text)).toEqual(messages);

        const panelDraw = renderer.fillRect.mock.invocationCallOrder[0];
        expect(panelDraw).toBeGreaterThan(renderer.drawSprite.mock.invocationCallOrder.at(-1)!);
        expect(panelDraw).toBeLessThan(renderer.drawText.mock.invocationCallOrder[0]);
    });

    it("does not draw the completion panel before the level is solved", () => {
        const renderer = createScreenRenderer();
        const screen = createGameScreen(new LevelPack([createLevel()]));

        screen.render(renderer, 0.5);

        expect(renderer.fillRect).not.toHaveBeenCalled();
        expect(renderer.drawText).not.toHaveBeenCalled();
    });
});
