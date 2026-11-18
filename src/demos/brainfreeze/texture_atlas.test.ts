import { describe, expect, it } from "vitest";

import {
    AtlasRegion,
    parseTextureAtlasDefinition,
    type TextureAtlasDefinition,
} from "./texture_atlas.ts";

function validDefinition(): Record<string, unknown> {
    return {
        format_version: 1,
        id: "test_atlas",
        image: "test_atlas.png",
        image_size: { w: 64, h: 32 },
        author: "Example Artist",
        license: "CC0-1.0",
        license_url: "https://example.test/license",
        source_url: "https://example.test/source",
        regions: {
            floor: { x: 0, y: 0, w: 32, h: 32 },
            wall: { x: 32, y: 0, w: 32, h: 32 },
        },
    };
}

function parseWith(overrides: Record<string, unknown>): TextureAtlasDefinition {
    return parseTextureAtlasDefinition({ ...validDefinition(), ...overrides });
}

describe("AtlasRegion", () => {
    it("stores valid pixel coordinates and dimensions", () => {
        expect(new AtlasRegion(0, 1, 2, 3)).toEqual({ x: 0, y: 1, w: 2, h: 3 });
    });

    it.each([
        ["x", -1, 0, 1, 1, /x must be a non-negative integer/],
        ["x", 0.5, 0, 1, 1, /x must be a non-negative integer/],
        ["y", 0, -1, 1, 1, /y must be a non-negative integer/],
        ["y", 0, 0.5, 1, 1, /y must be a non-negative integer/],
        ["w", 0, 0, 0, 1, /w must be a positive integer/],
        ["w", 0, 0, 1.5, 1, /w must be a positive integer/],
        ["h", 0, 0, 1, -1, /h must be a positive integer/],
        ["h", 0, 0, 1, 1.5, /h must be a positive integer/],
    ])("rejects an invalid %s value", (_field, x, y, w, h, message) => {
        expect(() => new AtlasRegion(x, y, w, h)).toThrow(message);
    });
});

describe("parseTextureAtlasDefinition", () => {
    it("parses a complete definition into typed atlas regions", () => {
        const definition = parseTextureAtlasDefinition(validDefinition());

        expect(definition).toMatchObject({
            format_version: 1,
            id: "test_atlas",
            image: "test_atlas.png",
            image_size: { w: 64, h: 32 },
            author: "Example Artist",
            license: "CC0-1.0",
            license_url: "https://example.test/license",
            source_url: "https://example.test/source",
        });
        expect(definition.regions.floor).toBeInstanceOf(AtlasRegion);
        expect(definition.regions.floor).toEqual({ x: 0, y: 0, w: 32, h: 32 });
        expect(definition.regions.wall).toEqual({ x: 32, y: 0, w: 32, h: 32 });
    });

    it("normalizes omitted and null optional metadata to null", () => {
        const input = validDefinition();
        delete input.author;
        delete input.license_url;
        input.license = null;
        input.source_url = null;

        const definition = parseTextureAtlasDefinition(input);

        expect(definition).toMatchObject({
            author: null,
            license: null,
            license_url: null,
            source_url: null,
        });
    });

    it.each([null, [], "atlas", 1])("rejects a non-object definition (%j)", (value) => {
        expect(() => parseTextureAtlasDefinition(value)).toThrow(/value must be an object/);
    });

    it.each([
        ["missing", undefined],
        ["non-integer", 1.5],
        ["unsupported", 2],
    ])("rejects a %s format version", (_case, formatVersion) => {
        expect(() => parseWith({ format_version: formatVersion })).toThrow(
            /format_version|version/,
        );
    });

    it.each([
        ["id", ""],
        ["id", "   "],
        ["image", 42],
        ["image", ""],
    ])("rejects invalid required field %s=%j", (field, value) => {
        expect(() => parseWith({ [field]: value })).toThrow(
            new RegExp(`${field} must be a non-empty string`),
        );
    });

    it.each(["author", "license", "license_url", "source_url"])(
        "rejects an invalid optional %s field",
        (field) => {
            expect(() => parseWith({ [field]: "  " })).toThrow(
                new RegExp(`${field}.*must be a non-empty string`),
            );
        },
    );

    it.each([
        ["not an object", null, /image_size must be an object/],
        ["zero width", { w: 0, h: 32 }, /image_size\.w must be a positive integer/],
        ["negative height", { w: 64, h: -1 }, /image_size\.h must be a positive integer/],
        ["fractional width", { w: 64.5, h: 32 }, /image_size\.w must be an integer/],
        ["missing height", { w: 64 }, /image_size\.h must be numeric/],
    ])("rejects an image size that is %s", (_case, imageSize, message) => {
        expect(() => parseWith({ image_size: imageSize })).toThrow(message);
    });

    it.each([
        ["missing", undefined, /regions value must be an object/],
        ["an array", [], /regions value must be an object/],
        ["empty", {}, /regions must have at least one region/],
        ["unnamed", { "  ": { x: 0, y: 0, w: 1, h: 1 } }, /non-empty name/],
        ["non-object entry", { floor: null }, /regions\.floor must be an object/],
    ])("rejects a region set that is %s", (_case, regions, message) => {
        expect(() => parseWith({ regions })).toThrow(message);
    });

    it.each([
        ["negative x", { x: -1, y: 0, w: 1, h: 1 }, /x must be a non-negative integer/],
        ["fractional y", { x: 0, y: 0.5, w: 1, h: 1 }, /floor\.y.*integer/],
        ["zero width", { x: 0, y: 0, w: 0, h: 1 }, /AtlasRegion\.w.*positive integer/],
        ["missing height", { x: 0, y: 0, w: 1 }, /floor\.h must be numeric/],
    ])("rejects a region with %s", (_case, floor, message) => {
        expect(() => parseWith({ regions: { floor } })).toThrow(message);
    });

    it("accepts regions that end exactly at the image edges", () => {
        const definition = parseWith({
            regions: { full_image: { x: 0, y: 0, w: 64, h: 32 } },
        });

        expect(definition.regions.full_image).toEqual({ x: 0, y: 0, w: 64, h: 32 });
    });

    it.each([
        ["right", { x: 63, y: 0, w: 2, h: 1 }, /x \+ w cannot exceed atlas width/],
        ["bottom", { x: 0, y: 31, w: 1, h: 2 }, /y \+ h cannot exceed atlas height/],
    ])("rejects a region extending past the %s edge", (_edge, floor, message) => {
        expect(() => parseWith({ regions: { floor } })).toThrow(message);
    });
});
