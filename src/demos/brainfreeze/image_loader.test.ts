// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { loadImage } from "./image_loader.ts";

class ControlledImage extends EventTarget {
    static instances: ControlledImage[] = [];

    eventTypesWhenRequestStarted: string[] = [];

    private _registeredEventTypes = new Set<string>();
    private _src = "";

    constructor() {
        super();
        ControlledImage.instances.push(this);
    }

    get src() {
        return this._src;
    }

    set src(value: string) {
        this.eventTypesWhenRequestStarted = [...this._registeredEventTypes];
        this._src = value;
    }

    override addEventListener(
        type: string,
        callback: EventListenerOrEventListenerObject | null,
        options?: boolean | AddEventListenerOptions,
    ): void {
        this._registeredEventTypes.add(type);
        super.addEventListener(type, callback, options);
    }
}

beforeEach(() => {
    ControlledImage.instances = [];
    vi.stubGlobal("Image", ControlledImage);
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe("loadImage", () => {
    it("starts the request after installing handlers and resolves with the loaded image", async () => {
        const abort = vi.spyOn(AbortController.prototype, "abort");
        const settled = vi.fn();

        const promise = loadImage("/sprites/example.png");
        void promise.then(settled, settled);

        const image = ControlledImage.instances[0];
        expect(image).toBeDefined();
        expect(image?.src).toBe("/sprites/example.png");
        expect(image?.eventTypesWhenRequestStarted).toEqual(["load", "error"]);

        await Promise.resolve();
        expect(settled).not.toHaveBeenCalled();

        image?.dispatchEvent(new Event("load"));

        await expect(promise).resolves.toBe(image);
        expect(abort).toHaveBeenCalledOnce();

        // Aborting the shared signal removes the unused error listener too.
        image?.dispatchEvent(new Event("error"));
        expect(abort).toHaveBeenCalledOnce();
    });

    it("rejects with the requested URL and removes the unused load listener", async () => {
        const abort = vi.spyOn(AbortController.prototype, "abort");
        const promise = loadImage("/sprites/missing.png");
        const rejection = expect(promise).rejects.toThrow(
            "failed to load image from url /sprites/missing.png",
        );

        const image = ControlledImage.instances[0];
        image?.dispatchEvent(new Event("error"));

        await rejection;
        expect(abort).toHaveBeenCalledOnce();

        // Aborting the shared signal removes the unused load listener too.
        image?.dispatchEvent(new Event("load"));
        expect(abort).toHaveBeenCalledOnce();
    });
});
