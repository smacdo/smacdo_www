import { calculateCanvasLayout, CanvasLayout } from "./canvas_layout.ts";

/**
 * Encapsulates HTML canvas rendering behind an intermediate abstraction. Eventually this will
 * replace the game's direct usage of `CanvasRenderingContext2D` by providing custom methods like
 * render text, sprite etc.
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
export class CanvasRenderer {
    private _htmlElement: HTMLCanvasElement;
    private _context: CanvasRenderingContext2D;
    private _layout: CanvasLayout | null = null;
    private _logicalWidth: number;
    private _logicalHeight: number;
    private _devicePixelRatio = 1;

    /**
     * Create a new canvas renderer.
     *
     * @param htmlCanvas The `<canvas>` object that this renderer will attach to.
     * @param logicalWidth The game's output width independent of its physical output size.
     * @param logicalHeight The game's output height independent of its physical output size.
     */
    constructor(htmlCanvas: HTMLCanvasElement, logicalWidth: number, logicalHeight: number) {
        // Store the canvas html element and its associated 2d context.
        this._htmlElement = htmlCanvas;

        const canvasContext = htmlCanvas.getContext("2d");

        if (canvasContext == null) {
            throw new Error("cannot get 2d context from canvas element");
        }

        this._context = canvasContext;

        // Validate and store the game's logical width and height.
        // TODO: validate width and height > 0.
        this._logicalWidth = logicalWidth;
        this._logicalHeight = logicalHeight;
    }

    /**
     * Resize the renderer output with a new CSS width, height and device pixel ratio.
     *
     * @param cssWidth The CSS width of the `<canvas>` element (not logical or bitmap).
     * @param cssHeight The CSS height of the `<canvas>` element (not logical or bitmap).
     * @param devicePixelRatio The device pixel ratio from `window.devicePixelRatio`.
     */
    resize(cssWidth: number, cssHeight: number, devicePixelRatio: number) {
        if (devicePixelRatio <= 0) {
            throw new Error("devicePixelRatio must be a non-zero positive number");
        }

        this._devicePixelRatio = devicePixelRatio;

        this._layout = calculateCanvasLayout(
            this._logicalWidth,
            this._logicalHeight,
            cssWidth,
            cssHeight,
            this._devicePixelRatio,
        );

        // Bail out early if there is no valid layout possible for the current css width and height.
        if (this._layout == null) {
            return;
        }

        // Update canvas width and height if the layout's underlying bitmap width or height changed.
        if (this._htmlElement.width != this._layout.bitmapWidth) {
            this._htmlElement.width = this._layout.bitmapWidth;
        }

        if (this._htmlElement.height != this._layout.bitmapHeight) {
            this._htmlElement.height = this._layout.bitmapHeight;
        }
    }

    /**
     * This is called each frame before the game starts rendering any output by clearing the output,
     * resetting transform state and performing other needed initialization.
     *
     * This method will return `null` when the output size has a width or height of zero, preventing
     * the user from seeeing any output. When `null` is returned the game is advised to skip any
     * rendering logic for that frame.
     */
    beginFrame(): CanvasRenderingContext2D | null {
        // Return early without a rendering context if there is not a valid layout.
        if (this._layout == null) {
            return null;
        }

        // Reset canvas to identity transform, in case someone modified it and forgot to clear it.
        this._context.resetTransform();

        // Clear the canvas's backing bitmap.
        this._context.clearRect(0, 0, this._layout.bitmapWidth, this._layout.bitmapHeight);

        // Apply a transform such that when the game is rendering it can use logical units and the
        // canvas will automatically scale those values to size of the canvas's bitmap.
        const bitmapScale = this._layout.scale * this._devicePixelRatio;
        const bitmapOffsetX = this._layout.outputX * this._devicePixelRatio;
        const bitmapOffsetY = this._layout.outputY * this._devicePixelRatio;

        this._context.setTransform(
            bitmapScale, // Horizontal scaling
            0, // Vertical skewing
            0, // Horizontal skewing
            bitmapScale, // Vertical scaling
            bitmapOffsetX, // Horizontal translation
            bitmapOffsetY, // Vertical translation
        );

        // Disable smooth interpolation when upscaling fractional pixel values.
        this._context.imageSmoothingEnabled = false;
        return this._context;
    }
}
