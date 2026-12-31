import { Sprite } from "./texture_atlas.ts";

export type Anchor = "center" | "top-left";

export interface TextOptions {
    anchor: Anchor;
    fontFamily: string;
    fontSize: number;
    fontWeight?: "normal" | "bold";
    color: string;
}

/**
 * A drawing API for game screens and overlays.
 *
 * The pixel positions and dimensions used in this API are logical game coordinates which are
 * independent of the HTML canvas's CSS size and back buffer size.
 *
 * # Notes
 * The logical game width and height is the coordinate system used by the game.
 * This width and height is selected by the game, and is independent of the device it is rendering
 * on. It does not need to match the output browser or monitor resolution.
 *
 * The CSS width and height is the page layout space that the browser gives to the canvas. This is a
 * separate coordinate system that uses "css pixels", which do not necessarily match screen pixels.
 * When interacting with HTML DOM elements you are typically using the "css pixels" coordinate
 * system. (Canvas is special, as described next).
 *
 * Callers can obtain the CSS width and height from the HTML canvas element using the following
 * code:
 *
 *    const gameCanvas: HTMLCanvasElement = ...;
 *    gameCanvas.getBoundingClientRect();  // Returns CSS width and height.
 *
 * Finally the bitmap width and height is the backing raster image stored by the canvas. This width
 * and height may be larger than the css pixel size to accommodate high pixel density displays. The
 * bitmap output size can be obtained with the following code:
 *
 *    const gameCanvas: HTMLCanvasElement = ...;
 *    gameCanvas.width;
 *    gameCanvas.height;
 */
export interface ScreenRenderer {
    /** Get the logical width (game pixels, not physical pixels) of the render window. */
    get logicalWidth(): number;

    /** Get the logical height (game pixels, not physical pixels) of the render window. */
    get logicalHeight(): number;

    /** Draw text. */
    drawText(text: string, x: number, y: number, options: TextOptions): void;

    /** Draw a solid colored rectangle. */
    fillRect(x: number, y: number, width: number, height: number, color: string): void;

    /** Draw a sprite. */
    drawSprite(sprite: Sprite, x: number, y: number): void;

    // TODO: Remove after screens and overlays migrate to the ScreenRenderer drawing methods.
    get canvasContext_TEMP(): CanvasRenderingContext2D;
}

/** Prepares a frame for drawing and returns its drawing API, or `null` if drawing should be skipped. */
export interface FrameRenderer {
    beginFrame(): ScreenRenderer | null;
}
