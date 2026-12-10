import { LevelPack } from "./level_pack.ts";
import { Screen } from "./screen_manager.ts";
import { SokobanGameScreen } from "./sokoban_game_screen.ts";
import { SokobanTitleScreen } from "./sokoban_title_screen.ts";
import { loadTextureAtlas } from "./texture_atlas.ts";

import LEVEL1 from "./levels/level1.ts";
import LEVEL2 from "./levels/level2.ts";
import LEVEL3 from "./levels/level3.ts";

export async function createBrainFreezeTitleScreen(): Promise<Screen> {
    const sokobanSpriteAtlas = await loadTextureAtlas("/img/sokoban_atlas.json");
    console.log(`loaded texture atlas: ${sokobanSpriteAtlas.definition.source_url}`);

    return new SokobanTitleScreen(
        new SokobanGameScreen(new LevelPack([LEVEL1, LEVEL2, LEVEL3]), sokobanSpriteAtlas),
        sokobanSpriteAtlas,
    );
}
