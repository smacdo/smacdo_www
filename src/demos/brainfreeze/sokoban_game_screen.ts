import { FixedInput, HeldInput } from "./input.ts";
import { LevelPack } from "./level_pack.ts";
import { ScreenRenderer } from "./renderer.ts";
import { Screen } from "./screen_manager.ts";
import { TILE_WALL, SokobanGame } from "./sokoban_game.ts";
import { Sprite, TextureAtlas } from "./texture_atlas.ts";

type GameModal = { kind: "level-complete" } | { kind: "pack-complete" };

export class SokobanGameScreen implements Screen {
    private _levelPack: LevelPack;
    private _game: SokobanGame;
    private _activeModal: GameModal | null;

    private _wallSprite: Sprite;
    private _groundSprite: Sprite;
    private _goalSprite: Sprite;
    private _boxNoGoalSprite: Sprite;
    private _boxOnGoalSprite: Sprite;
    private _playerSprite: Sprite;

    constructor(levelPack: LevelPack, textureAtlas: TextureAtlas) {
        this._levelPack = levelPack;
        this._game = new SokobanGame(this._levelPack.currentLevel);
        this._activeModal = null;

        this._wallSprite = Sprite.withAtlasRegionName(textureAtlas, "wall_gray_brick");
        this._groundSprite = Sprite.withAtlasRegionName(textureAtlas, "floor_dark");
        this._goalSprite = Sprite.withAtlasRegionName(textureAtlas, "marker_green");
        this._boxNoGoalSprite = Sprite.withAtlasRegionName(textureAtlas, "crate_brown_with_base");
        this._boxOnGoalSprite = Sprite.withAtlasRegionName(
            textureAtlas,
            "crate_brown_outlined_with_base",
        );
        this._playerSprite = Sprite.withAtlasRegionName(textureAtlas, "player_front_frame_1");
    }

    frameUpdate(_deltaTime: number, _input: HeldInput): void {}

    fixedUpdate(_deltaTime: number, input: FixedInput): Screen | null {
        // Perform player's requested action.
        if (this._activeModal == null) {
            if (input.wasKeyPressed("r")) {
                this._game.restart();
            } else if (input.wasKeyPressed("z")) {
                this._game.undo();
            } else if (input.wasKeyPressed("w")) {
                this._game.move(0, -1);
            } else if (input.wasKeyPressed("s")) {
                this._game.move(0, 1);
            } else if (input.wasKeyPressed("a")) {
                this._game.move(-1, 0);
            } else if (input.wasKeyPressed("d")) {
                this._game.move(1, 0);
            }
        } else {
            let exitModal = false;

            if (input.wasKeyPressed("r")) {
                this._game.restart();
                exitModal = true;
            } else if (input.wasKeyPressed("z")) {
                this._game.undo();
                exitModal = true;
            } else if (input.wasKeyPressed("Enter") && this._activeModal.kind == "level-complete") {
                this._levelPack.advance();
                this._game = new SokobanGame(this._levelPack.currentLevel);
                exitModal = true;
            }

            if (exitModal) {
                this._activeModal = null;
            }
        }

        // Trigger level or pack victory modals when the player has completed a level.
        if (this._activeModal == null && this._game.isComplete()) {
            if (this._levelPack.hasNextLevel()) {
                this._activeModal = { kind: "level-complete" };
            } else {
                this._activeModal = { kind: "pack-complete" };
            }
        }

        return null;
    }

    render(renderer: ScreenRenderer, _alpha: number): void {
        // Tile map configuration.
        const tileWidth = 64;
        const tileHeight = 64;

        // Draw the tile map.
        // TODO: Consider using a dedicated tilemap rather than sprites sliced out of an atlas.
        const colCount = this._game.tiles.cols;
        const rowCount = this._game.tiles.rows;

        for (let y = 0; y < rowCount; y++) {
            for (let x = 0; x < colCount; x++) {
                const tile = this._game.tiles.get(x, y);
                const sprite = tile === TILE_WALL ? this._wallSprite : this._groundSprite;

                renderer.drawSprite(sprite, x * tileWidth, y * tileHeight);
            }
        }

        // Draw goals.
        const goals = this._game.goals;
        const goalCount = goals.length;

        for (let i = 0; i < goalCount; i++) {
            const goalX = goals[i].x;
            const goalY = goals[i].y;

            renderer.drawSprite(
                this._goalSprite,
                goalX * tileWidth + (tileWidth - this._goalSprite.region.w) / 2,
                goalY * tileHeight + (tileHeight - this._goalSprite.region.h) / 2,
            );
        }

        // Draw boxes.
        const boxes = this._game.boxes;
        const boxCount = boxes.length;

        for (let i = 0; i < boxCount; i++) {
            const boxX = boxes[i].x;
            const boxY = boxes[i].y;
            const isOnGoal = goals.findIndex((goal) => goal.x == boxX && goal.y == boxY) != -1;

            const boxSprite = isOnGoal ? this._boxOnGoalSprite : this._boxNoGoalSprite;

            renderer.drawSprite(
                boxSprite,
                boxX * tileWidth + (tileWidth - boxSprite.region.w) / 2,
                boxY * tileHeight + (tileHeight - boxSprite.region.h) / 2,
            );
        }

        // Draw the player.
        const player = this._game.player;

        renderer.drawSprite(
            this._playerSprite,
            player.x * tileWidth + (tileWidth - this._playerSprite.region.w) / 2,
            player.y * tileHeight + (tileHeight - this._playerSprite.region.h) / 2,
        );

        // Check if there is a modal dialog to show to the user.
        if (this._activeModal != null) {
            switch (this._activeModal.kind) {
                case "level-complete":
                    // The player has beaten the current level in the pack, but there are more levels.
                    this.drawDialog(renderer, "Level complete!", "Press enter for the next level");
                    break;

                case "pack-complete":
                    // The player has beaten all of the levels in the pack!
                    this.drawDialog(renderer, "All puzzles solved!");
                    break;
            }
        }
    }

    drawDialog(renderer: ScreenRenderer, heading: string, message?: string) {
        renderer.fillRect(40, 32, 432, 116, "#1E1E2E");

        renderer.drawText(heading, 256, message ? 68 : 90, {
            anchor: "center",
            fontFamily: "Arial",
            fontSize: 32,
            fontWeight: "bold",
            color: "#89DCEB",
        });

        if (message) {
            renderer.drawText(message, 256, 111, {
                anchor: "center",
                fontFamily: "Arial",
                fontSize: 22,
                color: "#CDD6F4",
            });
        }
    }
}
