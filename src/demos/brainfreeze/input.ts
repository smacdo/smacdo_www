/** Holds state information for input key events. */
class KeysEventsState {
    /** Set of keys receiving a key press event. */
    pressed: Set<string> = new Set();

    /** Set of keys receiving a key release event. */
    released: Set<string> = new Set();

    copyTo(target: KeysEventsState) {
        target.pressed = new Set(this.pressed);
        target.released = new Set(this.released);
    }

    clear() {
        this.pressed.clear();
        this.released.clear();
    }
}

/**
 * Interface to read current button hold state (up or down) and (eventually) axis values. This input
 * interface does not track events such as press down or release - you need to use `FixedInput` to
 * get those values.
 */
export interface HeldInput {
    /**
     * Checks if the keyboard button `key` is being pushed down for this frame.
     *
     * key: The name of the keyboard button, taken from `event.key`.
     */
    isKeyDown(key: string): boolean;
}

/**
 * Interface to read held state which are events that accumulate between fixed update calls, such as
 * button pushes and releases.
 */
export interface FixedInput extends HeldInput {
    /**
     * Checks if the keyboard button `key` was pushed at any point between the current and the
     * previous fixed update.
     *
     * key: The name of the keyboard button, taken from `event.key`.
     */
    wasKeyPressed(key: string): boolean;

    /**
     * Checks if the keyboard button `key` was released at any point between the current and the
     * previous fixed update.
     *
     * key: The name of the keyboard button, taken from `event.key`.
     */
    wasKeyReleased(key: string): boolean;
}

/**
 * Tracks system input events and makes input data available via per-frame and per-fixed-update
 * views.
 */
export class Input implements HeldInput, FixedInput {
    /// The keys that are held down.
    private _keysDown: Set<string> = new Set();

    /// Keys that have had a push/release/etc event between the previous fixed update and the
    /// current fixed update.
    private _nextKeysEvents: KeysEventsState = new KeysEventsState();

    /// A copy of key events for the current fixed update.
    private _currentKeysEvents: KeysEventsState = new KeysEventsState();

    constructor() {
        // XXX: do we need to clean up the event handlers?
        window.addEventListener("keydown", (event) => {
            const key = event.key;

            if (!this._keysDown.has(key)) {
                this._nextKeysEvents.pressed.add(key);
            }

            this._keysDown.add(key);
        });

        window.addEventListener("keyup", (event) => {
            this._nextKeysEvents.released.add(event.key);
            this._keysDown.delete(event.key);
        });

        window.addEventListener("blur", (_event) => {
            // Prevent any keys that are currently pressed from continuing to be pressed when focus
            // switches away from the game window.
            this._keysDown.clear();
            this._nextKeysEvents.clear();
        });
    }

    /**
     * Calculates input events that have transpired since the last call to fixedUpdate. This should
     * be called before running fixed state for gameplay.
     */
    beginFixedUpdate() {
        this._nextKeysEvents.copyTo(this._currentKeysEvents);
        this._nextKeysEvents.clear();
    }

    /**
     * Checks if the keyboard button `key` was pushed at any point between the current and the
     * previous fixed update.
     *
     * key: The name of the keyboard button, taken from `event.key`.
     */
    wasKeyPressed(key: string) {
        return this._currentKeysEvents.pressed.has(key);
    }

    /**
     * Checks if the keyboard button `key` was released at any point between the current and the
     * previous fixed update.
     *
     * key: The name of the keyboard button, taken from `event.key`.
     */
    wasKeyReleased(key: string) {
        return this._currentKeysEvents.released.has(key);
    }

    /**
     * Checks if the keyboard button `key` is being pushed down for this frame.
     *
     * key: The name of the keyboard button, taken from `event.key`.
     */
    isKeyDown(key: string) {
        return this._keysDown.has(key);
    }
}
