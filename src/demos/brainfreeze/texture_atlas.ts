import { loadImage } from "./image_loader.ts";

export class Sprite {
    constructor(
        public atlas: TextureAtlas,
        public region: AtlasRegion,
    ) {}

    static withAtlasRegionName(atlas: TextureAtlas, regionName: string) {
        if (!Object.hasOwn(atlas.definition.regions, regionName)) {
            throw new Error(`texture atlas is missing region name "${regionName}"`);
        }

        return new Sprite(atlas, atlas.definition.regions[regionName]);
    }
}

export class AtlasRegion {
    x: number;
    y: number;
    w: number;
    h: number;

    constructor(x: number, y: number, w: number, h: number) {
        if (!Number.isInteger(x) || x < 0) {
            throw new Error("AtlasRegion.x must be a non-negative integer value");
        }

        if (!Number.isInteger(y) || y < 0) {
            throw new Error("AtlasRegion.y must be a non-negative integer value");
        }

        if (!Number.isInteger(w) || w < 1) {
            throw new Error("AtlasRegion.w must be a positive integer value");
        }

        if (!Number.isInteger(h) || h < 1) {
            throw new Error("AtlasRegion.h must be a positive integer value");
        }

        this.x = x;
        this.y = y;
        this.w = w;
        this.h = h;
    }
}

export type TextureAtlasDefinition = {
    format_version: 1;
    id: string;
    image: string;
    image_size: {
        w: number;
        h: number;
    };
    author: string | null;
    license: string | null;
    license_url: string | null;
    source_url: string | null;
    regions: Record<string, AtlasRegion>;
};

export type TextureAtlas = {
    definition: TextureAtlasDefinition;
    image: HTMLImageElement;
};

/**
 * Load a texture atlas from the given atlas json file.
 *
 * @param metadataUrl URL to the texture atlas json definition.
 * @returns The texture atlas definition and associated texture image.
 */
export async function loadTextureAtlas(metadataUrl: string): Promise<TextureAtlas> {
    console.debug(`loadTextureAtlas requested for ${metadataUrl}`);

    const response = await fetch(metadataUrl);

    if (!response.ok) {
        throw new Error(
            `could not fetch texture atlas from ${metadataUrl} (http ${response.status})`,
        );
    }

    const rawJson: unknown = await response.json();
    const definition = parseTextureAtlasDefinition(rawJson);
    const image = await loadImage(new URL(definition.image, response.url).href);

    if (image.naturalWidth != definition.image_size.w) {
        throw new Error("texture atlas width and image width must be the same");
    }

    if (image.naturalHeight != definition.image_size.h) {
        throw new Error("texture atlas height and image height must be the same");
    }

    console.debug(`loadTextureAtlas succeeded for ${metadataUrl}`);

    return {
        definition,
        image,
    };
}

export function parseTextureAtlasDefinition(value: unknown): TextureAtlasDefinition {
    if (!isObject(value)) {
        throw new Error("TextureAtlasDefinition value must be an object");
    }

    const version = requireInt("TextureAtlas", "format_version", value["format_version"]);

    if (version != 1) {
        throw new Error("TextureAtlas version must be 1");
    }

    const imageSize = parseImageSize(value["image_size"]);

    return {
        format_version: 1,
        id: requireString("TextureAtlas", "id", value["id"]),
        image: requireString("TextureAtlas", "image", value["image"]),
        image_size: imageSize,
        author: requireOptionalString("TextureAtlas", "author", value["author"]),
        license: requireOptionalString("TextureAtlas", "license", value["license"]),
        license_url: requireOptionalString("TextureAtlas", "license_url", value["license_url"]),
        source_url: requireOptionalString("TextureAtlas", "source_url", value["source_url"]),
        regions: parseAtlasRegionSet(value["regions"], imageSize),
    };
}

function isObject(value: unknown): value is Record<string, unknown> {
    return value !== null && typeof value == "object" && !Array.isArray(value);
}

function parseAtlasRegionSet(
    value: unknown,
    imageSize: { w: number; h: number },
): Record<string, AtlasRegion> {
    if (!isObject(value)) {
        throw new Error("TextureAtlas.regions value must be an object");
    }

    let regionCount = 0;

    const regions = Object.fromEntries(
        Object.entries(value).map(([name, region]) => {
            if (name.trim().length == 0) {
                throw new Error(`TextureAtlas.region must have a non-empty name`);
            }

            regionCount += 1;
            return [name, parseAtlasRegion(region, name, imageSize)];
        }),
    );

    if (regionCount == 0) {
        throw new Error("TextureAtlas.regions must have at least one region");
    }

    return regions;
}

function parseAtlasRegion(
    value: unknown,
    regionName: string,
    imageSize: { w: number; h: number },
): AtlasRegion {
    if (!isObject(value)) {
        throw new Error(`TextureAtlas.regions.${regionName} must be an object`);
    }

    const region = new AtlasRegion(
        requireInt(`TextureAtlas.regions.${regionName}`, "x", value["x"]),
        requireInt(`TextureAtlas.regions.${regionName}`, "y", value["y"]),
        requireInt(`TextureAtlas.regions.${regionName}`, "w", value["w"]),
        requireInt(`TextureAtlas.regions.${regionName}`, "h", value["h"]),
    );

    if (region.x + region.w > imageSize.w) {
        throw new Error(`TextureAtlas.regions.${regionName} x + w cannot exceed atlas width`);
    }

    if (region.y + region.h > imageSize.h) {
        throw new Error(`TextureAtlas.regions.${regionName} y + h cannot exceed atlas height`);
    }

    return region;
}

function parseImageSize(value: unknown): { w: number; h: number } {
    if (!isObject(value)) {
        throw new Error("TextureAtlas.image_size must be an object");
    }

    const size = {
        w: requireInt("TextureAtlas.image_size", "w", value["w"]),
        h: requireInt("TextureAtlas.image_size", "h", value["h"]),
    };

    if (size.w < 1) {
        throw new Error("TextureAtlas.image_size.w must be a positive integer value");
    }

    if (size.h < 1) {
        throw new Error("TextureAtlas.image_size.h must be a positive integer value");
    }

    return size;
}

function requireString(typeName: string, propertyName: string, value: unknown): string {
    if (typeof value != "string" || value.trim().length == 0) {
        throw new Error(`${typeName}.${propertyName} must be a non-empty string`);
    }

    return value;
}

function requireOptionalString(
    typeName: string,
    propertyName: string,
    value: unknown,
): string | null {
    if (value == undefined) {
        return null;
    } else if (typeof value == "string" && value.trim().length != 0) {
        return value;
    } else {
        throw new Error(
            `${typeName}.${propertyName} is an optional property that if set must be a non-empty string`,
        );
    }
}

function requireNumber(typeName: string, propertyName: string, value: unknown): number {
    if (typeof value != "number") {
        throw new Error(`${typeName}.${propertyName} must be numeric`);
    }

    return value;
}

function requireInt(typeName: string, propertyName: string, value: unknown): number {
    const intValue = requireNumber(typeName, propertyName, value);

    if (!Number.isInteger(intValue)) {
        throw new Error(`${typeName}.${propertyName} must be an integer`);
    }

    return intValue;
}
