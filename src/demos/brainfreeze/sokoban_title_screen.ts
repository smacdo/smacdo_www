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
        renderer.drawText("Brainfreeze", 256, 150, {
            anchor: "center",
            fontFamily: "Arial",
            fontSize: 56,
            fontWeight: "bold",
            color: "#89DCEB",
        });

        renderer.drawText("Press enter to start", 256, 345, {
            anchor: "center",
            fontFamily: "Arial",
            fontSize: 24,
            color: "#FAB387",
        });
    }
}
