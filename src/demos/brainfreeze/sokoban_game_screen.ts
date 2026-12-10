import { FixedInput, HeldInput } from "./input.ts";
import { LevelPack } from "./level_pack.ts";
import { ScreenRenderer } from "./renderer.ts";
import { Screen } from "./screen_manager.ts";
import { TILE_WALL, SokobanGame } from "./sokoban_game.ts";
import { TextureAtlas } from "./texture_atlas.ts";

type GameModal = { kind: "level-complete" } | { kind: "pack-complete" };

export class SokobanGameScreen implements Screen {
    private _levelPack: LevelPack;
    private _game: SokobanGame;
    private _activeModal: GameModal | null;
    private _textureAtlas: TextureAtlas;

    constructor(levelPack: LevelPack, textureAtlas: TextureAtlas) {
        this._levelPack = levelPack;
        this._game = new SokobanGame(this._levelPack.currentLevel);
        this._activeModal = null;
        this._textureAtlas = textureAtlas;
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
        const canvasContext = renderer.canvasContext_TEMP;

        // Grab tilemap regions TODO pick different suffix than sprite.
        const wallSprite = this._textureAtlas.definition.regions["wall_gray_brick"];
        const groundSprite = this._textureAtlas.definition.regions["floor_dark"];
        const goalSprite = this._textureAtlas.definition.regions["marker_green"];
        const boxNoGoalSprite = this._textureAtlas.definition.regions["crate_brown_with_base"];
        const boxOnGoalSprite =
            this._textureAtlas.definition.regions["crate_brown_outlined_with_base"];
        const playerSprite = this._textureAtlas.definition.regions["player_front_frame_1"];

        // Style configuration.
        const MESSAGE_BG_COLOR = "yellow";
        const MESSAGE_FG_COLOR = "black";

        // Tile map configuration.
        const tileWidth = 64;
        const tileHeight = 64;

        const drawTileBorders = false;

        if (drawTileBorders) {
            canvasContext.strokeStyle = "black";
            canvasContext.lineWidth = 2;
        }

        // Draw the tile map.
        const colCount = this._game.tiles.cols;
        const rowCount = this._game.tiles.rows;

        for (let y = 0; y < rowCount; y++) {
            for (let x = 0; x < colCount; x++) {
                const tile = this._game.tiles.get(x, y);
                const sprite = tile === TILE_WALL ? wallSprite : groundSprite;

                canvasContext.drawImage(
                    this._textureAtlas.image,
                    sprite.x,
                    sprite.y,
                    sprite.w,
                    sprite.h,
                    x * tileWidth,
                    y * tileHeight,
                    tileWidth,
                    tileHeight,
                );
            }
        }

        if (drawTileBorders) {
            for (let y = 0; y < rowCount; y++) {
                for (let x = 0; x < colCount; x++) {
                    canvasContext.strokeRect(x * tileWidth, y * tileHeight, tileWidth, tileHeight);
                }
            }
        }

        // Draw goals.
        const goals = this._game.goals;
        const goalCount = goals.length;

        for (let i = 0; i < goalCount; i++) {
            const goalX = goals[i].x;
            const goalY = goals[i].y;

            canvasContext.drawImage(
                this._textureAtlas.image,
                goalSprite.x,
                goalSprite.y,
                goalSprite.w,
                goalSprite.h,
                goalX * tileWidth + (tileWidth - goalSprite.w) / 2,
                goalY * tileHeight + (tileHeight - goalSprite.h) / 2,
                goalSprite.w,
                goalSprite.h,
            );
        }

        // Draw boxes.
        const boxes = this._game.boxes;
        const boxCount = boxes.length;

        for (let i = 0; i < boxCount; i++) {
            const boxX = boxes[i].x;
            const boxY = boxes[i].y;
            const isOnGoal = goals.findIndex((goal) => goal.x == boxX && goal.y == boxY) != -1;

            const boxSprite = isOnGoal ? boxOnGoalSprite : boxNoGoalSprite;

            canvasContext.drawImage(
                this._textureAtlas.image,
                boxSprite.x,
                boxSprite.y,
                boxSprite.w,
                boxSprite.h,
                boxX * tileWidth + (tileWidth - boxSprite.w) / 2,
                boxY * tileHeight + (tileHeight - boxSprite.h) / 2,
                boxSprite.w,
                boxSprite.h,
            );
        }

        // Draw the player.
        const player = this._game.player;

        canvasContext.drawImage(
            this._textureAtlas.image,
            playerSprite.x,
            playerSprite.y,
            playerSprite.w,
            playerSprite.h,
            player.x * tileWidth + (tileWidth - playerSprite.w) / 2,
            player.y * tileHeight + (tileHeight - playerSprite.h) / 2,
            playerSprite.w,
            playerSprite.h,
        );

        // Check if there is a modal dialog to show to the user.
        if (this._activeModal != null) {
            canvasContext.fillStyle = MESSAGE_BG_COLOR;
            canvasContext.fillRect(40, 30, 450, 100);

            switch (this._activeModal.kind) {
                case "level-complete":
                    // The player has beaten the current level in the pack, but there are more levels.
                    canvasContext.font = "48px Arial";
                    canvasContext.fillStyle = MESSAGE_FG_COLOR;
                    canvasContext.fillText("Level complete!", 80, 80);

                    canvasContext.font = "18px Arial";
                    canvasContext.fillStyle = MESSAGE_FG_COLOR;
                    canvasContext.fillText("Press enter to go to the next level", 100, 110);
                    break;

                case "pack-complete":
                    // The player has beaten all of the levels in the pack!
                    canvasContext.font = "bold 48px Arial";
                    canvasContext.fillStyle = MESSAGE_FG_COLOR;
                    canvasContext.fillText("YOU ARE WINNER", 50, 100);
                    break;
            }
        }
    }
}
