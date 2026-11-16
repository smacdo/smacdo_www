import { GameLoop } from "./game_loop.ts";
import { Input } from "./input.ts";
import { LevelPack } from "./level_pack.ts";
import { SokobanGameScreen } from "./sokoban_game_screen.ts";

import LEVEL1 from "./levels/level1.ts";
import LEVEL2 from "./levels/level2.ts";
import LEVEL3 from "./levels/level3.ts";
import { SokobanTitleScreen } from "./sokoban_title_screen.ts";
import { CanvasRenderer } from "./canvas_renderer.ts";

const canvas = document.querySelector("#game-canvas");

// TODO: Consider writing out error text so the viewer knows something broke without having to go to
//       the developer console.
// TODO: Should we capture exceptions and write them out? Hmmm....
if (canvas == null) {
    throw new Error("could not find game canvas HTML element");
} else if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error("expected game canvas HTML element to be HTMLCanvasElement");
}

const gameCanvas = canvas;

// Initialize the canvas renderer for Brainfreeze.
//
// The board is 8x8 tiles at the 64px tile size used by sokoban_game_screen.ts, so lets go with a
// 512x512 logical game size for right now. This can be revisited later post-MVP when we want to
// support more level types.
const GAME_WIDTH = 512;
const GAME_HEIGHT = 512;

const renderer = new CanvasRenderer(gameCanvas, GAME_WIDTH, GAME_HEIGHT);

// Install a resize observer to ensure the canvas renderer is notified any time the game's canvas is
// resized. Note that the resize observer is asynchronous, so we have to force an initial call to
// perform an initial measurement, otherwise there will be no game rendering at the start.
function resizeRendererToCanvas() {
    const cssRectangle = gameCanvas.getBoundingClientRect();
    renderer.resize(cssRectangle.width, cssRectangle.height, window.devicePixelRatio);
}

resizeRendererToCanvas();

const resizeObserver = new ResizeObserver(() => {
    resizeRendererToCanvas();
});

resizeObserver.observe(gameCanvas);

// Install a device pixel ratio observer that will fire anytime the device pixel ratio changes.
let currentDprQuery: MediaQueryList | null = null;

function installDevicePixelRatioWatcher() {
    if (currentDprQuery != null) {
        currentDprQuery.removeEventListener("change", handleDevicePixelRatioChange);
    }

    currentDprQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    currentDprQuery.addEventListener("change", handleDevicePixelRatioChange);
}

function handleDevicePixelRatioChange() {
    resizeRendererToCanvas();

    // The device pixel ratio is now different so start watching the new value.
    installDevicePixelRatioWatcher();
}

installDevicePixelRatioWatcher();

// Start the game loop!
const gameLoop = new GameLoop(
    renderer,
    new Input(),
    new SokobanTitleScreen(new SokobanGameScreen(new LevelPack([LEVEL1, LEVEL2, LEVEL3]))),
);

gameLoop.start();
