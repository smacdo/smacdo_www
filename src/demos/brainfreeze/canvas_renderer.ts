import { calculateCanvasLayout, CanvasLayout } from "./canvas_layout.ts";
import { ScreenRenderer, FrameRenderer, TextOptions } from "./renderer.ts";
import { Sprite } from "./texture_atlas.ts";

/** Prepares frames and provides screen drawing through a single Canvas 2D context. */
export class CanvasRenderer implements ScreenRenderer, FrameRenderer {
    private _htmlElement: HTMLCanvasElement;
    private _context: CanvasRenderingContext2D;
    private _layout: CanvasLayout | null = null;
    private _logicalWidth: number;
    private _logicalHeight: number;
    private _devicePixelRatio = 1;

    get logicalWidth(): number {
        return this._logicalWidth;
    }

    get logicalHeight(): number {
        return this._logicalHeight;
    }

    get canvasContext_TEMP(): CanvasRenderingContext2D {
        return this._context;
    }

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

    /** Clears the bitmap and applies the logical transform when the canvas has a drawable layout. */
    beginFrame(): ScreenRenderer | null {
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
        return this;
    }

    /** Draw text. */
    drawText(text: string, x: number, y: number, options: TextOptions): void {
        this._context.save(); // XXX(scott): remove when all text rendering is moved to this api.

        const weight = options.fontWeight == "bold" ? "bold" : "";
        this._context.font = `${weight} ${options.fontSize}px ${options.fontFamily}`;

        switch (options.anchor) {
            case "center": {
                this._context.textAlign = "center";
                this._context.textBaseline = "middle";
                break;
            }
            case "top-left": {
                this._context.textAlign = "left";
                this._context.textBaseline = "top";
                break;
            }
        }

        if (options.color) {
            this._context.fillStyle = `${options.color}`;
        }

        this._context.fillText(text, x, y);

        this._context.restore(); // XXX(scott): remove when all text rendering is moved to this api.
    }

    /** Draw a solid colored rectangle. */
    fillRect(x: number, y: number, width: number, height: number, color: string): void {
        this._context.fillStyle = color;
        this._context.fillRect(x, y, width, height);
    }

    /** Draw a sprite. */
    drawSprite(sprite: Sprite, x: number, y: number): void {
        this._context.drawImage(
            sprite.atlas.image,
            sprite.region.x,
            sprite.region.y,
            sprite.region.w,
            sprite.region.h,
            x,
            y,
            sprite.region.w,
            sprite.region.h,
        );
    }
}
