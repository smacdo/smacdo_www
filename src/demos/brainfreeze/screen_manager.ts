import { FixedInput, HeldInput } from "./input.ts";
import { ScreenRenderer } from "./renderer.ts";

// TODO: Move this to shared code.
export class ScreenManager {
    private _activeScreen: Screen;

    constructor(initialScreen: Screen) {
        this._activeScreen = initialScreen;
    }

    get activeScreen(): Screen {
        return this._activeScreen;
    }

    replace(nextScreen: Screen) {
        this._activeScreen = nextScreen;
    }

    frameUpdate(deltaTime: number, input: HeldInput) {
        this._activeScreen.frameUpdate(deltaTime, input);
    }

    fixedUpdate(deltaTime: number, input: FixedInput) {
        const nextScreen = this._activeScreen.fixedUpdate(deltaTime, input);

        if (nextScreen != null) {
            this.replace(nextScreen);
        }
    }

    render(renderer: ScreenRenderer, alpha: number) {
        this._activeScreen.render(renderer, alpha);
    }
}

/**
 * Screens are the basic container for game logic in the game, and conceptually represent a game
 * screen, level or other similar self contained portion of gameplay. Some examples of screens could
 * be the main game, a title screen, credits, settings etc.
 *
 * A derived screen class may implement several methods but must take care to follow specific rules
 * for each method implemented.
 *
 * frameUpdate: This is called once per frame to allow a screen to apply variable rate updates such
 *              as reading input, running animation, ui updates, camera smoothing etc.
 *
 * fixedUpdate: This is called zero or more times per frame once a sufficient amount of time has
 *              elapsed. Fixed updates are called to deterministically advance the game state by the
 *              same fixed amount of time each update.
 *
 * render:      Render is called once per frame, and is responsible for drawing the current state of
 *              the game. It must never advance the game state. Render is called with an interpol-
 *              ation factor, which a screen should use to interpolate between the previous and
 *              current game state to allow for smooth animation and movement.
 */
export interface Screen {
    /** Allows the screen to perform any variable rate update logic.  */
    frameUpdate(deltaTime: number, input: HeldInput): void;

    /** Advances the game state by a fixed amount of time. */
    fixedUpdate(deltaTime: number, input: FixedInput): Screen | null;

    /** Render current game state. */
    render(renderer: ScreenRenderer, alpha: number): void;
}
