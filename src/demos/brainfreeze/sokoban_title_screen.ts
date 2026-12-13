import { FixedInput, HeldInput } from "./input.ts";
import { ScreenRenderer } from "./renderer.ts";
import { Screen } from "./screen_manager.ts";
import { TextureAtlas } from "./texture_atlas.ts";

export class SokobanTitleScreen implements Screen {
    private _nextScreen: Screen;
    private _textureAtlas: TextureAtlas;

    constructor(nextScreen: Screen, textureAtlas: TextureAtlas) {
        this._nextScreen = nextScreen;
        this._textureAtlas = textureAtlas;
    }

    frameUpdate(_deltaTime: number, _input: HeldInput): void {}

    fixedUpdate(_deltaTime: number, input: FixedInput): Screen | null {
        if (input.wasKeyPressed("Enter")) {
            return this._nextScreen;
        }

        return null;
    }

    render(renderer: ScreenRenderer, _alpha: number): void {
        const canvasContext = renderer.canvasContext_TEMP;
        canvasContext.font = "64px Arial";
        canvasContext.fillStyle = "#89DCEB";
        canvasContext.fillText("Brainfreeze", 80, 80);

        canvasContext.font = "18px Arial";
        canvasContext.fillStyle = "#FAB387";
        canvasContext.fillText("Press enter to start", 150, 300);
    }
}
