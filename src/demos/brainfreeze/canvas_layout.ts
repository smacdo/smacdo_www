export type CanvasLayout = {
    /** The actual width of the canvas bitmap in whole pixels. */
    bitmapWidth: number;

    /** The actual height of the canvas bitmap in whole pixels. */
    bitmapHeight: number;

    /** Conversion scale from logical game units to CSS pixels. */
    scale: number;

    /** The left x coordinate of the fitted game within the CSS box. */
    outputX: number;

    /** The top y coordinate of the fitted game within the CSS box. */
    outputY: number;

    /** The width of the fitted game within the CSS box. */
    outputWidth: number;

    /** The height of the fitted game within the CSS box. */
    outputHeight: number;
};

/** Calculate canvas layout details from the given browser properties. */
export function calculateCanvasLayout(
    logicalWidth: number,
    logicalHeight: number,
    cssWidth: number,
    cssHeight: number,
    devicePixelRatio: number,
): CanvasLayout | null {
    // Check input arguments are valid.
    if (!Number.isFinite(logicalWidth) || logicalWidth <= 0) {
        throw new Error("logicalWidth must be a positive finite number");
    }

    if (!Number.isFinite(logicalHeight) || logicalHeight <= 0) {
        throw new Error("logicalHeight must be a positive finite number");
    }

    if (!Number.isFinite(cssWidth) || cssWidth < 0) {
        throw new Error("cssWidth must be a non-negative finite number");
    }

    if (!Number.isFinite(cssHeight) || cssHeight < 0) {
        throw new Error("cssHeight must be a non-negative finite number");
    }

    if (!Number.isFinite(devicePixelRatio) || devicePixelRatio <= 0) {
        throw new Error("devicePixelRatio must be a positive finite number");
    }

    // A CSS width or height of zero makes it impossible to layout the game.
    if (cssWidth === 0 || cssHeight === 0) {
        return null;
    }

    const bitmapWidth = Math.round(cssWidth * devicePixelRatio);
    const bitmapHeight = Math.round(cssHeight * devicePixelRatio);
    const widthScale = cssWidth / logicalWidth;
    const heightScale = cssHeight / logicalHeight;
    const scale = Math.min(widthScale, heightScale);

    const outputWidth = logicalWidth * scale;
    const outputHeight = logicalHeight * scale;

    // Center the game container with the unused space.
    const outputX = (cssWidth - outputWidth) / 2;
    const outputY = (cssHeight - outputHeight) / 2;

    return {
        bitmapWidth,
        bitmapHeight,
        scale,
        outputX,
        outputY,
        outputWidth,
        outputHeight,
    };
}
