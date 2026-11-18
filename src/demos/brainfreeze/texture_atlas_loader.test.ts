// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { loadTextureAtlas } from "./texture_atlas.ts";

class ControlledImage extends EventTarget {
    static instances: ControlledImage[] = [];

    naturalWidth = 64;
    naturalHeight = 32;
    src = "";

    constructor() {
        super();
        ControlledImage.instances.push(this);
    }
}

function validDefinition() {
    return {
        format_version: 1,
        id: "test_atlas",
        image: "test_atlas.png",
        image_size: { w: 64, h: 32 },
        regions: {
            floor: { x: 0, y: 0, w: 32, h: 32 },
        },
    };
}

function responseWith(
    body: unknown = validDefinition(),
    overrides: Partial<Pick<Response, "ok" | "status" | "url">> = {},
) {
    return {
        ok: true,
        status: 200,
        url: "https://example.test/assets/test_atlas.json",
        json: vi.fn().mockResolvedValue(body),
        ...overrides,
    } as unknown as Response;
}

beforeEach(() => {
    ControlledImage.instances = [];
    vi.stubGlobal("Image", ControlledImage);
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

describe("loadTextureAtlas", () => {
    it("fetches metadata, resolves its relative image URL, and returns both resources", async () => {
        const response = responseWith();
        const fetch = vi.fn().mockResolvedValue(response);
        vi.stubGlobal("fetch", fetch);

        const promise = loadTextureAtlas("/assets/test_atlas.json");

        await vi.waitFor(() => expect(ControlledImage.instances).toHaveLength(1));
        const image = ControlledImage.instances[0];

        expect(fetch).toHaveBeenCalledExactlyOnceWith("/assets/test_atlas.json");
        expect(response.json).toHaveBeenCalledOnce();
        expect(image?.src).toBe("https://example.test/assets/test_atlas.png");

        image?.dispatchEvent(new Event("load"));

        await expect(promise).resolves.toMatchObject({
            definition: {
                id: "test_atlas",
                image: "test_atlas.png",
                image_size: { w: 64, h: 32 },
            },
            image,
        });
    });

    it("resolves an image path relative to metadata in a nested directory", async () => {
        const response = responseWith(
            { ...validDefinition(), image: "../images/atlas.png" },
            { url: "https://example.test/data/atlases/test_atlas.json" },
        );
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));

        const promise = loadTextureAtlas("/data/atlases/test_atlas.json");

        await vi.waitFor(() => expect(ControlledImage.instances).toHaveLength(1));
        const image = ControlledImage.instances[0];
        expect(image?.src).toBe("https://example.test/data/images/atlas.png");

        image?.dispatchEvent(new Event("load"));
        await expect(promise).resolves.toMatchObject({ image });
    });

    it("reports an unsuccessful metadata response without parsing or loading an image", async () => {
        const response = responseWith(undefined, { ok: false, status: 404 });
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));

        await expect(loadTextureAtlas("/assets/missing.json")).rejects.toThrow(
            "could not fetch texture atlas from /assets/missing.json (http 404)",
        );
        expect(response.json).not.toHaveBeenCalled();
        expect(ControlledImage.instances).toHaveLength(0);
    });

    it("does not start loading an image when the metadata is invalid", async () => {
        const response = responseWith({ ...validDefinition(), format_version: 2 });
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));

        await expect(loadTextureAtlas("/assets/test_atlas.json")).rejects.toThrow(
            /version must be 1/,
        );
        expect(ControlledImage.instances).toHaveLength(0);
    });

    it.each([
        ["width", 63, 32, /atlas width and image width must be the same/],
        ["height", 64, 31, /atlas height and image height must be the same/],
    ])(
        "rejects when the loaded image %s differs from the declared size",
        async (_dimension, naturalWidth, naturalHeight, message) => {
            vi.stubGlobal("fetch", vi.fn().mockResolvedValue(responseWith()));
            const promise = loadTextureAtlas("/assets/test_atlas.json");
            const rejection = expect(promise).rejects.toThrow(message);

            await vi.waitFor(() => expect(ControlledImage.instances).toHaveLength(1));
            const image = ControlledImage.instances[0];
            if (image !== undefined) {
                image.naturalWidth = naturalWidth;
                image.naturalHeight = naturalHeight;
                image.dispatchEvent(new Event("load"));
            }

            await rejection;
        },
    );

    it("propagates an image loading failure", async () => {
        vi.stubGlobal("fetch", vi.fn().mockResolvedValue(responseWith()));
        const promise = loadTextureAtlas("/assets/test_atlas.json");
        const rejection = expect(promise).rejects.toThrow(
            "failed to load image from url https://example.test/assets/test_atlas.png",
        );

        await vi.waitFor(() => expect(ControlledImage.instances).toHaveLength(1));
        ControlledImage.instances[0]?.dispatchEvent(new Event("error"));

        await rejection;
    });
});
