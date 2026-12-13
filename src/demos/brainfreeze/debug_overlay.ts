import { not_null } from "../../lib/utils.ts";
import { DebugMetrics } from "./debug_metrics.ts";
import { FixedInput } from "./input.ts";
import { ScreenRenderer } from "./renderer.ts";

// TODO: Add "slow frame percentage", which re-uses TimeSampleAccumulator to track 1 or 0 depending
//       on if a frame exceeded a threshold. Multiply by 100 to get percentage.
// TODO: Add a slow render and slow update percentage as well.
// TODO: Consider showing slow X percentage in col after max X time.
// TODO: Track game budget remaining. `(1000 / target_fps_ms) - updateMs - screenRenderMs`
//       This is total game budget remaining, not idle this time also includes browser stuff like
//       layout, style, paint etc.
// TODO: Track unattributed frame time as "frame_interval - update - render".

/** The background color of the debug overlay. */
const OVERLAY_BG_COLOR = "gray";

/** The default text color of the debug overlay. */
const OVERLAY_FG_COLOR = "white";

/** Overlay title font. */
const OVERLAY_TITLE_FONT = "16px Arial";

/** Overlay width. */
const OVERLAY_WIDTH = 400;

/** Overlay height. */
const OVERLAY_HEIGHT = 120;

/** Left padding. */
const OVERLAY_LEFT_PAD = 5;

/** Top padding. */
const OVERLAY_TOP_PAD = 20;

/** Overlay default text font. */
const OVERLAY_DEFAULT_TEXT_FONT = "12px Arial";

/** The keyboard button that toggles the debug overlay display. */
const DEBUG_OVERLAY_KEY = "`";

/** The height of each row in a debug table rendering. */
const TABLE_ROW_HEIGHT = 15;

/** The width of each row's first column in a debug table rendering. */
const TABLE_ROW_NAME_WIDTH = 90;

/** The width of columns (other than the first) in a debug table rendering. */
const TABLE_COL_WIDTH = 50;

/** The top left x value when rendering the debug metrics table. */
const METRICS_TABLE_X = 5;

/** The top left y value when rendering the debug metrics table. */
const METRICS_TABLE_Y = 20;

/** Renders debug metrics overlaid on whatever is displayed on the canvas. */
export class DebugOverlay {
    /** True if the debug overlay should be shown, false otherwise. */
    private _showDebugOverlay: boolean;

    constructor() {
        this._showDebugOverlay = false;
    }

    inputUpdate(input: FixedInput) {
        // Toggle the debug overlay when the tilde key is pushed.
        if (input.wasKeyPressed(DEBUG_OVERLAY_KEY)) {
            this._showDebugOverlay = !this._showDebugOverlay;
        }
    }

    render(renderer: ScreenRenderer, debugMetrics: DebugMetrics) {
        const canvasContext = renderer.canvasContext_TEMP;

        // Do not render if the overlay is not visible.
        if (!this._showDebugOverlay) {
            return;
        }

        // TODO: Better layout, make the background rect only large enough to show the data needed.
        // TODO: Background could be translucent rather than fully opaque.
        // TODO: Color formatting for certain values?

        // Draw overlay box.
        // TODO: Calculate the size of everything needed to be displayed.
        canvasContext.fillStyle = OVERLAY_BG_COLOR;
        canvasContext.fillRect(0, 0, OVERLAY_WIDTH, OVERLAY_HEIGHT);

        // Draw overlay title.
        canvasContext.font = OVERLAY_TITLE_FONT;
        canvasContext.fillStyle = OVERLAY_FG_COLOR;
        canvasContext.fillText("Debug Stats", OVERLAY_LEFT_PAD, OVERLAY_TOP_PAD);

        // Draw overlay fields.
        canvasContext.font = OVERLAY_DEFAULT_TEXT_FONT;
        canvasContext.fillStyle = OVERLAY_FG_COLOR;

        // Draw debug metrics as a table of values (average, min, max).
        this.drawTable(
            canvasContext,
            OVERLAY_LEFT_PAD + METRICS_TABLE_X,
            OVERLAY_TOP_PAD + METRICS_TABLE_Y,
            ["Metric", "Avg", "Min", "Max"],
            [
                [
                    "FPS",
                    1000 / not_null(debugMetrics.frameTimeMetric.averageValue),
                    1000 / not_null(debugMetrics.frameTimeMetric.maxValue),
                    1000 / not_null(debugMetrics.frameTimeMetric.minValue),
                ],
                [
                    "Frame ms",
                    debugMetrics.frameTimeMetric.averageValue,
                    debugMetrics.frameTimeMetric.minValue,
                    debugMetrics.frameTimeMetric.maxValue,
                ],
                [
                    "Render ms",
                    debugMetrics.renderTimeMetric.averageValue,
                    debugMetrics.renderTimeMetric.minValue,
                    debugMetrics.renderTimeMetric.maxValue,
                ],
                [
                    "Update ms",
                    debugMetrics.fixedUpdateStepTimeMetric.averageValue,
                    debugMetrics.fixedUpdateStepTimeMetric.minValue,
                    debugMetrics.fixedUpdateStepTimeMetric.maxValue,
                ],
            ],
        );

        // vvv these might only make sense after we implement fixed rate updates vvv

        // min/max/average number of updates per frame()  (measure only non-zero?)
        // track the number of catch-ups needed
        // track the duration of time between update calls - there should be good accuracy here?
        // show empty time (how much time is unused we could use for update or render at target hz)
    }

    private drawTable(
        canvasContext: CanvasRenderingContext2D,
        startX: number,
        startY: number,
        colNames: string[],
        rows: (string | number | null)[][],
    ): void {
        let currentFieldX = startX;
        let currentFieldY = startY;

        // Draw column headers.
        let firstCol = true;

        for (const col of colNames) {
            canvasContext.fillText(col, currentFieldX, currentFieldY);
            currentFieldX += firstCol ? TABLE_ROW_NAME_WIDTH : TABLE_COL_WIDTH;
            firstCol = false;
        }

        currentFieldX = startX;
        currentFieldY += TABLE_ROW_HEIGHT;

        // Draw rows.
        for (const row of rows) {
            firstCol = true;

            for (const v of row) {
                const text = typeof v === "number" ? v.toFixed(2) : (v ?? "N/A");
                canvasContext.fillText(text, currentFieldX, currentFieldY);
                currentFieldX += firstCol ? TABLE_ROW_NAME_WIDTH : TABLE_COL_WIDTH;
                firstCol = false;
            }

            currentFieldX = startX;
            currentFieldY += TABLE_ROW_HEIGHT;
        }
    }
}
