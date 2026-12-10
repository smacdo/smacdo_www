import type { TextureAtlas } from "./texture_atlas.ts";

// Distinct source rectangles let render tests detect swapped sprites or incorrect crops.
export const sokobanAtlasFixture: TextureAtlas = {
    image: {} as HTMLImageElement,
    definition: {
        format_version: 1,
        id: "test_sokoban",
        image: "test_sokoban.png",
        image_size: { w: 352, h: 64 },
        author: null,
        license: null,
        license_url: null,
        source_url: null,
        regions: {
            wall_gray_brick: { x: 0, y: 0, w: 64, h: 64 },
            floor_dark: { x: 64, y: 0, w: 64, h: 64 },
            marker_green: { x: 128, y: 8, w: 20, h: 16 },
            crate_brown_with_base: { x: 152, y: 0, w: 64, h: 64 },
            player_front_frame_1: { x: 224, y: 8, w: 42, h: 50 },
            crate_brown_outlined_with_base: { x: 288, y: 0, w: 64, h: 64 },
        },
    },
};
